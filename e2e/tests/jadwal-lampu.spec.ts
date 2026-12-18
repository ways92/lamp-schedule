import { test, expect } from "../fixtures";

// Jadwal Lampu versi baru (/jadwal-lampu). ID test case: TC-JL-xxx
// Hanya membaca & memilih tanggal; tidak menekan Simpan agar jadwal asli tidak berubah.

test.describe("Jadwal Lampu baru · tampilan", () => {
  test("TC-JL-001: [Positif] status malam ini, form siklus baru, dan daftar siklus tampil", async ({ page }) => {
    await page.goto("/jadwal-lampu");
    await expect(page.getByRole("heading", { name: "Jadwal Lampu", level: 1 })).toBeVisible();
    await expect(page.getByRole("region", { name: "Status lampu malam ini" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Mulai siklus baru" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Semua siklus" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Simpan jadwal" })).toBeDisabled();
    await expect(page.getByRole("link", { name: "Tampilan lama" })).toHaveAttribute("href", "/lamp-schedule");
  });

  test("TC-JL-002: [Positif] memilih tanggal menampilkan pratinjau nyala, istirahat, dan perkiraan panen", async ({ page }) => {
    await page.goto("/jadwal-lampu");
    await page.getByLabel("Malam pertama").click();
    await page.locator(".ant-picker-cell-in-view", { hasText: /^1$/ }).first().click();

    const preview = page.getByRole("region", { name: "Mulai siklus baru" }).getByRole("listitem");
    await expect(preview.filter({ hasText: "Nyala 20 malam" })).toContainText(/1 \w+ – .*20 \w+/);
    await expect(preview.filter({ hasText: "Istirahat 10 hari" })).toContainText(/21 \w+ – .*30 \w+/);
    await expect(preview.filter({ hasText: "Perkiraan panen" })).toContainText(/\d+ \w+ – \d+ \w+ \d{4}/);
    await expect(page.getByRole("button", { name: "Simpan jadwal" })).toBeEnabled();
  });

  test("TC-JL-003: [Edge] tampilan mobile tidak bergeser ke samping", async ({ page, homePage }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/jadwal-lampu");
    await expect(page.getByRole("heading", { name: "Semua siklus" })).toBeVisible();
    expect(await homePage.horizontalOverflow()).toBe(0);
  });

  test("TC-JL-004: [Positif] tab tahun tersedia dan tahun sekarang aktif saat halaman dibuka", async ({ page }) => {
    const thisYear = String(Number(new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" }).slice(0, 4)));
    await page.goto("/jadwal-lampu");
    const tabs = page.getByRole("tablist", { name: "Tahun" });
    await expect(tabs.getByRole("tab", { name: thisYear })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("tabpanel")).toHaveAccessibleName(`Siklus tahun ${thisYear}`);

    const other = tabs.getByRole("tab").filter({ hasNotText: thisYear }).first();
    test.skip((await other.count()) === 0, "Belum ada siklus di tahun lain");
    const otherYear = (await other.textContent())!;
    await other.click();
    await expect(other).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("tabpanel")).toHaveAccessibleName(`Siklus tahun ${otherYear}`);
  });

  test("TC-JL-005: [Positif] aksi berupa ikon dan nama aksinya muncul saat di-hover", async ({ page }) => {
    await page.goto("/jadwal-lampu");
    await expect(page.getByRole("tabpanel")).toBeVisible();
    const edit = page.getByRole("button", { name: "Ubah" }).first();
    test.skip(!(await edit.isVisible()), "Belum ada siklus di tahun ini");
    await expect(edit).toHaveText("");
    await edit.hover();
    await expect(page.getByRole("tooltip", { name: "Ubah" })).toBeVisible();
    await page.getByRole("button", { name: "Hapus" }).first().hover();
    await expect(page.getByRole("tooltip", { name: "Hapus" })).toBeVisible();
  });

  test("TC-JL-006: [Positif] hover hari di pita siklus menampilkan tanggal dan fasenya", async ({ page }) => {
    await page.goto("/jadwal-lampu");
    await expect(page.getByRole("tabpanel")).toBeVisible();
    const strip = page.getByRole("region", { name: "Status lampu malam ini" }).getByRole("img");
    test.skip((await strip.count()) === 0, "Tidak ada siklus berjalan atau terjadwal");
    await strip.locator("span").first().hover();
    await expect(page.getByRole("tooltip")).toContainText(/Malam ke-1 nyala.*\d{4}/);
  });
});
