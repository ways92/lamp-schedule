import { test as base } from "@playwright/test";
import { LedgerPage } from "./pages/LedgerPage";
import { FinanceDashboardPage } from "./pages/FinanceDashboardPage";
import { LoginPage } from "./pages/LoginPage";
import { HomeDashboardPage } from "./pages/HomeDashboardPage";

/**
 * `test` versi proyek ini: sama seperti `test` bawaan Playwright, ditambah page object siap pakai.
 *
 * Di spec cukup tulis:
 *   import { test, expect } from "../fixtures";
 *   test("...", async ({ ledgerPage }) => { await ledgerPage.goto(); });
 *
 * Tidak perlu `new LedgerPage(page)` sendiri; Playwright membuatnya untuk setiap test.
 */
type Pages = {
  ledgerPage: LedgerPage;
  dashboardPage: FinanceDashboardPage;
  loginPage: LoginPage;
  homePage: HomeDashboardPage;
};

export const test = base.extend<Pages>({
  ledgerPage: async ({ page }, use) => use(new LedgerPage(page)),
  dashboardPage: async ({ page }, use) => use(new FinanceDashboardPage(page)),
  loginPage: async ({ page }, use) => use(new LoginPage(page)),
  homePage: async ({ page }, use) => use(new HomeDashboardPage(page)),
});

export { expect } from "@playwright/test";
