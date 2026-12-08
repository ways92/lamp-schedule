import { test as setup, expect } from "../fixtures";
import { AUTH_FILE } from "../../playwright.config";
import { assertTestWindowSafe } from "../support/test-data";

// Login sekali, simpan sesi ke AUTH_FILE; semua test di project "authenticated" memakai sesi ini.
setup("login & pastikan jendela data uji kosong", async ({ page, loginPage }) => {
  const email = process.env.E2E_EMAIL;
  const password = process.env.E2E_PASSWORD;
  if (!email || !password) throw new Error("Isi E2E_EMAIL dan E2E_PASSWORD di .env.local (lihat e2e/README.md)");

  await loginPage.goto();
  await loginPage.login(email, password);
  await page.waitForURL("**/lamp-schedule");
  await page.context().storageState({ path: AUTH_FILE });

  await assertTestWindowSafe(page.request);
  await expect(page).toHaveURL(/lamp-schedule/);
});
