import { expect, type Download, type Locator, type Page } from "@playwright/test";
import { BasePage } from "./BasePage";
import { TransactionForm } from "./TransactionForm";
import { START_DATE, END_DATE } from "../support/test-data";

/** Halaman Buku Transaksi (/keuangan/transaksi). */
export class LedgerPage extends BasePage {
  // Header
  readonly heading: Locator;
  readonly importButton: Locator;
  readonly exportButton: Locator;
  readonly newTransactionButton: Locator;

  // Filter
  readonly dateFilterLabel: Locator;
  readonly activeFilterLabel: Locator;
  readonly resetButton: Locator;

  // Ringkasan saldo
  readonly summary: Locator;

  // Tabel
  readonly rows: Locator;
  readonly emptyMessage: Locator;
  readonly selectAllOnPageCheckbox: Locator;
  readonly anySelectionInfo: Locator;
  readonly selectAllMatchingFilterButton: Locator;
  readonly clearSelectionButton: Locator;
  readonly pageSizeInput: Locator;

  // Modal impor Excel
  readonly importFileInput: Locator;
  readonly importRowCheckboxes: Locator;
  readonly importDuplicateNotice: Locator;
  readonly importSelectedRow: Locator;

  // Modal form catat/edit
  readonly form: TransactionForm;

  constructor(page: Page) {
    super(page);
    this.heading = page.getByRole("heading", { name: "Buku Transaksi" });
    this.importButton = page.getByRole("button", { name: /Impor Excel/ });
    this.exportButton = page.getByRole("button", { name: /Ekspor Excel/ });
    this.newTransactionButton = page.getByRole("button", { name: /Catat transaksi/ });

    this.dateFilterLabel = page.getByText("Tanggal:");
    this.activeFilterLabel = page.getByText("Filter aktif");
    this.resetButton = page.getByRole("button", { name: "Reset" });

    this.summary = page.locator("section", { has: page.getByRole("heading", { name: "Ringkasan saldo" }) });

    // hanya tabel di halaman (modal pratinjau impor dirender di luar <main>)
    this.rows = page.locator("main tr.ant-table-row");
    this.emptyMessage = page.getByText("Belum ada transaksi untuk filter ini.");
    this.selectAllOnPageCheckbox = page.locator("main .ant-table-thead .ant-checkbox-input");
    this.anySelectionInfo = page.getByText(/transaksi dipilih/);
    this.selectAllMatchingFilterButton = page.getByRole("button", { name: "Pilih semua transaksi sesuai filter" });
    this.clearSelectionButton = page.getByRole("button", { name: "Batal pilih" });
    this.pageSizeInput = page.locator(".ant-pagination-options .ant-select input");

    this.importFileInput = page.locator(".ant-modal input[type=file]");
    this.importRowCheckboxes = page.locator(".ant-modal tr.ant-table-row .ant-checkbox-input");
    this.importSelectedRow = page.locator(".ant-modal tr.ant-table-row-selected");
    this.importDuplicateNotice = page.getByText("Sudah ada di Buku Transaksi");

    this.form = new TransactionForm(page);
  }

  /** Buka Buku Transaksi untuk bulan uji (Januari 2001). `query` untuk filter tambahan, mis. "&akun=KOSONG". */
  async goto(query = "") {
    await this.page.goto(`/keuangan/transaksi?startDate=${START_DATE}&endDate=${END_DATE}${query}`);
    await expect(this.heading).toBeVisible();
    await this.waitForTable();
  }

  /** Tunggu spinner tabel hilang. */
  async waitForTable() {
    await expect(this.page.locator(".ant-table .ant-spin-spinning")).toHaveCount(0);
  }

  /** Tunggu respons API daftar transaksi (spinner bisa belum muncul saat dicek, jadi tunggu API-nya). */
  private waitForData() {
    return this.page.waitForResponse((r) => r.url().includes("/api/keuangan/transaksi?") && r.request().method() === "GET");
  }

  // ---------- Tabel & baris ----------

  /** Baris tabel yang memuat teks tertentu (biasanya keterangan). */
  row(text: string): Locator {
    return this.rows.filter({ hasText: text });
  }

  rowCheckbox(text: string): Locator {
    return this.row(text).locator(".ant-checkbox-input");
  }

