// Reporter Playwright: kalau ada test yang gagal, buat laporan bug dalam file Excel.
// Isi per bug: ID, kategori, deskripsi issue, prasyarat, langkah reproduksi, expected result,
// actual result, lokasi kode, screenshot (disisipkan di file), dan lokasi trace.
// File ditulis ke bug-reports/ (tidak di-commit). Kalau semua test lulus, tidak ada file yang dibuat.

import { execSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import ExcelJS from "exceljs";
import type { FullConfig, Reporter, Suite, TestCase, TestResult, TestStep } from "@playwright/test/reporter";

const OUTPUT_DIR = "bug-reports";
const MAX_STEPS = 40;
const SCREENSHOT_WIDTH = 360;

interface Bug {
  id: string;
  category: string;
  description: string;
  module: string;
  precondition: string;
  steps: string;
  expected: string;
  actual: string;
  location: string;
  status: string;
  screenshot?: Buffer;
  trace?: string;
}

const stripAnsi = (s: string) => s.replace(/\u001b\[[0-9;]*m/g, "");

/** Pisahkan "TC-BT-012: [Negatif] judul" menjadi ID, kategori, dan judul. */
function parseTitle(title: string) {
  const m = title.match(/^(TC-[A-Z]{2}-\d{3}):\s*(?:\[(Positif|Negatif|Edge)\]\s*)?(.*)$/);
  return m ? { id: m[1], category: m[2] ?? "-", title: m[3] } : { id: "-", category: "-", title };
}

const VERBS: Record<string, string> = {
  Navigate: "Buka",
  Click: "Klik",
  "Double click": "Klik dua kali",
  Fill: "Isi",
  Check: "Centang",
  Uncheck: "Hapus centang",
  Hover: "Arahkan kursor ke",
  Press: "Tekan",
  "Select option": "Pilih opsi di",
  "Set input files": "Unggah file ke",
  "Set viewport size": "Ubah ukuran layar",
  "Clear cookies": "Hapus cookie (sesi login)",
  Reload: "Muat ulang halaman",
};

/** Langkah Playwright → kalimat langkah yang mudah dibaca, lengkap dengan URL/elemennya. */
function stepText(step: TestStep): string {
  const p = (step as TestStep & { params?: Record<string, unknown> }).params ?? {};
  const str = (v: unknown) => (typeof v === "string" ? v : v === undefined ? "" : JSON.stringify(v));
  const target = str(p.locator ?? p.selector);

  if (step.category === "expect") {
    const matcher = step.title.match(/^Expect "(.+)"$/)?.[1];
    // expect(nilai, "pesan"): judul langkahnya adalah pesan itu
    return matcher ? `Cek ${target || "nilai"} ${matcher}` : `Cek: ${step.title}`;
  }
  if (/^(GET|POST|PUT|PATCH|DELETE|HEAD)$/.test(step.title)) return `Kirim ${step.title} ${str(p.url)} (lewat API)`;
  const name = step.title.replace(/\s+".*"$/, ""); // mis. Fill "5000" → Fill
  const verb = VERBS[name] ?? name;
  const raw = str(p.value);
  // Playwright memotong nilai parameter di 200 karakter + "…", jadi panjang aslinya tidak diketahui
  const length = raw.length > 200 && raw.endsWith("…") ? "200+" : String(raw.length);
  const shown = raw.length > 40 ? `${raw.slice(0, 20)}…" (${length} karakter)` : `${raw}"`;
  const value = p.value !== undefined ? ` dengan "${shown}` : p.key !== undefined ? ` "${str(p.key)}"` : "";
  const extra = !target && p.url ? ` ${str(p.url)}` : !target && p.size ? ` ${str(p.size)}` : "";
  return `${verb}${target ? ` ${target}` : ""}${extra}${value}`;
}

/** Cek di dalam helper/page object (mis. tunggu halaman siap) bukan langkah reproduksi, kecuali yang gagal. */
const isSpecFile = (step: TestStep) => !step.location || step.location.file.endsWith(".spec.ts");

/** Langkah yang dijalankan di badan test (hook & fixture seperti login/cleanup tidak ikut). */
function collectSteps(steps: TestStep[], depth = 0, out: string[] = []): string[] {
  for (const step of steps) {
    if (["hook", "fixture", "test.attach"].includes(step.category)) continue;
    const indent = "   ".repeat(depth);
    const failed = step.error ? "  ← GAGAL DI SINI" : "";
    if (step.category === "test.step") {
      out.push(`${indent}${step.title}`);
      collectSteps(step.steps, depth + 1, out);
    } else if (step.category === "pw:api" || (step.category === "expect" && (isSpecFile(step) || step.error))) {
      const text = `${indent}${stepText(step)}${failed}`;
      if (out[out.length - 1] !== text) out.push(text);
    }
  }
  return out;
}

function formatSteps(steps: string[]): string {
  const shown = steps.length > MAX_STEPS ? [...steps.slice(0, 5), "…", ...steps.slice(-(MAX_STEPS - 6))] : steps;
  let n = 0;
  return shown.map((s) => (s === "…" ? "…" : `${++n}. ${s}`)).join("\n");
}

/** Ambil "Expected"/"Received" dari pesan error expect(); kalau tidak ada, pakai baris pertama error. */
function expectedActual(result: TestResult, steps: TestStep[]): { expected: string; actual: string } {
  const message = stripAnsi(result.error?.message ?? "").trim();
  const lines = message.split("\n").map((l) => l.trim());
  const pick = (re: RegExp) =>
    lines
      .filter((l) => re.test(l))
      .map((l) => l.replace(re, "").trim())
      .join("\n");

  if (result.status === "timedOut") {
    return { expected: "Test selesai dalam batas waktu", actual: lines[0] || "Test melebihi batas waktu" };
  }

  // pesan khusus dari expect(nilai, "pesan") muncul di baris pertama, sebelum "Expected:"
  const custom = !/^(Error:|expect\()/.test(lines[0] ?? "") && lines[0] ? `${lines[0]}\n` : "";
  const locator = pick(/^Locator:\s*/);
  const expected = pick(/^Expected(?: [a-z]+)?:\s*/);
  const received = pick(/^Received(?: [a-z]+)?:\s*/);
  if (expected || received) {
    return {
      expected: `${custom}${expected || "(lihat pesan error)"}${locator ? `\nElemen: ${locator}` : ""}`,
      actual: received || lines.filter((l) => /^Error:/.test(l)).slice(1).join("\n").replace(/^Error:\s*/gm, "") || lines[0],
    };
  }

  const failedExpect = findFailedStep(steps, "expect");
  return {
    expected: failedExpect ? failedExpect.title.replace(/^Expect\s+/, "") : "Test berjalan tanpa error",
    actual: lines.slice(0, 3).join("\n") || "Test gagal tanpa pesan error",
  };
}

function findFailedStep(steps: TestStep[], category: string): TestStep | undefined {
  for (const s of steps) {
    if (s.category === category && s.error) return s;
    const inner = findFailedStep(s.steps, category);
    if (inner) return inner;
  }
}

function precondition(test: TestCase): string {
  const project = test.parent.project()?.name;
  const parts = [
    project === "unauthenticated" ? "Belum login" : project === "authenticated" ? "Sudah login (akun E2E)" : `Project: ${project}`,
    "Data uji dibuat lewat API dengan prefix [E2E], tanggal Januari 2001",
  ];
  const viewport = test.parent.project()?.use.viewport;
  if (viewport) parts.push(`Layar ${viewport.width}×${viewport.height}`);
  return parts.join("\n");
}

function git(cmd: string) {
  try {
    return execSync(`git ${cmd}`, { stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
  } catch {
    return "-";
  }
}

export default class BugReportReporter implements Reporter {
  private config!: FullConfig;
  private rootDir = process.cwd();
  private tests: TestCase[] = [];
  private startedAt = new Date();

  onBegin(config: FullConfig, suite: Suite) {
    this.config = config;
    this.rootDir = config.rootDir;
    this.tests = suite.allTests();
    this.startedAt = new Date();
  }

  private toBug(test: TestCase): Bug {
    const result = test.results[test.results.length - 1];
    const { id, category, title } = parseTitle(test.title);
    const describe = test.titlePath().slice(3, -1).join(" › ");
    const file = path.relative(process.cwd(), test.location.file);
    const loc = result.error?.location;
    const screenshot =
      result.attachments.find((a) => a.name.endsWith("-diff.png") && a.path) ??
      result.attachments.find((a) => a.contentType === "image/png" && a.path && !a.name.endsWith("-expected.png"));
    const trace = result.attachments.find((a) => a.name === "trace" && a.path)?.path;
    const steps = collectSteps(result.steps);

    return {
      id,
      category,
      description: `${title}\n\nTest gagal${describe ? ` di "${describe}"` : ""}.`,
      module: file,
      precondition: precondition(test),
      steps: formatSteps(steps) || "(tidak ada langkah tercatat)",
      ...expectedActual(result, result.steps),
      location: loc ? `${path.relative(process.cwd(), loc.file)}:${loc.line}` : `${file}:${test.location.line}`,
      status: result.status === "timedOut" ? "Timeout" : "Gagal",
      screenshot: screenshot?.path && existsSync(screenshot.path) ? readFileSync(screenshot.path) : undefined,
      trace: trace ? `npx playwright show-trace ${path.relative(process.cwd(), trace)}` : undefined,
    };
  }

  async onEnd() {
    const failed = this.tests.filter((t) => t.outcome() === "unexpected");
    if (failed.length === 0) return;

    const bugs = failed.map((t) => this.toBug(t));
    const wb = new ExcelJS.Workbook();
    wb.creator = "Playwright bug report";
    this.writeSummary(wb, bugs.length);
    this.writeBugs(wb, bugs);
    // buka langsung di sheet "Bug"
    wb.views = [{ x: 0, y: 0, width: 20000, height: 12000, firstSheet: 0, activeTab: 1, visibility: "visible" }];

    mkdirSync(OUTPUT_DIR, { recursive: true });
    const d = this.startedAt;
    const pad = (n: number) => String(n).padStart(2, "0");
    const stamp = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}-${pad(d.getMinutes())}-${pad(d.getSeconds())}`;
    const file = path.join(OUTPUT_DIR, `bug-report-${stamp}.xlsx`);
    await wb.xlsx.writeFile(file);
    console.log(`\nLaporan bug (${bugs.length} test gagal): ${file}`);
  }

  private writeSummary(wb: ExcelJS.Workbook, failedCount: number) {
    const ws = wb.addWorksheet("Ringkasan");
    const count = (o: ReturnType<TestCase["outcome"]>) => this.tests.filter((t) => t.outcome() === o).length;
    const rows: [string, string | number][] = [
      ["Laporan bug regression test", ""],
      ["Waktu dijalankan", this.startedAt.toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })],
      ["Branch", git("branch --show-current")],
      ["Commit", git('log -1 --format="%h %s"')],
      ["Base URL", String(this.config.projects[0]?.use.baseURL ?? "-")],
      ["Total test", this.tests.length],
      ["Lulus", count("expected")],
      ["Gagal", failedCount],
      ["Flaky (lulus setelah diulang)", count("flaky")],
      ["Dilewati", count("skipped")],
    ];
    rows.forEach((r) => ws.addRow(r));
    ws.getColumn(1).width = 32;
    ws.getColumn(2).width = 70;
    ws.getRow(1).font = { bold: true, size: 14 };
    ws.getCell("B8").font = { bold: true, color: { argb: "FFC00000" } };
  }

  private writeBugs(wb: ExcelJS.Workbook, bugs: Bug[]) {
    const ws = wb.addWorksheet("Bug");
    ws.columns = [
      { header: "No", key: "no", width: 5 },
      { header: "ID Test", key: "id", width: 12 },
      { header: "Kategori", key: "category", width: 10 },
      { header: "Deskripsi issue", key: "description", width: 40 },
      { header: "Prasyarat", key: "precondition", width: 30 },
      { header: "Langkah reproduksi", key: "steps", width: 60 },
      { header: "Expected result", key: "expected", width: 40 },
      { header: "Actual result", key: "actual", width: 40 },
      { header: "Status", key: "status", width: 10 },
      { header: "File test", key: "module", width: 30 },
      { header: "Lokasi gagal", key: "location", width: 34 },
      { header: "Trace (ada sampai test dijalankan lagi)", key: "trace", width: 40 },
      { header: "Screenshot", key: "screenshot", width: SCREENSHOT_WIDTH / 7 },
    ];

    const header = ws.getRow(1);
    header.font = { bold: true, color: { argb: "FFFFFFFF" } };
    header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1F2937" } };
    header.alignment = { vertical: "middle" };
    ws.views = [{ state: "frozen", ySplit: 1, xSplit: 2 }];
    ws.autoFilter = { from: "A1", to: "M1" };

    bugs.forEach((bug, i) => {
      const { screenshot, ...cells } = bug;
      const row = ws.addRow({ no: i + 1, ...cells, trace: bug.trace ?? "-", screenshot: screenshot ? "" : "-" });
      row.alignment = { vertical: "top", wrapText: true };
      // tinggi baris = baris teks terbanyak di satu sel, termasuk baris yang terlipat karena panjang
      const lines = Math.max(
        ...ws.columns.map((col) => wrappedLines(String(row.getCell(col.key!).value ?? ""), col.width ?? 10)),
      );
      let height = Math.min(409, Math.max(30, lines * 15 + 4));

      if (screenshot) {
        const image = wb.addImage({ buffer: screenshot as unknown as ExcelJS.Buffer, extension: "png" });
        const width = SCREENSHOT_WIDTH;
        const ratio = pngRatio(screenshot);
        const imgHeight = Math.min(400, Math.round(width * ratio));
        ws.addImage(image, { tl: { col: 12, row: row.number - 1 }, ext: { width, height: imgHeight }, editAs: "oneCell" });
        height = Math.min(409, Math.max(height, imgHeight * 0.75 + 4));
      }
      row.height = height;
    });
  }

  printsToStdio() {
    return false;
  }
}

/** Perkiraan jumlah baris teks di sel setelah dilipat (lebar kolom Excel ≈ jumlah karakter per baris). */
function wrappedLines(text: string, width: number): number {
  const perLine = Math.max(1, Math.floor(width * 1.1));
  return text.split("\n").reduce((n, line) => n + Math.max(1, Math.ceil(line.length / perLine)), 0);
}

/** Perbandingan tinggi/lebar dari header PNG (IHDR). */
function pngRatio(png: Buffer): number {
  const width = png.readUInt32BE(16);
  const height = png.readUInt32BE(20);
  return width ? height / width : 0.6;
}
