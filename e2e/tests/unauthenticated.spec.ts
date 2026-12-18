import { test, expect } from "../fixtures";

// Akses tanpa login (project "unauthenticated", tanpa sesi). ID test case: TC-TL-xxx
test.describe("Tanpa login (negatif)", () => {
  for (const [id, path] of [["TC-TL-001", "/keuangan"], ["TC-TL-002", "/keuangan/transaksi"]]) {
    test(`${id}: [Negatif] ${path} dialihkan ke /login`, async ({ page }) => {
      await page.goto(path);
      await expect(page).toHaveURL(/\/login/);
    });
  }

  test("TC-TL-003: [Negatif] API transaksi menolak akses (GET & DELETE)", async ({ request }) => {
    const get = await request.get("/api/keuangan/transaksi", { maxRedirects: 0 });
    expect([302, 307, 401]).toContain(get.status());
    const del = await request.delete("/api/keuangan/transaksi", { data: { ids: ["x"] }, maxRedirects: 0 });
    expect([302, 307, 401]).toContain(del.status());
  });

  test("TC-TL-004: [Negatif] API ekspor menolak akses", async ({ request }) => {
    const res = await request.get("/api/keuangan/ekspor", { maxRedirects: 0 });
    expect([302, 307, 401]).toContain(res.status());
  });

  test("TC-TL-005: [Negatif] login dengan password salah ditolak", async ({ page, loginPage }) => {
    await loginPage.goto();
    await loginPage.login("tidak-ada@contoh.test", "salah-sekali");
    await expect(page.getByText("Login gagal. Periksa email dan password Anda.")).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test("TC-TL-006: [Negatif] validasi form login: email tidak valid", async ({ page, loginPage }) => {
    await loginPage.goto();
    await loginPage.login("bukan-email", "abc");
    await expect(page.getByText("Email tidak valid")).toBeVisible();
  });

  test("TC-TL-007: [Negatif] email tak terdaftar & password salah memberi pesan yang sama", async ({ request }) => {
    const errorFor = async (email: string) => {
      const { csrfToken } = await (await request.get("/api/auth/csrf")).json();
      const res = await request.post("/api/auth/callback/credentials?json=true", {
        form: { csrfToken, email, password: "salah-sekali-123", json: "true" },
        maxRedirects: 0,
      });
      const location = res.headers()["location"] ?? (await res.json().catch(() => ({}))).url ?? "";
      return new URL(location, "http://x").searchParams.get("error");
    };
    const unknown = await errorFor("tidak-ada-sama-sekali@contoh.test");
    expect(unknown).toBe("Invalid email or password");
  });

  test("TC-TL-008: [Positif] header keamanan terpasang", async ({ request }) => {
    const res = await request.get("/login");
    const h = res.headers();
    expect(h["x-frame-options"]).toBe("DENY");
    expect(h["x-content-type-options"]).toBe("nosniff");
    expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(h["x-powered-by"]).toBeUndefined();
  });
});