  async editRow(text: string) {
    await this.row(text).getByRole("button", { name: "edit" }).click();
  }

  /** Klik ikon hapus di baris, lalu jawab konfirmasi "Ya" atau "Tidak". */
  async deleteRow(text: string, answer: "Ya" | "Tidak" = "Ya") {
    await this.row(text).getByRole("button", { name: "delete" }).click();
    await this.page.getByRole("button", { name: answer, exact: true }).click();
  }

  async openNewTransactionForm(): Promise<TransactionForm> {
    await this.newTransactionButton.click();
    await expect(this.form.root).toBeVisible();
    return this.form;
  }

  // ---------- Filter ----------

  async filterByType(type: "Semua" | "Masuk" | "Keluar") {
    await this.page.locator(".ant-segmented-item", { hasText: type }).click();
    await this.waitForTable();
  }

  async filterByAccount(option: "Kas (tunai)" | "Bank (debit)" | "Akun belum diisi") {
    await this.selectDropdown("Semua akun", option);
  }

  /** Nama kategori seperti di dropdown, mis. "Upah Pekerja". */
  async filterByCategory(option: string) {
    await this.selectDropdown("Semua kategori", option);
  }

  /** Tombol "x" pada chip filter aktif, mis. filterChipRemoveButton("Tipe Uang keluar"). */
  filterChipRemoveButton(label: string): Locator {
    return this.page.getByRole("button", { name: `Hapus filter ${label}` });
  }

  async removeFilter(label: string) {
    await this.filterChipRemoveButton(label).click();
    await this.waitForTable();
  }

  /** Isi rentang tanggal (format YYYY-MM-DD). */
  async filterByDateRange(start: string, end: string) {
    const [startInput, endInput] = await this.page.locator(".ant-picker-range input").all();
    await startInput.click();
    await startInput.fill(start);
    await endInput.fill(end);
    await endInput.press("Enter");
    await this.waitForTable();
  }

  private async selectDropdown(placeholder: string, option: string) {
    await this.page.locator(".ant-select", { hasText: placeholder }).click();
    await this.page.locator(".ant-select-item-option", { hasText: option }).click();
    await this.waitForTable();
  }

  // ---------- Ringkasan saldo ----------

  /** Baris tabel ringkasan, mis. "Total catatan", "Total aktual", "Selisih". */
  summaryRow(label: string): Locator {
    return this.summary.locator("tr", { hasText: label });
  }

  /** Kartu saldo per akun: "Tunai (Cash)", "Debit (Bank)", "Belum ada akun", "Gabungan". */
  accountCard(name: string): Locator {
    return this.summary.locator("div.rounded-2xl", { hasText: name }).last();
  }

  // ---------- Pilih & hapus massal ----------

  selectionInfo(count: number): Locator {
    return this.page.getByText(`${count} transaksi dipilih`);
  }

  async bulkDelete(count: number) {
    await this.page.getByRole("button", { name: new RegExp(`Hapus ${count} transaksi`) }).click();
    await this.page.getByRole("button", { name: "Ya, hapus" }).click();
  }

  // ---------- Paginasi ----------

  async changePageSize(size: number) {
    await this.page.locator(".ant-pagination-options .ant-select").click();
    const data = this.waitForData();
    await this.page.locator(".ant-select-item-option", { hasText: new RegExp(`^${size} /`) }).click();
    await data;
    await this.waitForTable();
  }

  async goToPage(pageNumber: number) {
    const data = this.waitForData();
    await this.page.locator(`.ant-pagination-item-${pageNumber}`).click();
    await data;
    await this.waitForTable();
  }

  // ---------- Ekspor & impor Excel ----------

  /** Klik Ekspor Excel dan kembalikan file yang diunduh. */
  async exportExcel(): Promise<Download> {
    const download = this.page.waitForEvent("download");
    await this.exportButton.click();
    return download;
  }

  /** Buka modal impor dan pilih file. */
  async uploadImportFile(filePath: string) {
    await this.importButton.click();
    await this.importFileInput.setInputFiles(filePath);
  }

  importSaveButton(count: number): Locator {
    return this.page.getByRole("button", { name: `Simpan ${count} transaksi` });
  }
}
