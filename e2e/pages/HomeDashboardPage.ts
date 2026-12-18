import type { Locator, Page } from "@playwright/test";
import { BasePage } from "./BasePage";

/** Halaman depan setelah login (/dashboard). */
export class HomeDashboardPage extends BasePage {
  readonly greeting: Locator;
  readonly lampTile: Locator;
  readonly profitTile: Locator;
  readonly lampScheduleCard: Locator;
  readonly newLampScheduleCard: Locator;
  readonly financeCard: Locator;
  readonly menu: Locator;

  constructor(page: Page) {
    super(page);
    this.greeting = page.getByRole("heading", { level: 1 });
    const summary = page.getByRole("region", { name: "Ringkasan hari ini" });
    this.lampTile = summary.getByRole("group", { name: "Lampu hari ini" });
    this.profitTile = summary.getByRole("group", { name: "Laba bersih" });
    this.lampScheduleCard = page.getByRole("link", { name: /Jadwal Lampu Naga/ }).filter({ hasNotText: /\(Baru\)/ });
    this.newLampScheduleCard = page.getByRole("link", { name: /Jadwal Lampu Naga \(Baru\)/ });
    this.financeCard = page.getByRole("link", { name: /Keuangan & Analitik/ });
    this.menu = page.locator("section", { has: this.financeCard });
  }

  async goto() {
    await this.page.goto("/dashboard");
  }
}
