// Membaca file .xlsx format "Totalan" (Tanggal | Deskripsi | Jumlah | Kategori | Balance Expected | Balance Actual | Selisih | Note).
// Murni (tanpa database) supaya bisa dites: lihat scripts/cek-impor-xlsx.ts.
import ExcelJS from "exceljs";
import { KategoriTransaksi, TipeTransaksi } from "@prisma/client";
import { OPSI_KATEGORI, kodeTransaksi } from "@/lib/keuangan/validasi";

export interface BarisImpor {
  baris: number; // nomor baris di Excel
  tanggal: string | null; // YYYY-MM-DD
  tipe: TipeTransaksi | null;
  akun: "CASH" | "DEBIT" | null; // dari kolom Kategori (IN CASH / OUT DEBIT)
  kategori: KategoriTransaksi;
  jumlahEkspektasi: number;
  jumlah: number;
  keterangan: string;
  masalah: string | null; // alasan baris tidak bisa diimpor
}

const KOLOM: Record<string, RegExp> = {
  tanggal: /^tanggal/i,
  deskripsi: /deskripsi|uraian/i,
  kategori: /^kategori\s*$/i,
  kategoriKebun: /^kategori kebun/i, // ditulis oleh ekspor; bila ada, dipakai alih-alih tebakan
  ekspektasi: /expected|ekspektasi/i,
  aktual: /actual|aktual/i,
  note: /^note|^catatan$/i,
};

// Nilai sel exceljs bisa berupa rumus, rich text, hyperlink, dll.
function nilai(v: ExcelJS.CellValue): unknown {
  if (v && typeof v === "object" && !(v instanceof Date)) {
    if ("result" in v) return nilai(v.result as ExcelJS.CellValue);
    if ("richText" in v) return v.richText.map((t) => t.text).join("");
    if ("text" in v) return v.text;
    if ("error" in v) return null;
  }
  return v;
}

const teks = (v: unknown) => (v === null || v === undefined ? "" : String(v).trim());

// "Rp 1,485,000.00", "1.485.000", "41,4", 1485000 -> angka. Pemisah terakhir yang diikuti != 3 digit dianggap desimal.
export function parseRupiah(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v !== "string") return null;
  let s = v.replace(/[^\d,.-]/g, "");
  if (!/\d/.test(s)) return null;
  const koma = s.lastIndexOf(","), titik = s.lastIndexOf(".");
  let desimal = "";
  if (koma > -1 && titik > -1) desimal = koma > titik ? "," : ".";
  else {
    const sep = koma > -1 ? "," : titik > -1 ? "." : "";
    const bagian = sep ? s.split(sep) : [];
    if (sep && bagian.length === 2 && bagian[1].length !== 3) desimal = sep;
  }
  const ribuan = desimal === "," ? "." : desimal === "." ? "," : null;
  s = ribuan ? s.split(ribuan).join("") : s.replace(/[.,]/g, "");
  if (desimal === ",") s = s.replace(",", ".");
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : null;
}

