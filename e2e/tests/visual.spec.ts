import { test, expect } from "../fixtures";
import { createTransaction, cleanupTestData, assertTestWindowSafe, testDate } from "../support/test-data";

// Visual regression: membandingkan tampilan halaman dengan screenshot acuan. ID test case: TC-VR-xxx
// Acuan ada di e2e/tests/visual.spec.ts-snapshots/. Kalau perubahan tampilan memang disengaja,
// perbarui acuannya dengan `npm run test:visual:update` lalu periksa gambar barunya.
// Acuan disimpan lokal saja (di .gitignore), tidak di-commit.
//
// Hanya bagian yang isinya tetap yang difoto: data uji Januari 2001, atau bagian yang tidak bergantung
// pada jam/data asli. Bagian yang berubah-ubah (sapaan, status lampu, data asli) tidak ikut difoto.

const MOBILE = { width: 375, height: 800 };

test.beforeAll(async ({ request }) => {
  await assertTestWindowSafe(request);
  await cleanupTestData(request);
  await createTransaction(request, { keterangan: "visual jual buah", tipe: "PEMASUKAN", akun: "CASH", jumlah: 2_000_000, tanggal: testDate(5) });
  await createTransaction(request, { keterangan: "visual pupuk", kategori: "PUPUK", akun: "DEBIT", jumlah: 500_000, tanggal: testDate(8) });
  await createTransaction(request, { keterangan: "visual upah", kategori: "UPAH", akun: "CASH", jumlah: 300_000, jumlahEkspektasi: 350_000, tanggal: testDate(12) });
});
test.afterAll(async ({ request }) => cleanupTestData(request));

test.describe("Visual · Keuangan Kebun", () => {
  test("TC-VR-001: [Positif] dashboard Januari 2001 (desktop)", async ({ page, dashboardPage }) => {
    await dashboardPage.goto();
    await expect(dashboardPage.recentRow("visual upah")).toBeVisible();
    await expect(page).toHaveScreenshot("keuangan-desktop.png", { fullPage: true });
  });

  test("TC-VR-002: [Positif] dashboard Januari 2001 (ponsel 375px)", async ({ page, dashboardPage }) => {
    await page.setViewportSize(MOBILE);
    await dashboardPage.goto();
    await expect(dashboardPage.recentRow("visual upah")).toBeVisible();
    await expect(page).toHaveScreenshot("keuangan-mobile.png", { fullPage: true });
  });
});

test.describe("Visual · Buku Transaksi", () => {
  test("TC-VR-003: [Positif] daftar transaksi Januari 2001 (desktop)", async ({ page, ledgerPage }) => {
    await ledgerPage.goto();
    await expect(ledgerPage.rows).toHaveCount(3);
    await expect(page).toHaveScreenshot("buku-transaksi-desktop.png", { fullPage: true });
  });

  test("TC-VR-004: [Positif] daftar transaksi Januari 2001 (ponsel 375px)", async ({ page, ledgerPage }) => {
    await page.setViewportSize(MOBILE);
    await ledgerPage.goto();
    await expect(ledgerPage.rows).toHaveCount(3);
    await expect(page).toHaveScreenshot("buku-transaksi-mobile.png", { fullPage: true });
  });

  test("TC-VR-005: [Positif] form Catat transaksi kosong", async ({ ledgerPage }) => {
    await ledgerPage.goto();
    const form = await ledgerPage.openNewTransactionForm();
    await expect(form.root).toHaveScreenshot("form-catat-transaksi.png");
  });
});

test.describe("Visual · halaman lain", () => {
  test("TC-VR-006: [Positif] kartu menu di halaman depan", async ({ homePage }) => {
    await homePage.goto();
    await expect(homePage.menu).toHaveScreenshot("halaman-depan-menu.png");
  });

  test("TC-VR-007: [Positif] form Mulai siklus baru di Jadwal Lampu", async ({ page }) => {
    await page.goto("/jadwal-lampu");
    const form = page.getByRole("region", { name: "Mulai siklus baru" });
    await expect(form.getByRole("button", { name: "Simpan jadwal" })).toBeDisabled();
    await expect(form).toHaveScreenshot("jadwal-lampu-form.png");
  });
});

test.describe("Visual · tanpa login", () => {
  test("TC-VR-008: [Positif] halaman login", async ({ page, loginPage }) => {
    // hapus sesi hanya di tab ini; test.use({ storageState }) ikut mengosongkan `request` di afterAll
    await page.context().clearCookies();
    await loginPage.goto();
    await expect(loginPage.loginButton).toBeVisible();
    await expect(page).toHaveScreenshot("login.png", { fullPage: true });
  });
});
