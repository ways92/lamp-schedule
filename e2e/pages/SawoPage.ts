import type { Locator, Page } from "@playwright/test";
import { BasePage } from "./BasePage";

/** Halaman publik /sawo. */
export class SawoPage extends BasePage {
  readonly unpaidTab: Locator;
  readonly paidTab: Locator;
  readonly openItems: Locator;
  readonly unpaidTotal: Locator;

  constructor(page: Page) {
    super(page);
    this.unpaidTab = page.getByRole("button", { name: "Belum", exact: true });
    this.paidTab = page.getByRole("button", { name: "Lunas", exact: true });
    this.unpaidTotal = page.getByRole("paragraph").filter({ hasText: "Total belum dibayar" });
    this.openItems = page.getByRole("main").locator("button[aria-expanded=true]");
  }

  async goto() {
    await this.page.goto("/sawo");
    await this.page.getByRole("heading", { name: "Data Sawo & Pelem" }).waitFor();
  }

  /** Angka di "Total belum dibayar"; 0 bila totalnya tidak tampil (tidak ada tagihan). */
  async unpaidTotalAmount(): Promise<number> {
    if (!(await this.unpaidTotal.count())) return 0;
    return Number((await this.unpaidTotal.innerText()).replace(/\D/g, ""));
  }

  /** Tombol accordion berdasarkan teks tanggalnya, mis. "10 Januari 2001". */
  item(date: string): Locator {
    return this.page.getByRole("main").getByRole("button").filter({ hasText: date });
  }

  photo(fruit: string, date: string): Locator {
    return this.page.getByRole("img", { name: `Foto ${fruit} ${date}` });
  }
}
