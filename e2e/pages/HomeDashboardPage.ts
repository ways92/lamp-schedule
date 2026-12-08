import type { Locator, Page } from "@playwright/test";
import { BasePage } from "./BasePage";

/** Halaman depan setelah login (/dashboard). */
export class HomeDashboardPage extends BasePage {
  readonly greeting: Locator;
  readonly lampTile: Locator;
  readonly profitTile: Locator;
  readonly lampScheduleCard: Locator;
  readonly financeCard: Locator;

  constructor(page: Page) {
    super(page);
    this.greeting = page.getByRole("heading", { level: 1 });
    const summary = page.getByRole("region", { name: "Ringkasan hari ini" });
    this.lampTile = summary.locator("div.rounded-3xl", { hasText: "Lampu hari ini" });
    this.profitTile = summary.locator("div.rounded-3xl", { hasText: "Laba bersih" });
    this.lampScheduleCard = page.getByRole("link", { name: /Jadwal Lampu Naga/ });
    this.financeCard = page.getByRole("link", { name: /Keuangan & Analitik/ });
  }

  async goto() {
    await this.page.goto("/dashboard");
  }
}