const iso = (y: number, m: number, d: number) =>
  `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

// Date (exceljs: UTC), nomor seri Excel, "September 3, 2026", "2026-09-03", "03/09/2026" (hari/bulan/tahun).
export function parseTanggal(v: unknown): string | null {
  if (v instanceof Date && !isNaN(v.getTime())) return iso(v.getUTCFullYear(), v.getUTCMonth() + 1, v.getUTCDate());
  if (typeof v === "number" && v > 20000 && v < 80000) return parseTanggal(new Date(Math.round((v - 25569) * 86400000)));
  const s = teks(v);
  if (!s) return null;
  const dmy = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (dmy) return iso(+dmy[3], +dmy[2], +dmy[1]);
  const t = new Date(s);
  return isNaN(t.getTime()) ? null : iso(t.getFullYear(), t.getMonth() + 1, t.getDate());
}

// Tebakan awal dari deskripsi; pengguna bisa mengubahnya di pratinjau.
const TEBAKAN: [RegExp, KategoriTransaksi][] = [
  [/bibit|stek/i, KategoriTransaksi.PENJUALAN_BIBIT],
  [/subsidi/i, KategoriTransaksi.SUBSIDI],
  [/hibah/i, KategoriTransaksi.HIBAH],
  [/unduh|panen|buah|naga|sawo|pelem|mangga|jual/i, KategoriTransaksi.PENJUALAN_BUAH],
  [/npk|pupuk|urea|kompos|kandang|mkp|kcl|tsp|\bza\b|phonska|dolomit/i, KategoriTransaksi.PUPUK],
  [/insek|pestisida|fungisida|herbisida|racun|hama/i, KategoriTransaksi.PESTISIDA],
  [/upah|gaji|tukang|kuli|borongan/i, KategoriTransaksi.UPAH],
  [/paralon|pipa|selang|pompa|irigasi|sambungan|\bair\b/i, KategoriTransaksi.IRIGASI],
  [/bensin|solar|ongkir|transport|angkut|bbm/i, KategoriTransaksi.TRANSPORTASI],
  [/alat|cangkul|gunting|sprayer|tangki|face ?shield|sarung/i, KategoriTransaksi.ALAT],
];
const MASUK = new Set<KategoriTransaksi>([
  KategoriTransaksi.PENJUALAN_BUAH, KategoriTransaksi.PENJUALAN_BIBIT, KategoriTransaksi.SUBSIDI,
  KategoriTransaksi.HIBAH, KategoriTransaksi.LAINNYA_MASUK,
]);

export function tebakKategori(deskripsi: string, tipe: TipeTransaksi | null): KategoriTransaksi {
  const masuk = tipe === TipeTransaksi.PEMASUKAN;
  const cocok = TEBAKAN.find(([re, k]) => re.test(deskripsi) && MASUK.has(k) === masuk);
  return cocok ? cocok[1] : masuk ? KategoriTransaksi.LAINNYA_MASUK : KategoriTransaksi.LAINNYA_KELUAR;
}

// "Pupuk" / "PUPUK" -> enum, hanya bila cocok dengan tipe
function kategoriDariLabel(label: string, tipe: TipeTransaksi | null): KategoriTransaksi | null {
  if (!label || !tipe) return null;
  const l = label.trim().toLowerCase();
  return OPSI_KATEGORI[tipe].find((o) => o.label.toLowerCase() === l || o.value.toLowerCase() === l)?.value ?? null;
}

export async function bacaXlsxTransaksi(data: ArrayBuffer): Promise<BarisImpor[]> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(data);
  const ws = wb.worksheets[0];
  if (!ws) throw new Error("File tidak berisi sheet.");

  // Cari baris header (ringkasan di atasnya dilewati)
  let barisHeader = 0;
  const kolom: Partial<Record<keyof typeof KOLOM, number>> = {};
  for (let r = 1; r <= Math.min(ws.rowCount, 40) && !barisHeader; r++) {
    const temuan: typeof kolom = {};
    ws.getRow(r).eachCell((cell, c) => {
      const t = teks(nilai(cell.value));
      for (const [k, re] of Object.entries(KOLOM)) if (re.test(t) && !(k in temuan)) { temuan[k as keyof typeof KOLOM] = c; break; }
    });
    if (temuan.tanggal && temuan.deskripsi && temuan.kategori && (temuan.aktual || temuan.ekspektasi)) {
      barisHeader = r;
      Object.assign(kolom, temuan);
    }
  }
  if (!barisHeader) throw new Error("Header tidak ditemukan. Pastikan ada kolom Tanggal, Deskripsi, Kategori, dan Balance Expected/Actual.");

  const hasil: BarisImpor[] = [];
  let tanggalTerakhir: string | null = null; // sel tanggal yang di-merge hanya berisi nilai di baris pertama
  for (let r = barisHeader + 1; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    const ambil = (k: keyof typeof KOLOM) => (kolom[k] ? nilai(row.getCell(kolom[k]!).value) : null);

    const deskripsi = teks(ambil("deskripsi"));
    const kodeKategori = teks(ambil("kategori")).toUpperCase();
    const ekspektasiMentah = parseRupiah(ambil("ekspektasi"));
    const aktualMentah = parseRupiah(ambil("aktual"));
    // baris kosong, termasuk baris siap isi yang baru berisi tanggal / IN / OUT
    if (!deskripsi && ekspektasiMentah === null && aktualMentah === null) continue;

    const tglSel = parseTanggal(ambil("tanggal"));
    if (tglSel) tanggalTerakhir = tglSel;
    const tanggal = tglSel ?? tanggalTerakhir;

    const kode = kodeKategori.match(/^(IN|OUT)\b\s*(CASH|DEBIT)?/);
    const tipe = kode ? (kode[1] === "IN" ? TipeTransaksi.PEMASUKAN : TipeTransaksi.PENGELUARAN) : null;
    // Sheet lama menulis pengeluaran sebagai angka minus (OUT -85000). Arah uang sudah ada di `tipe`, jadi minusnya dibuang.
    const tanpaMinus = (n: number) => (tipe === TipeTransaksi.PENGELUARAN ? Math.abs(n) : n);
    const jumlah = tanpaMinus(aktualMentah ?? 0);
    const jumlahEkspektasi = tanpaMinus(ekspektasiMentah ?? jumlah);
    const note = teks(ambil("note"));

    hasil.push({
      baris: r,
      tanggal,
      tipe,
      akun: (kode?.[2] as "CASH" | "DEBIT") ?? null,
      kategori: kategoriDariLabel(teks(ambil("kategoriKebun")), tipe) ?? tebakKategori(deskripsi, tipe),
      jumlahEkspektasi,
      jumlah,
      keterangan: [deskripsi, note].filter(Boolean).join(" · ").slice(0, 200),
      masalah: !tanggal
        ? "Tanggal kosong"
        : !tipe
          ? `Kategori "${kodeKategori || "-"}" bukan IN/OUT`
          : jumlah < 0 || jumlahEkspektasi < 0
            ? "Uang masuk tidak boleh minus"
            : jumlahEkspektasi < 1
              ? "Jumlah catatan (expected) harus minimal Rp 1"
              : null,
    });
  }
  return hasil;
}

// Kunci untuk mendeteksi transaksi yang sudah pernah diimpor/dicatat
export const kunciTransaksi = (t: { tanggal: string; tipe: string; jumlah: number; jumlahEkspektasi: number; keterangan: string | null }) =>
  [t.tanggal, t.tipe, Math.round(t.jumlah), Math.round(t.jumlahEkspektasi), (t.keterangan ?? "").trim().toLowerCase()].join("|");

// ---------- Ekspor: menulis format yang sama supaya bisa diimpor kembali ----------

export interface BarisEkspor {
  tanggal: Date;
  tipe: TipeTransaksi;
  kategori: KategoriTransaksi;
  akun: "CASH" | "DEBIT" | null;
  jumlahEkspektasi: number;
  jumlah: number;
  keterangan: string | null;
}

const BARIS_HEADER = 6;
const FORMAT_RP = '"Rp "#,##0;-"Rp "#,##0';
const isi = (argb: string) => ({ type: "pattern" as const, pattern: "solid" as const, fgColor: { argb } });

export async function tulisXlsxTransaksi(rows: BarisEkspor[]): Promise<ArrayBuffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Buku Transaksi", { views: [{ state: "frozen", ySplit: BARIS_HEADER }] });
  ws.columns = [16, 34, 10, 12, 24, 24, 20, 24, 18].map((width) => ({ width }));

  const awal = BARIS_HEADER + 1;
  const akhir = BARIS_HEADER + rows.length;
  const jumlahSaat = (tipe: TipeTransaksi, kunci: "jumlahEkspektasi" | "jumlah") =>
    rows.filter((r) => r.tipe === tipe).reduce((a, r) => a + r[kunci], 0);
  // Rumus SUMIF supaya ringkasan ikut berubah bila data diedit di Excel
  const sumif = (kode: "IN" | "OUT", kol: "E" | "F", hasil: number) =>
    rows.length ? { formula: `SUMIF(D${awal}:D${akhir},"${kode}*",${kol}${awal}:${kol}${akhir})`, result: hasil } : 0;

  const eM = jumlahSaat("PEMASUKAN", "jumlahEkspektasi"), eK = jumlahSaat("PENGELUARAN", "jumlahEkspektasi");
  const aM = jumlahSaat("PEMASUKAN", "jumlah"), aK = jumlahSaat("PENGELUARAN", "jumlah");
  const aktualAkun = (tipe: TipeTransaksi, akun: "CASH" | "DEBIT") =>
    rows.filter((r) => r.tipe === tipe && r.akun === akun).reduce((t, r) => t + r.jumlah, 0);
  const sumifAkun = (kode: string, hasil: number) =>
    rows.length ? { formula: `SUMIF(D${awal}:D${akhir},"${kode}",F${awal}:F${akhir})`, result: hasil } : 0;

  // A1:D4 — saldo aktual per akun (seperti sheet "Totalan")
  const cM = aktualAkun("PEMASUKAN", "CASH"), cK = aktualAkun("PENGELUARAN", "CASH");
  const dM = aktualAkun("PEMASUKAN", "DEBIT"), dK = aktualAkun("PENGELUARAN", "DEBIT");
  const tulis = (alamat: string, v: ExcelJS.CellValue) => (ws.getCell(alamat).value = v);
  tulis("A1", "TIPE"); tulis("B1", "MASUK"); tulis("C1", "KELUAR"); tulis("D1", "SISA SALDO (yg dipegang)");
  tulis("A2", "Tunai (Cash)"); tulis("B2", sumifAkun("IN CASH", cM)); tulis("C2", sumifAkun("OUT CASH", cK)); tulis("D2", { formula: "B2-C2", result: cM - cK });
  tulis("A3", "Debit (Bank)"); tulis("B3", sumifAkun("IN DEBIT", dM)); tulis("C3", sumifAkun("OUT DEBIT", dK)); tulis("D3", { formula: "B3-C3", result: dM - dK });
  tulis("A4", "Gabungan"); tulis("B4", { formula: "B2+B3", result: cM + dM }); tulis("C4", { formula: "C2+C3", result: cK + dK }); tulis("D4", { formula: "D2+D3", result: cM - cK + dM - dK });

  // H1:K4 — total catatan vs aktual (termasuk transaksi tanpa akun)
  tulis("H1", "TIPE"); tulis("I1", "MASUK"); tulis("J1", "KELUAR"); tulis("K1", "SISA SALDO");
  tulis("H2", "Total Balance Expected (Catatan)"); tulis("I2", sumif("IN", "E", eM)); tulis("J2", sumif("OUT", "E", eK)); tulis("K2", { formula: "I2-J2", result: eM - eK });
  tulis("H3", "Total Balance Actual (Bank/Kas)"); tulis("I3", sumif("IN", "F", aM)); tulis("J3", sumif("OUT", "F", aK)); tulis("K3", { formula: "I3-J3", result: aM - aK });
  tulis("H4", "Selisih (Variance)"); tulis("I4", { formula: "I2-I3", result: eM - aM }); tulis("J4", { formula: "J2-J3", result: eK - aK }); tulis("K4", { formula: "K2-K3", result: eM - eK - (aM - aK) });

  for (let r = 1; r <= 4; r++) {
    ws.getRow(r).font = { bold: true };
    for (const c of [1, 2, 3, 4]) {
      const cell = ws.getCell(r, c);
      cell.fill = isi(r === 1 ? "FF22D3EE" : c === 4 ? "FFFFFF00" : "FFFFFFFF");
      if (c > 1) cell.numFmt = FORMAT_RP;
    }
    for (const c of [8, 9, 10, 11]) {
      const cell = ws.getCell(r, c);
      cell.fill = isi(r === 1 ? "FFFF00FF" : r === 3 ? "FF76A5AF" : "FFFF9900");
      if (c > 8) cell.numFmt = FORMAT_RP;
    }
  }
  ws.getColumn(10).width = 18;
  ws.getColumn(11).width = 18;

  const header = ws.getRow(BARIS_HEADER);
  header.values = ["Tanggal", "Deskripsi", "Jumlah", "Kategori", "Balance Expected (Catatan)", "Balance Actual (Bank/Kas)", "Selisih (Variance)", "Note", "Kategori Kebun"];
  header.font = { bold: true };
  header.eachCell((c) => (c.fill = isi("FF00FFFF")));
  ws.autoFilter = { from: { row: BARIS_HEADER, column: 1 }, to: { row: BARIS_HEADER, column: 9 } };

  const label = (r: BarisEkspor) => OPSI_KATEGORI[r.tipe].find((o) => o.value === r.kategori)?.label ?? r.kategori;
  rows.forEach((t, i) => {
    const n = awal + i;
    const row = ws.getRow(n);
    // tanggal hari UTC: sama dengan kunci anti-dobel saat impor ulang
    const tgl = new Date(Date.UTC(t.tanggal.getUTCFullYear(), t.tanggal.getUTCMonth(), t.tanggal.getUTCDate()));
    row.values = [
      tgl, t.keterangan ?? "", null, kodeTransaksi(t.tipe, t.akun),
      t.jumlahEkspektasi, t.jumlah, { formula: `E${n}-F${n}`, result: t.jumlahEkspektasi - t.jumlah }, null, label(t),
    ];
    row.getCell(1).numFmt = "mmmm d, yyyy";
    [5, 6, 7].forEach((c) => (row.getCell(c).numFmt = FORMAT_RP));
    // warna seperti dropdown di sheet: IN CASH biru, OUT CASH coklat, IN DEBIT hijau, OUT DEBIT merah muda
    const warna = { "IN CASH": "FFCFE2F3", "OUT CASH": "FF7F4F24", "IN DEBIT": "FFD9EAD3", "OUT DEBIT": "FFF4CCCC" }[kodeTransaksi(t.tipe, t.akun)];
    row.getCell(4).fill = isi(warna ?? (t.tipe === "PEMASUKAN" ? "FFD9EAD3" : "FFF4CCCC"));
    if (t.tipe === "PENGELUARAN" && t.akun === "CASH") row.getCell(4).font = { color: { argb: "FFFFFFFF" } };
  });

  return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
}
