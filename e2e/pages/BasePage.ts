import type { Locator, Page } from "@playwright/test";

/** Hal-hal yang sama di semua halaman. Page object lain mewarisi class ini. */
export class BasePage {
  constructor(readonly page: Page) {}

  /** Notifikasi toast (react-hot-toast) yang berisi teks tertentu. */
  toast(text: string | RegExp): Locator {
    return this.page.getByRole("status").filter({ hasText: text });
  }

  /** Lebar konten yang keluar dari layar (px). 0 berarti tidak ada scroll ke samping. */
  horizontalOverflow(): Promise<number> {
    return this.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  }
}
