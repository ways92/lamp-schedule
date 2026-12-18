import { test, expect } from "../fixtures";
import { TEST_MONTH, rupiah, createTransaction, cleanupTestData, assertTestWindowSafe } from "../support/test-data";

// Halaman Keuangan Kebun (dashboard). ID test case: TC-KK-xxx
// Data uji Januari 2001: masuk 2.000.000 (Kas), keluar pupuk 500.000 (Bank) → laba 1.500.000
test.beforeAll(async ({ request }) => {
  await assertTestWindowSafe(request);
  await cleanupTestData(request);
  await createTransaction(request, { keterangan: "dash jual buah", tipe: "PEMASUKAN", akun: "CASH", jumlah: 2_000_000 });
  await createTransaction(request, { keterangan: "dash pupuk", kategori: "PUPUK", akun: "DEBIT", jumlah: 500_000 });
});
test.afterAll(async ({ request }) => cleanupTestData(request));

test.describe("Keuangan Kebun · positif", () => {
  test.beforeEach(async ({ dashboardPage }) => {
    await dashboardPage.goto();
    await expect(dashboardPage.heading).toBeVisible();
  });

  test("TC-KK-001: [Positif] header menampilkan bulan aktif dan tombol aksi", async ({ dashboardPage }) => {
    await expect(dashboardPage.monthPickerInput).toHaveValue(/2001/);
    await expect(dashboardPage.importJournalButton).toBeVisible();
    await expect(dashboardPage.reportButton).toBeVisible();
  });

  test("TC-KK-002: [Positif] metrik uang masuk, uang keluar, dan laba sesuai data", async ({ dashboardPage }) => {
    await expect(dashboardPage.main).toContainText(rupiah("2.000.000"));
    await expect(dashboardPage.main).toContainText(rupiah("500.000"));
    await expect(dashboardPage.main).toContainText(rupiah("1.500.000"));
  });

  test("TC-KK-003: [Positif] tabel Transaksi terbaru: label akun, tanpa kolom Aksi dan tanpa centang", async ({ dashboardPage }) => {
    const table = dashboardPage.recentTransactions;
    await expect(dashboardPage.recentRow("dash jual buah")).toContainText("IN CASH");
    await expect(dashboardPage.recentRow("dash pupuk")).toContainText("OUT DEBIT");
    await expect(table.getByRole("columnheader", { name: "Aksi" })).toHaveCount(0);
    await expect(table.locator(".ant-checkbox")).toHaveCount(0);
    // Keterangan adalah kolom terakhir di dashboard
    await expect(table.getByRole("columnheader").last()).toHaveText("Keterangan");
  });

  test("TC-KK-004: [Positif] rincian pengeluaran memuat kategori Pupuk", async ({ dashboardPage }) => {
    await expect(dashboardPage.expenseBreakdown).toContainText(/pupuk/i);
  });

  test("TC-KK-005: [Positif] navigasi bulan ‹ › mengubah ?bulan=", async ({ page, dashboardPage }) => {
    await dashboardPage.previousMonthButton.click();
    await expect(page).toHaveURL(/bulan=2000-12/);
    await dashboardPage.nextMonthButton.click();
    await expect(page).toHaveURL(/bulan=2001-01/);
    await dashboardPage.nextMonthButton.click();
    await expect(page).toHaveURL(/bulan=2001-02/);
  });

  test("TC-KK-006: [Positif] strip bulan: bulan aktif ditandai dan bisa diklik", async ({ page, dashboardPage }) => {
    await expect(dashboardPage.monthStripLink(TEST_MONTH)).toHaveAttribute("aria-current", "page");
    await dashboardPage.monthStripLink("2000-12").click();
    await expect(page).toHaveURL(/bulan=2000-12/);
  });

  test("TC-KK-007: [Positif] tautan Lihat semua membuka Buku Transaksi", async ({ page, dashboardPage, ledgerPage }) => {
    await dashboardPage.seeAllLink.click();
    await expect(page).toHaveURL(/\/keuangan\/transaksi/);
    await expect(ledgerPage.heading).toBeVisible();
  });

  test("TC-KK-008: [Positif] tombol Laporan membuka laporan bulan aktif di tab baru", async ({ dashboardPage }) => {
    await expect(dashboardPage.reportLink()).toHaveAttribute("target", "_blank");
    const reportTab = await dashboardPage.openReportInNewTab();
    expect(reportTab.url()).toContain(`/keuangan/laporan?bulan=${TEST_MONTH}`);
    await reportTab.close();
  });

  // Respon impor jurnal di-mock supaya tidak ada data yang benar-benar dibuat
  test("TC-KK-009: [Positif] Impor dari Jurnal: berhasil", async ({ page, dashboardPage }) => {
    await dashboardPage.mockJournalImport({ json: { imported: 3 } });
    await dashboardPage.importJournalButton.click();
    await expect(page.getByText("Berhasil mengimpor 3 transaksi baru dari Jurnal!")).toBeVisible();
  });

  test("TC-KK-010: [Positif] Impor dari Jurnal: tidak ada data baru", async ({ page, dashboardPage }) => {
    await dashboardPage.mockJournalImport({ json: { imported: 0 } });
    await dashboardPage.importJournalButton.click();
    await expect(page.getByText("Tidak ada data baru di Jurnal yang perlu diimpor.")).toBeVisible();
  });
});

test.describe("Keuangan Kebun · negatif", () => {
  test("TC-KK-011: [Negatif] Impor dari Jurnal gagal di server → pesan error", async ({ page, dashboardPage }) => {
    await dashboardPage.mockJournalImport({ status: 500, json: { error: "x" } });
    await dashboardPage.goto();
    await dashboardPage.importJournalButton.click();
    await expect(page.getByText(/Gagal melakukan auto-import/)).toBeVisible();
  });

  test("TC-KK-012: [Negatif] parameter bulan tidak valid tidak membuat halaman error 500", async ({ dashboardPage }) => {
    const response = await dashboardPage.goto("bukan-bulan");
    expect(response?.status()).toBeLessThan(500);
  });
});

test.describe("Keuangan Kebun · edge", () => {
  test("TC-KK-013: [Edge] bulan tanpa transaksi: tabel kosong dan angka Rp 0", async ({ dashboardPage }) => {
    await dashboardPage.goto("1990-01");
    await expect(dashboardPage.recentTransactions).toContainText("Belum ada transaksi untuk filter ini.");
    await expect(dashboardPage.noExpenseMessage).toBeVisible();
    await expect(dashboardPage.main).toContainText(rupiah("0"));
  });

  test("TC-KK-014: [Edge] tampilan ponsel 375px tidak melebar ke samping", async ({ page, dashboardPage }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await dashboardPage.goto();
    await expect(dashboardPage.heading).toBeVisible();
    expect(await dashboardPage.horizontalOverflow()).toBeLessThanOrEqual(1);
  });
});
