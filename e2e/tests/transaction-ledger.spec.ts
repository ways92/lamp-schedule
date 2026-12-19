import { readFile, writeFile } from "node:fs/promises";
import { test, expect } from "../fixtures";
import { bacaXlsxTransaksi, tulisXlsxTransaksi } from "../../src/lib/keuangan/impor/xlsxTransaksi";
import {
  PREFIX, START_DATE, END_DATE, rupiah, testDate,
  createTransaction, uploadPhoto, cleanupTestData, assertTestWindowSafe, guardBulkDelete,
} from "../support/test-data";

// Halaman Buku Transaksi. ID test case: TC-BT-xxx

test.beforeAll(async ({ request }) => {
  await assertTestWindowSafe(request);
  await cleanupTestData(request);
});
test.beforeEach(async ({ page }) => guardBulkDelete(page));
test.afterEach(async ({ request }) => cleanupTestData(request));

test.describe("Buku Transaksi · positif", () => {
  test("TC-BT-001: [Positif] halaman tampil dengan header, ringkasan, dan filter tanggal dari URL", async ({ ledgerPage }) => {
    await ledgerPage.goto();
    await expect(ledgerPage.importButton).toBeVisible();
    await expect(ledgerPage.exportButton).toBeVisible();
    await expect(ledgerPage.newTransactionButton).toBeVisible();
    await expect(ledgerPage.summary).toContainText("Sisa saldo yang dipegang");
    await expect(ledgerPage.dateFilterLabel).toBeVisible();
  });

  test("TC-BT-002: [Positif] mencatat uang masuk lewat Kas → tampil IN CASH dan masuk ke saldo Tunai", async ({ ledgerPage }) => {
    await ledgerPage.goto();
    const form = await ledgerPage.openNewTransactionForm();
    await form.chooseType("Uang masuk");
    await form.chooseAccount("Kas");
    await form.actualAmountInput.fill("1500000");
    await form.recordedAmountInput.fill("1500000");
    await form.chooseCategory("Penjualan Buah");
    await form.descriptionInput.fill(`${PREFIX} jual buah form`);
    await form.fillDate(10);
    await expect(form.dateInput).toHaveValue(/2001/);
    await form.saveNewButton.click();

    await expect(ledgerPage.toast("Transaksi berhasil disimpan")).toBeVisible();
    await expect(ledgerPage.row("jual buah form")).toContainText("IN CASH");
    await expect(ledgerPage.row("jual buah form")).toContainText(rupiah("1.500.000"));
    await expect(ledgerPage.accountCard("Tunai (Cash)")).toContainText(rupiah("1.500.000"));
  });

  test("TC-BT-003: [Positif] mengedit transaksi: ganti akun ke Bank dan nominal", async ({ ledgerPage, request }) => {
    await createTransaction(request, { keterangan: "edit saya", akun: "CASH", jumlah: 100_000 });
    await ledgerPage.goto();
    await ledgerPage.editRow("edit saya");
    const form = ledgerPage.form;
    await expect(form.editHeading).toBeVisible();
    await form.chooseAccount("Bank");
    await form.actualAmountInput.fill("250000");
    await form.saveChangesButton.click();

    await expect(ledgerPage.row("edit saya")).toContainText("OUT DEBIT");
    await expect(ledgerPage.row("edit saya")).toContainText(rupiah("250.000"));
  });

  test("TC-BT-004: [Positif] menghapus satu transaksi lewat kolom Aksi", async ({ ledgerPage, request }) => {
    await createTransaction(request, { keterangan: "hapus satu" });
    await ledgerPage.goto();
    await ledgerPage.deleteRow("hapus satu", "Ya");
    await expect(ledgerPage.row("hapus satu")).toHaveCount(0);
  });

  test("TC-BT-005: [Positif] filter tipe, kategori, akun + chip indikator + Reset", async ({ page, ledgerPage, request }) => {
    await createTransaction(request, { keterangan: "masuk kas", tipe: "PEMASUKAN", akun: "CASH" });
    await createTransaction(request, { keterangan: "pupuk bank", kategori: "PUPUK", akun: "DEBIT" });
    await createTransaction(request, { keterangan: "upah kas", kategori: "UPAH", akun: "CASH" });
    await ledgerPage.goto();
    await expect(ledgerPage.rows).toHaveCount(3);

    await ledgerPage.filterByType("Keluar");
    await expect(ledgerPage.rows).toHaveCount(2);
    await expect(ledgerPage.filterChipRemoveButton("Tipe Uang keluar")).toBeVisible();

    await ledgerPage.filterByAccount("Bank (debit)");
    await expect(ledgerPage.rows).toHaveCount(1);
    await expect(ledgerPage.row("pupuk bank")).toBeVisible();

    await ledgerPage.removeFilter("Akun Bank (debit)");
    await expect(ledgerPage.rows).toHaveCount(2);

    await ledgerPage.filterByCategory("Upah Pekerja");
    await expect(ledgerPage.rows).toHaveCount(1);
    await expect(ledgerPage.row("upah kas")).toBeVisible();

    await ledgerPage.resetButton.click();
    await expect(page).toHaveURL(/\/keuangan\/transaksi$/);
    await expect(ledgerPage.activeFilterLabel).toHaveCount(0);
  });

  test("TC-BT-006: [Positif] filter rentang tanggal lewat RangePicker", async ({ ledgerPage, request }) => {
    await createTransaction(request, { keterangan: "tgl 5", tanggal: testDate(5) });
    await createTransaction(request, { keterangan: "tgl 20", tanggal: testDate(20) });
    await ledgerPage.goto();
    await ledgerPage.filterByDateRange("2001-01-01", "2001-01-10");
    await expect(ledgerPage.row("tgl 5")).toBeVisible();
    await expect(ledgerPage.row("tgl 20")).toHaveCount(0);
  });

  test("TC-BT-007: [Positif] ringkasan saldo: catatan, aktual, selisih, dan per akun", async ({ ledgerPage, request }) => {
    await createTransaction(request, { keterangan: "masuk", tipe: "PEMASUKAN", akun: "CASH", jumlah: 1_000_000, jumlahEkspektasi: 1_200_000 });
    await createTransaction(request, { keterangan: "keluar", akun: "DEBIT", jumlah: 300_000, jumlahEkspektasi: 300_000 });
    await ledgerPage.goto();
    await expect(ledgerPage.summary).toContainText("2 transaksi sesuai filter");
    await expect(ledgerPage.summaryRow("Total catatan")).toContainText(rupiah("900.000"));
    await expect(ledgerPage.summaryRow("Total aktual")).toContainText(rupiah("700.000"));
    await expect(ledgerPage.summaryRow("Selisih")).toContainText(rupiah("200.000"));
    await expect(ledgerPage.accountCard("Tunai (Cash)")).toContainText(rupiah("1.000.000"));
    await expect(ledgerPage.accountCard("Debit (Bank)")).toContainText(rupiah("300.000"));
    await expect(ledgerPage.accountCard("Gabungan")).toContainText(rupiah("700.000"));
    await expect(ledgerPage.accountCard("Belum ada akun")).toHaveCount(0);
  });

  test("TC-BT-008: [Positif] bulk delete semua baris di halaman ini", async ({ ledgerPage, request }) => {
    for (const name of ["b1", "b2", "b3"]) await createTransaction(request, { keterangan: `bulk ${name}` });
    await ledgerPage.goto();
    await ledgerPage.selectAllOnPageCheckbox.check();
    await expect(ledgerPage.selectionInfo(3)).toBeVisible();
    await ledgerPage.bulkDelete(3);
    await expect(ledgerPage.toast("3 transaksi dihapus")).toBeVisible();
    await expect(ledgerPage.emptyMessage).toBeVisible();
  });

  test("TC-BT-009: [Positif] bulk delete semua sesuai filter, lintas halaman", async ({ page, ledgerPage, request }) => {
    for (let i = 1; i <= 7; i++) await createTransaction(request, { keterangan: `lintas ${i}`, tanggal: testDate(i) });
    await ledgerPage.goto();
    await ledgerPage.changePageSize(5);
    await ledgerPage.selectAllOnPageCheckbox.check();
    await ledgerPage.selectAllMatchingFilterButton.click();
    await expect(page.getByText("Semua 7 transaksi sesuai filter dipilih")).toBeVisible();
    await ledgerPage.bulkDelete(7);
    await expect(ledgerPage.toast("7 transaksi dihapus")).toBeVisible();
    await expect(ledgerPage.emptyMessage).toBeVisible();
  });

  test("TC-BT-010: [Positif] ekspor Excel sesuai filter dan isinya bisa dibaca ulang", async ({ ledgerPage, request }) => {
    await createTransaction(request, { keterangan: "ekspor kas", tipe: "PEMASUKAN", akun: "CASH", jumlah: 500_000 });
    await createTransaction(request, { keterangan: "ekspor bank", akun: "DEBIT", jumlah: 200_000 });
    await ledgerPage.goto();
    const file = await ledgerPage.exportExcel();
    expect(file.suggestedFilename()).toMatch(/^buku-transaksi-\d{4}-\d{2}-\d{2}\.xlsx$/);

    const buf = await readFile(await file.path());
    const rows = await bacaXlsxTransaksi(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer);
    expect(rows).toHaveLength(2);
    expect(rows.map((r) => `${r.tipe}/${r.akun}/${r.jumlah}`).sort()).toEqual(["PEMASUKAN/CASH/500000", "PENGELUARAN/DEBIT/200000"]);
  });

  test("TC-BT-011: [Positif] impor Excel: baris tersimpan, akun kosong tampil sebagai 'Belum ada akun'", async ({ ledgerPage }, testInfo) => {
    const filePath = testInfo.outputPath("impor.xlsx");
    await writeFile(filePath, Buffer.from(await tulisXlsxTransaksi([
      { tanggal: new Date(testDate(12)), tipe: "PEMASUKAN", kategori: "PENJUALAN_BUAH", akun: "CASH", jumlahEkspektasi: 400_000, jumlah: 400_000, keterangan: `${PREFIX} impor kas` },
      { tanggal: new Date(testDate(13)), tipe: "PENGELUARAN", kategori: "PUPUK", akun: null, jumlahEkspektasi: 150_000, jumlah: 150_000, keterangan: `${PREFIX} impor tanpa akun` },
    ])));

    await ledgerPage.goto();
    await ledgerPage.uploadImportFile(filePath);
    await ledgerPage.importSaveButton(2).click();
    await expect(ledgerPage.toast("2 transaksi diimpor")).toBeVisible();

    await expect(ledgerPage.row("impor kas")).toContainText("IN CASH");
    await expect(ledgerPage.row("impor tanpa akun")).toContainText("OUT · ?");
    await expect(ledgerPage.accountCard("Belum ada akun")).toContainText(rupiah("150.000"));
  });
});

