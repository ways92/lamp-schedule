import { test, expect } from "../fixtures";

// Akses tanpa login (project "unauthenticated", tanpa sesi). ID test case: TC-TL-xxx
test.describe("Tanpa login (negatif)", () => {
  for (const [id, path] of [["TC-TL-001", "/keuangan"], ["TC-TL-002", "/keuangan/transaksi"]]) {
    test(`${id}: ${path} dialihkan ke /login`, async ({ page }) => {
      await page.goto(path);
      await expect(page).toHaveURL(/\/login/);
    });
  }

  test("TC-TL-003: API transaksi menolak akses (GET & DELETE)", async ({ request }) => {
    const get = await request.get("/api/keuangan/transaksi", { maxRedirects: 0 });
    expect([302, 307, 401]).toContain(get.status());
    const del = await request.delete("/api/keuangan/transaksi", { data: { ids: ["x"] }, maxRedirects: 0 });
    expect([302, 307, 401]).toContain(del.status());
  });

  test("TC-TL-004: API ekspor menolak akses", async ({ request }) => {
    const res = await request.get("/api/keuangan/ekspor", { maxRedirects: 0 });
    expect([302, 307, 401]).toContain(res.status());
  });

  test("TC-TL-005: login dengan password salah ditolak", async ({ page, loginPage }) => {
    await loginPage.goto();
    await loginPage.login("tidak-ada@contoh.test", "salah-sekali");
    await expect(page.getByText("Login gagal. Periksa email dan password Anda.")).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test("TC-TL-006: validasi form login: email tidak valid", async ({ page, loginPage }) => {
    await loginPage.goto();
    await loginPage.login("bukan-email", "abc");
    await expect(page.getByText("Email tidak valid")).toBeVisible();
  });
});
