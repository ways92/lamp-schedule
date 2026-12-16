import type { Locator, Page, Response } from "@playwright/test";
import { BasePage } from "./BasePage";
import { TEST_MONTH } from "../support/test-data";

/** Halaman Keuangan Kebun / dashboard (/keuangan?bulan=YYYY-MM). */
export class FinanceDashboardPage extends BasePage {
  readonly heading: Locator;
  readonly main: Locator;
  readonly monthPickerInput: Locator;
  readonly previousMonthButton: Locator;
  readonly nextMonthButton: Locator;
  readonly monthStrip: Locator;
  readonly importJournalButton: Locator;
  readonly reportButton: Locator;
  readonly recentTransactions: Locator;
  readonly expenseBreakdown: Locator;
  readonly noExpenseMessage: Locator;
  readonly seeAllLink: Locator;

  constructor(page: Page) {
    super(page);
    this.heading = page.getByRole("heading", { name: "Keuangan Kebun" });
    this.main = page.locator("main");
    this.monthPickerInput = page.locator("header .ant-picker input");
    this.previousMonthButton = page.getByRole("button", { name: "Bulan sebelumnya" });
    this.nextMonthButton = page.getByRole("button", { name: "Bulan berikutnya" });
    this.monthStrip = page.getByRole("navigation", { name: "Pilih bulan" });
    this.importJournalButton = page.getByRole("button", { name: /Impor dari Jurnal/ });
    this.reportButton = page.getByRole("button", { name: /Laporan/ });
    this.recentTransactions = page.locator("section", { has: page.getByRole("heading", { name: "Transaksi terbaru" }) });
    this.expenseBreakdown = page.locator("section", { has: page.getByRole("heading", { name: "Ke mana uang keluar" }) });
    this.noExpenseMessage = page.getByText("Belum ada pengeluaran di bulan ini.");
    this.seeAllLink = page.getByRole("link", { name: /Lihat semua/ });
  }

  /** Buka dashboard untuk bulan tertentu (default: bulan uji). Mengembalikan respons HTTP halaman. */
  async goto(month: string = TEST_MONTH): Promise<Response | null> {
    return this.page.goto(`/keuangan?bulan=${month}`);
  }

  /** Baris di tabel "Transaksi terbaru" yang memuat teks tertentu. */
  recentRow(text: string): Locator {
    return this.recentTransactions.locator("tr.ant-table-row", { hasText: text });
  }

  /** Link bulan di strip laba bulanan, mis. monthStripLink("2000-12"). */
  monthStripLink(month: string): Locator {
    return this.monthStrip.locator(`a[href="/keuangan?bulan=${month}"]`);
  }

  reportLink(month: string = TEST_MONTH): Locator {
    return this.page.locator(`a[href="/keuangan/laporan?bulan=${month}"]`);
  }

  /** Klik Laporan dan kembalikan tab baru yang terbuka. */
  async openReportInNewTab(month: string = TEST_MONTH): Promise<Page> {
    const [tab] = await Promise.all([this.page.context().waitForEvent("page"), this.reportLink(month).click()]);
    await tab.waitForLoadState();
    return tab;
  }

  /** Ganti respons API Impor dari Jurnal dengan data tiruan, supaya tidak ada data yang benar-benar dibuat. */
  async mockJournalImport(response: { status?: number; json: object }) {
    await this.page.route("**/api/keuangan/auto-import", (route) => route.fulfill(response));
  }
}
