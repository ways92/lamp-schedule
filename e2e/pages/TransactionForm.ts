import { expect, type Locator, type Page } from "@playwright/test";

const MONTH_NAMES = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

/** Modal form "Catat transaksi" / "Edit transaksi" di Buku Transaksi. */
export class TransactionForm {
  readonly root: Locator;
  readonly editHeading: Locator;
  readonly actualAmountInput: Locator;
  readonly recordedAmountInput: Locator;
  readonly descriptionInput: Locator;
  readonly dateInput: Locator;
  readonly saveNewButton: Locator;
  readonly saveChangesButton: Locator;
  readonly cancelButton: Locator;
  readonly validationErrors: Locator;
  readonly photoInput: Locator;
  readonly photoPreview: Locator;
  readonly removePhotoButton: Locator;

  constructor(readonly page: Page) {
    this.root = page.locator(".ant-modal", { has: page.getByRole("heading", { name: /Catat transaksi|Edit transaksi/ }) });
    this.editHeading = this.root.getByRole("heading", { name: "Edit transaksi" });
    this.actualAmountInput = this.root.getByLabel("Jumlah aktual");
    this.recordedAmountInput = this.root.getByLabel("Jumlah di catatan");
    this.descriptionInput = this.root.getByLabel("Keterangan");
    this.dateInput = page.getByLabel("Tanggal", { exact: true });
    this.saveNewButton = this.root.getByRole("button", { name: "Simpan transaksi" });
    this.saveChangesButton = this.root.getByRole("button", { name: "Simpan perubahan" });
    this.cancelButton = this.root.getByRole("button", { name: "Batal" });
    this.photoInput = this.root.locator("input[type=file]");
    this.photoPreview = this.root.getByRole("img", { name: "Pratinjau bukti" });
    this.removePhotoButton = this.root.getByRole("button", { name: "Hapus foto" });
    this.validationErrors = this.root.getByRole("alert");
  }

  async chooseType(type: "Uang masuk" | "Uang keluar") {
    await this.root.getByRole("radio", { name: new RegExp(type) }).click();
  }

  async chooseAccount(account: "Kas" | "Bank") {
    await this.root.getByRole("radio", { name: new RegExp(account) }).click();
  }

  /** Nama kategori seperti yang tampil di form, mis. "Penjualan Buah". */
  async chooseCategory(category: string) {
    await this.root.getByRole("radio", { name: category }).click();
  }

  /** Ketik tanggal seperti pengguna ("10 Januari 2001"), lalu pastikan tanggal itu benar-benar terbaca. */
  async fillDate(day: number, month = 1, year = 2001) {
    await this.dateInput.click();
    await this.dateInput.fill(`${String(day).padStart(2, "0")} ${MONTH_NAMES[month - 1]} ${year}`);
    // panel kalender melompat ke tanggal yang diketik = teks berhasil dibaca
    const iso = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    await expect(this.page.locator(`.ant-picker-dropdown:visible td[title="${iso}"]`)).toBeVisible();
    await this.dateInput.press("Enter"); // FormTransaksi mencegah Enter di sini men-submit form
    await this.dateInput.blur();
  }

  /** Pesan validasi di dalam form. */
  errorMessage(text: string) {
    return this.root.getByText(text);
  }
}