test.describe("Buku Transaksi · hapus foto", () => {
  test("TC-BT-032: [Positif] foto bisa dikosongkan; batal tidak menghapus, simpan menghapus", async ({ ledgerPage, request }) => {
    const buktiUrl = await uploadPhoto(request);
    const id = await createTransaction(request, { keterangan: "punya foto", buktiUrl });
    const fotoTersimpan = async () => {
      const res = await request.get(`/api/keuangan/transaksi?startDate=${START_DATE}&endDate=${END_DATE}`);
      return (await res.json()).data.find((t: { id: string }) => t.id === id).buktiUrl;
    };
    await ledgerPage.goto();

    const form = ledgerPage.form;
    await ledgerPage.editRow("punya foto");
    await form.removePhotoButton.click();
    await expect(form.photoPreview).toHaveCount(0);
    await expect(form.removePhotoButton).toHaveCount(0);
    await form.cancelButton.click();
    await expect(form.root).toBeHidden();
    expect(await fotoTersimpan()).toBe(buktiUrl);

    await ledgerPage.editRow("punya foto");
    await form.removePhotoButton.click();
    await form.saveChangesButton.click();
    await expect(form.root).toBeHidden();
    expect(await fotoTersimpan()).toBeNull();
  });
});

test.describe("Buku Transaksi · foto besar", () => {
  test("TC-BT-033: [Edge] foto sangat besar tidak ditolak, diperkecil jadi maksimal 150 KB", async ({ page, ledgerPage, request }) => {
    await ledgerPage.goto();
    // bintik acak = gambar yang paling sulit dikompres
    const base64 = await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = 3000;
      canvas.height = 4000;
      const ctx = canvas.getContext("2d")!;
      const piksel = ctx.createImageData(canvas.width, canvas.height);
      for (let i = 0; i < piksel.data.length; i++) piksel.data[i] = i % 4 === 3 ? 255 : Math.random() * 256;
      ctx.putImageData(piksel, 0, 0);
      return canvas.toDataURL("image/jpeg", 0.95).split(",")[1];
    });
    const buffer = Buffer.from(base64, "base64");
    expect(buffer.length).toBeGreaterThan(5 * 1024 * 1024);

    const form = await ledgerPage.openNewTransactionForm();
    await form.photoInput.setInputFiles({ name: "besar.jpg", mimeType: "image/jpeg", buffer });
    await expect(form.photoPreview).toBeVisible();
    const hasil = await (await request.get((await form.photoPreview.getAttribute("src"))!)).body();
    expect(hasil.length).toBeLessThanOrEqual(150 * 1024);
    expect(hasil.length).toBeGreaterThan(50 * 1024); // tidak dikecilkan berlebihan
    console.log(`[foto] ${(buffer.length / 1e6).toFixed(1)} MB -> ${Math.round(hasil.length / 1024)} KB`);
  });
});

