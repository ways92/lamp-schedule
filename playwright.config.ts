import { defineConfig, devices } from "@playwright/test";
import { loadEnvConfig } from "@next/env";

// E2E_EMAIL / E2E_PASSWORD dibaca dari .env.local (lihat e2e/README.md)
loadEnvConfig(process.cwd());

export const AUTH_FILE = "playwright/.auth/user.json";
const BASE_URL = process.env.E2E_BASE_URL ?? "http://localhost:3000";

export default defineConfig({
  testDir: "e2e",
  // satu database bersama: test dijalankan berurutan agar data uji tidak saling ganggu
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  // toleransi kecil untuk perbedaan anti-aliasing; perubahan tata letak tetap tertangkap
  expect: { timeout: 15_000, toHaveScreenshot: { maxDiffPixelRatio: 0.01, stylePath: "e2e/support/screenshot.css" } },
  // bug-report-reporter: kalau ada test gagal, buat laporan bug Excel di bug-reports/
  reporter: [["list"], ["html", { open: "never" }], ["./e2e/support/bug-report-reporter.ts"]],
  use: {
    baseURL: BASE_URL,
    locale: "id-ID",
    timezoneId: "Asia/Jakarta",
    reducedMotion: "reduce", // angka berjalan langsung tampil nilai akhirnya
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    // 1. login sekali & simpan sesi; setelah semua test selesai, jalankan "cleanup"
    { name: "setup", testMatch: /setup\/auth\.setup\.ts/, teardown: "cleanup" },
    // 2. hapus sisa data uji [E2E]
    { name: "cleanup", testMatch: /setup\/cleanup\.teardown\.ts/ },
    // 3. test yang butuh login (memakai sesi dari "setup")
    {
      name: "authenticated",
      testMatch: /tests\/.*\.spec\.ts/,
      testIgnore: /unauthenticated\.spec\.ts/,
      use: { ...devices["Desktop Chrome"], storageState: AUTH_FILE },
      dependencies: ["setup"],
    },
    // 4. test tanpa login
    { name: "unauthenticated", testMatch: /tests\/unauthenticated\.spec\.ts/, use: { ...devices["Desktop Chrome"] } },
  ],
  webServer: {
    command: "npm run dev",
    url: BASE_URL,
    reuseExistingServer: true,
    timeout: 180_000,
  },
});