test.describe("Buku Transaksi · impor sheet lama", () => {
  test("TC-BT-031: [Positif] impor Excel: pengeluaran yang ditulis minus bisa disimpan dan baris tercentang terbaca", async ({ ledgerPage }, testInfo) => {
    const filePath = testInfo.outputPath("sheet-lama.xlsx");
    await writeFile(filePath, Buffer.from(await tulisXlsxTransaksi([
      { tanggal: new Date(testDate(15)), tipe: "PENGELUARAN", kategori: "UPAH", akun: null, jumlahEkspektasi: -85_000, jumlah: -85_000, keterangan: `${PREFIX} upah minus` },
    ])));
    await ledgerPage.goto();
    await ledgerPage.uploadImportFile(filePath);
    await expect(ledgerPage.importSelectedRow.locator("td").first()).toHaveCSS("background-color", "rgb(245, 245, 244)");
    await ledgerPage.importSaveButton(1).click();
    await expect(ledgerPage.toast("1 transaksi diimpor")).toBeVisible();
    await expect(ledgerPage.row("upah minus")).toContainText(/−Rp\s?85\.000/);
  });
});

test.describe("Buku Transaksi · negatif", () => {
  test("TC-BT-012: [Negatif] simpan form kosong menampilkan pesan validasi dan tidak mengirim data", async ({ page, ledgerPage }) => {
    await ledgerPage.goto();
    let sent = false;
    page.on("request", (r) => { if (r.method() === "POST" && r.url().endsWith("/api/keuangan/transaksi")) sent = true; });
    const form = await ledgerPage.openNewTransactionForm();
    await form.saveNewButton.click();
    await expect(form.errorMessage("Pilih akun: Kas (tunai) atau Bank (debit)")).toBeVisible();
    expect(await form.validationErrors.count()).toBeGreaterThanOrEqual(2);
    await expect(form.root).toBeVisible();
    expect(sent).toBe(false);
  });

  test("TC-BT-013: [Negatif] jumlah di catatan 0 ditolak", async ({ ledgerPage }) => {
    await ledgerPage.goto();
    const form = await ledgerPage.openNewTransactionForm();
    await form.chooseAccount("Bank");
    await form.actualAmountInput.fill("1000");
    await form.recordedAmountInput.fill("0");
    await form.saveNewButton.click();
    await expect(form.errorMessage("Jumlah minimal harus Rp 1")).toBeVisible();
  });

  test("TC-BT-014: [Negatif] batal di form tidak menyimpan apa pun", async ({ ledgerPage, request }) => {
    await ledgerPage.goto();
    const form = await ledgerPage.openNewTransactionForm();
    await form.chooseAccount("Kas");
    await form.actualAmountInput.fill("5000");
    await form.cancelButton.click();
    await expect(form.root).toBeHidden();
    const res = await request.get(`/api/keuangan/transaksi?startDate=${START_DATE}&endDate=${END_DATE}`);
    expect((await res.json()).total).toBe(0);
  });

  test("TC-BT-015: [Negatif] batal di konfirmasi hapus: baris tetap ada", async ({ ledgerPage, request }) => {
    await createTransaction(request, { keterangan: "jangan dihapus" });
    await ledgerPage.goto();
    await ledgerPage.deleteRow("jangan dihapus", "Tidak");
    await expect(ledgerPage.row("jangan dihapus")).toBeVisible();
  });

  test("TC-BT-016: [Negatif] impor file bukan .xlsx ditolak", async ({ ledgerPage }, testInfo) => {
    const filePath = testInfo.outputPath("salah.csv");
    await writeFile(filePath, "Tanggal,Deskripsi\n2001-01-01,x\n");
    await ledgerPage.goto();
    await ledgerPage.uploadImportFile(filePath);
    await expect(ledgerPage.toast("Hanya file .xlsx yang didukung")).toBeVisible();
  });

  test("TC-BT-017: [Negatif] impor ulang data yang sudah ada: baris tidak bisa dicentang", async ({ ledgerPage, request }, testInfo) => {
    await createTransaction(request, { keterangan: "sudah ada", akun: "CASH", jumlah: 80_000, jumlahEkspektasi: 80_000, tanggal: testDate(14) });
    const filePath = testInfo.outputPath("ulang.xlsx");
    await writeFile(filePath, Buffer.from(await tulisXlsxTransaksi([
      { tanggal: new Date(testDate(14)), tipe: "PENGELUARAN", kategori: "PUPUK", akun: "CASH", jumlahEkspektasi: 80_000, jumlah: 80_000, keterangan: `${PREFIX} sudah ada` },
    ])));
    await ledgerPage.goto();
    await ledgerPage.uploadImportFile(filePath);
    await expect(ledgerPage.importDuplicateNotice).toBeVisible();
    await expect(ledgerPage.importRowCheckboxes).toBeDisabled();
    await expect(ledgerPage.importSaveButton(0)).toBeDisabled();
  });

  test("TC-BT-018: [Negatif] API menolak data tidak valid", async ({ request }) => {
    const missingAccount = await request.post("/api/keuangan/transaksi", {
      data: { tanggal: testDate(1), tipe: "PEMASUKAN", kategori: "HIBAH", jumlah: 1, jumlahEkspektasi: 1, keterangan: `${PREFIX} x` },
    });
    expect(missingAccount.status()).toBe(400);
    expect((await missingAccount.json()).error).toContain("Pilih akun");

    const zeroExpected = await request.post("/api/keuangan/transaksi", {
      data: { tanggal: testDate(1), tipe: "PEMASUKAN", kategori: "HIBAH", akun: "CASH", jumlah: 1, jumlahEkspektasi: 0, keterangan: `${PREFIX} x` },
    });
    expect(zeroExpected.status()).toBe(400);

    const putWithoutId = await request.put("/api/keuangan/transaksi", { data: {} });
    expect(putWithoutId.status()).toBe(400);

    const emptyDelete = await request.delete("/api/keuangan/transaksi", { data: { ids: [] } });
    expect(emptyDelete.status()).toBe(400);
    expect((await emptyDelete.json()).error).toBe("Tidak ada transaksi dipilih");

    const brokenImport = await request.post("/api/keuangan/impor", { data: { baris: [{ tanggal: "bukan-tanggal" }] } });
    expect(brokenImport.status()).toBe(400);
  });

  test("TC-BT-019: [Negatif] sesi habis saat halaman terbuka: hapus ditolak, baris tetap ada", async ({ page, ledgerPage, request }) => {
    await createTransaction(request, { keterangan: "sesi habis" });
    await ledgerPage.goto();
    // Simulasi sesi kedaluwarsa: hapus cookie hanya di browser test ini.
    // Fixture `request` punya konteks sendiri, jadi cleanup afterEach tetap jalan.
    await page.context().clearCookies();
    // Middleware membalas server action tanpa sesi dengan 307 ke /login, jadi actionnya tidak jalan.
    const action = page.waitForResponse((r) => r.request().method() === "POST" && r.url().includes("/keuangan/transaksi"));
    await ledgerPage.deleteRow("sesi habis", "Ya");
    expect((await action).status(), "server action ditolak sebelum dijalankan").toBe(307);
    await expect(ledgerPage.row("sesi habis")).toBeVisible();
    const res = await request.get(`/api/keuangan/transaksi?startDate=${START_DATE}&endDate=${END_DATE}`);
    expect((await res.json()).total, "transaksi tidak terhapus di database").toBe(1);
  });

  test("TC-BT-020: [Negatif] server action menolak karena sesi habis (mock): toast 'silakan login ulang', baris tetap ada", async ({ page, ledgerPage, request }) => {
    await createTransaction(request, { keterangan: "tolak sesi" });
    await ledgerPage.goto();
    // Di app asli middleware sudah memblokir duluan (lihat TC-BT-019), jadi pesan wajibLogin() tidak
    // bisa dipancing dari browser. Yang di-mock HANYA respons server action ini; data, halaman, dan DB tetap asli.
    // Format respons = RSC/Flight milik Next 15: baris 0 metadata action, baris 1 "E" = error yang dilempar action.
    await page.route("**/keuangan/transaksi?**", (route) => {
      const req = route.request();
      if (req.method() !== "POST" || !req.headers()["next-action"]) return route.continue();
      const error = { digest: "", name: "Error", message: "Unauthorized: silakan login ulang", stack: [], env: "Server" };
      return route.fulfill({
        status: 200,
        contentType: "text/x-component",
        body: `0:{"a":"$@1","f":"","b":"development"}\n1:E${JSON.stringify(error)}\n`,
      });
    });
    await ledgerPage.deleteRow("tolak sesi", "Ya");
    await expect(ledgerPage.toast("Gagal menghapus transaksi: Unauthorized: silakan login ulang")).toBeVisible();
    await expect(ledgerPage.row("tolak sesi")).toBeVisible();
    const res = await request.get(`/api/keuangan/transaksi?startDate=${START_DATE}&endDate=${END_DATE}`);
    expect((await res.json()).total, "transaksi tidak terhapus di database").toBe(1);
  });
});

test.describe("Buku Transaksi · edge", () => {
  test("TC-BT-021: [Edge] filter tanpa hasil: pesan kosong dan Ekspor nonaktif", async ({ ledgerPage }) => {
    await ledgerPage.goto();
    await expect(ledgerPage.emptyMessage).toBeVisible();
    await expect(ledgerPage.exportButton).toBeDisabled();
    await expect(ledgerPage.summary).toContainText("0 transaksi sesuai filter");
  });

  test("TC-BT-022: [Edge] keterangan dibatasi 200 karakter", async ({ ledgerPage }) => {
    await ledgerPage.goto();
    const form = await ledgerPage.openNewTransactionForm();
    await form.descriptionInput.fill("a".repeat(250));
    await expect(form.descriptionInput).toHaveValue("a".repeat(200));
  });

  test("TC-BT-023: [Edge] nominal sangat besar tetap terformat rupiah", async ({ ledgerPage, request }) => {
    await createTransaction(request, { keterangan: "nominal besar", tipe: "PEMASUKAN", jumlah: 1_000_000_000_000 });
    await ledgerPage.goto();
    await expect(ledgerPage.row("nominal besar")).toContainText(rupiah("1.000.000.000.000"));
  });

  test("TC-BT-024: [Edge] centang bertahan saat pindah halaman", async ({ ledgerPage, request }) => {
    for (let i = 1; i <= 7; i++) await createTransaction(request, { keterangan: `hal ${i}`, tanggal: testDate(i) });
    await ledgerPage.goto();
    await ledgerPage.changePageSize(5);
    await ledgerPage.rows.first().locator(".ant-checkbox-input").check();
    await expect(ledgerPage.selectionInfo(1)).toBeVisible();
    await ledgerPage.goToPage(2);
    await expect(ledgerPage.selectionInfo(1), "centang halaman 1 masih tersimpan setelah pindah halaman").toBeVisible();
    await ledgerPage.rowCheckbox("hal 2").check();
    await expect(ledgerPage.selectionInfo(2)).toBeVisible();
    await ledgerPage.goToPage(1);
    await expect(ledgerPage.rowCheckbox("hal 7")).toBeChecked();
    await ledgerPage.clearSelectionButton.click();
    await expect(ledgerPage.anySelectionInfo).toHaveCount(0);
  });

  test("TC-BT-025: [Edge] ganti filter mengosongkan centangan (cegah hapus data tak terlihat)", async ({ ledgerPage, request }) => {
    await createTransaction(request, { keterangan: "centang lalu filter" });
    await ledgerPage.goto();
    await ledgerPage.rowCheckbox("centang lalu filter").check();
    await expect(ledgerPage.selectionInfo(1)).toBeVisible();
    await ledgerPage.filterByType("Masuk");
    await expect(ledgerPage.anySelectionInfo).toHaveCount(0);
  });

  test("TC-BT-026: [Edge] ukuran halaman 10 → 20 → 10 tanpa warning di console", async ({ page, ledgerPage, request }) => {
    for (let i = 1; i <= 12; i++) await createTransaction(request, { keterangan: `ukuran ${i}`, tanggal: testDate(i) });
    const warnings: string[] = [];
    page.on("console", (m) => { if (["error", "warning"].includes(m.type()) && /antd|pagination|dataSource/i.test(m.text())) warnings.push(m.text()); });
    await ledgerPage.goto();
    await ledgerPage.changePageSize(20);
    await expect(ledgerPage.rows).toHaveCount(12);
    await ledgerPage.changePageSize(10);
    await expect(ledgerPage.rows).toHaveCount(10);
    expect(warnings).toEqual([]);
  });

  test("TC-BT-027: [Edge] dropdown ukuran halaman tidak bisa diketik", async ({ ledgerPage, request }) => {
    await createTransaction(request, { keterangan: "dropdown" });
    await ledgerPage.goto();
    await expect(ledgerPage.pageSizeInput).toHaveAttribute("readonly", "");
  });

  test("TC-BT-028: [Edge] transaksi tanpa akun wajib diisi akunnya saat diedit", async ({ page, ledgerPage, request }) => {
    const res = await request.post("/api/keuangan/impor", {
      data: { baris: [{ tanggal: "2001-01-15", tipe: "PENGELUARAN", kategori: "ALAT", akun: null, jumlahEkspektasi: 70_000, jumlah: 70_000, keterangan: `${PREFIX} tanpa akun` }] },
    });
    expect(res.status()).toBe(201);
    await ledgerPage.goto("&akun=KOSONG");
    await expect(page.getByText("Akun belum diisi", { exact: true })).toBeVisible();
    await expect(ledgerPage.row("tanpa akun")).toContainText("OUT · ?");
    await ledgerPage.editRow("tanpa akun");
    await ledgerPage.form.saveChangesButton.click();
    await expect(ledgerPage.form.errorMessage("Pilih akun: Kas (tunai) atau Bank (debit)")).toBeVisible();
  });

  test("TC-BT-029: [Edge] parameter akun tidak dikenal diabaikan oleh API", async ({ request }) => {
    await createTransaction(request, { keterangan: "akun aneh" });
    const query = `startDate=${START_DATE}&endDate=${END_DATE}`;
    const normal = await (await request.get(`/api/keuangan/transaksi?${query}`)).json();
    const unknown = await (await request.get(`/api/keuangan/transaksi?${query}&akun=XYZ`)).json();
    expect(unknown.total).toBe(normal.total);
  });

  test("TC-BT-030: [Edge] tampilan ponsel 375px tidak melebar ke samping", async ({ page, ledgerPage, request }) => {
    await createTransaction(request, { keterangan: "ponsel" });
    await page.setViewportSize({ width: 375, height: 800 });
    await ledgerPage.goto();
    expect(await ledgerPage.horizontalOverflow()).toBeLessThanOrEqual(1);
  });
});
