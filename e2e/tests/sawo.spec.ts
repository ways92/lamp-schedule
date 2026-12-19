import { test as base, expect } from "../fixtures";
import { SawoPage } from "../pages/SawoPage";
import { rupiah, testDate, TEST_PHOTO, PREFIX, uploadPhoto, createTransaction, cleanupTestData, assertTestWindowSafe } from "../support/test-data";

// Halaman publik Data Sawo. ID test case: TC-SW-xxx
// `request` memakai sesi login (untuk menyiapkan data); `sawoPage` dibuka di browser TANPA sesi.
const test = base.extend<{ sawoPage: SawoPage }>({
  sawoPage: async ({ browser }, use) => {
    const context = await browser.newContext({ storageState: { cookies: [], origins: [] }, viewport: { width: 375, height: 740 } });
    await use(new SawoPage(await context.newPage()));
    await context.close();
  },
});

const sawo = { tipe: "PEMASUKAN", jumlahEkspektasi: 500_000 } as const;

test.beforeAll(async ({ request }) => {
  await assertTestWindowSafe(request);
  await cleanupTestData(request);
});
test.afterEach(async ({ request }) => cleanupTestData(request));

test.describe("Data Sawo · positif", () => {
  test("TC-SW-001: [Positif] tanpa login, transaksi terbagi ke tab Belum dan Lunas", async ({ sawoPage, request }) => {
    await createTransaction(request, { ...sawo, keterangan: "unduh SAWO", jumlah: 0, tanggal: testDate(10) });
    await createTransaction(request, { ...sawo, keterangan: "sawo lunas", jumlah: 500_000, tanggal: testDate(11) });
    await sawoPage.goto();
    await expect(sawoPage.item("10 Januari 2001")).toContainText(rupiah("500.000"));
    await expect(sawoPage.item("11 Januari 2001")).toHaveCount(0);

    await sawoPage.paidTab.click();
    await expect(sawoPage.item("11 Januari 2001")).toContainText(rupiah("500.000"));
    await expect(sawoPage.item("10 Januari 2001")).toHaveCount(0);

    await sawoPage.page.waitForLoadState("networkidle"); // AutoLogout tidak boleh melempar ke /login
    await expect(sawoPage.page).toHaveURL(/\/sawo$/);
  });

  test("TC-SW-002: [Positif] membuka satu item menutup yang lain, foto tampil", async ({ sawoPage, request }) => {
    const foto = await uploadPhoto(request);
    await createTransaction(request, { ...sawo, keterangan: "sawo berfoto", jumlah: 0, tanggal: testDate(10), buktiUrl: foto });
    await createTransaction(request, { ...sawo, keterangan: "sawo tanpa foto", jumlah: 0, tanggal: testDate(11) });
    await sawoPage.goto();
    await sawoPage.item("10 Januari 2001").click();
    await expect(sawoPage.photo("Sawo", "10 Januari 2001")).toHaveAttribute("src", foto);

    await sawoPage.item("11 Januari 2001").click();
    await expect(sawoPage.openItems).toHaveCount(1);
    await expect(sawoPage.photo("Sawo", "10 Januari 2001")).toHaveCount(0);
    await expect(sawoPage.page.getByText("Belum ada foto.")).toBeVisible();

    await sawoPage.item("11 Januari 2001").click();
    await expect(sawoPage.openItems).toHaveCount(0);
  });

  test("TC-SW-003: [Positif] data terbaru tampil saat halaman dibuka lagi", async ({ sawoPage, request }) => {
    await sawoPage.goto();
    await expect(sawoPage.item("12 Januari 2001")).toHaveCount(0);
    await createTransaction(request, { ...sawo, keterangan: "sawo baru", jumlah: 0, tanggal: testDate(12) });
    await sawoPage.goto();
    await expect(sawoPage.item("12 Januari 2001")).toBeVisible();
  });
});

test.describe("Data Sawo · pelem", () => {
  test("TC-SW-007: [Positif] pelem ikut tampil dan tiap item berlabel nama buahnya", async ({ sawoPage, request }) => {
    await createTransaction(request, { ...sawo, keterangan: "unduh Pelem gadung", jumlah: 0, tanggal: testDate(17) });
    await createTransaction(request, { ...sawo, keterangan: "unduh sawo", jumlah: 0, tanggal: testDate(18) });
    await createTransaction(request, { ...sawo, keterangan: "pelem lan sawo", jumlah: 0, tanggal: testDate(19) });
    await sawoPage.goto();
    await expect(sawoPage.item("17 Januari 2001")).toContainText(/^Pelem17/);
    await expect(sawoPage.item("18 Januari 2001")).toContainText(/^Sawo18/);
    await expect(sawoPage.item("19 Januari 2001")).toContainText(/^Sawo & Pelem19/);
  });
});

test.describe("Data Sawo · urutan", () => {
  test("TC-SW-009: [Positif] transaksi terlama tampil paling atas", async ({ sawoPage, request }) => {
    await createTransaction(request, { ...sawo, keterangan: "sawo baru", jumlah: 0, tanggal: testDate(24) });
    await createTransaction(request, { ...sawo, keterangan: "sawo lama", jumlah: 0, tanggal: testDate(23) });
    await sawoPage.goto();
    const items = sawoPage.page.getByRole("main").getByRole("listitem");
    await expect(items.nth(0)).toContainText("23 Januari 2001");
    await expect(items.nth(1)).toContainText("24 Januari 2001");
  });
});

test.describe("Data Sawo · total", () => {
  test("TC-SW-008: [Positif] total belum dibayar menjumlah sisa tagihan dan hanya ada di tab Belum", async ({ sawoPage, request }) => {
    await sawoPage.goto();
    const awal = await sawoPage.unpaidTotalAmount(); // data asli ikut terhitung, jadi yang dicek selisihnya
    await createTransaction(request, { ...sawo, keterangan: "sawo belum", jumlah: 0, tanggal: testDate(20) });
    await createTransaction(request, { ...sawo, keterangan: "pelem dicicil", jumlah: 200_000, tanggal: testDate(21) });
    await createTransaction(request, { ...sawo, keterangan: "sawo lunas", jumlah: 500_000, tanggal: testDate(22) });
    await sawoPage.goto();
    expect((await sawoPage.unpaidTotalAmount()) - awal).toBe(800_000);

    await sawoPage.paidTab.click();
    await expect(sawoPage.unpaidTotal).toHaveCount(0);
  });
});

test.describe("Data Sawo · realtime", () => {
  test("TC-SW-012: [Positif] perubahan tampil tanpa muat ulang, item yang terbuka tidak berpindah", async ({ sawoPage, request }) => {
    const id = await createTransaction(request, { ...sawo, keterangan: "sawo terbuka", jumlah: 0, tanggal: testDate(10) });
    await sawoPage.goto();
    await sawoPage.item("10 Januari 2001").click();

    await createTransaction(request, { ...sawo, keterangan: "sawo baru", jumlah: 0, tanggal: testDate(5) }); // masuk di atasnya
    await expect(sawoPage.item("5 Januari 2001")).toBeVisible();
    await expect(sawoPage.openItems).toHaveCount(1);
    await expect(sawoPage.openItems).toContainText("10 Januari 2001");

    const lunas = await request.put(`/api/keuangan/transaksi?id=${id}`, {
      data: { tanggal: testDate(10), tipe: "PEMASUKAN", kategori: "PENJUALAN_BUAH", akun: "CASH", jumlah: 500_000, jumlahEkspektasi: 500_000, keterangan: `${PREFIX} sawo terbuka` },
    });
    expect(lunas.status()).toBe(200);
    await expect(sawoPage.item("10 Januari 2001")).toHaveCount(0);
    await sawoPage.paidTab.click();
    await expect(sawoPage.item("10 Januari 2001")).toBeVisible();
  });

  test("TC-SW-013: [Edge] sinyal putus: data terakhir tetap tampil, lalu pulih sendiri", async ({ sawoPage, request }) => {
    await createTransaction(request, { ...sawo, keterangan: "sawo", jumlah: 0, tanggal: testDate(11) });
    await sawoPage.goto();
    const gagal = sawoPage.page.waitForEvent("requestfailed", (r) => r.url().endsWith("/api/sawo"));
    await sawoPage.page.context().setOffline(true);
    await gagal;
    await expect(sawoPage.item("11 Januari 2001")).toBeVisible();

    await createTransaction(request, { ...sawo, keterangan: "sawo", jumlah: 0, tanggal: testDate(12) });
    await sawoPage.page.context().setOffline(false);
    await expect(sawoPage.item("12 Januari 2001")).toBeVisible();
  });
});

test.describe("Data Sawo · foto asli", () => {
  test("TC-SW-010: [Positif] foto yang diunggah lewat form tersimpan dan tampil di /sawo tanpa login", async ({ ledgerPage, sawoPage }) => {
    await ledgerPage.goto();
    const form = await ledgerPage.openNewTransactionForm();
    await form.chooseType("Uang masuk");
    await form.chooseAccount("Bank");
    await form.actualAmountInput.fill("0");
    await form.recordedAmountInput.fill("500000");
    await form.chooseCategory("Penjualan Buah");
    await form.descriptionInput.fill(`${PREFIX} sawo foto asli`);
    await form.fillDate(25);
    await form.photoInput.setInputFiles(TEST_PHOTO);
    await expect(form.photoPreview).toHaveAttribute("src", /^\/api\/foto\/[a-z0-9]+$/);
    await form.saveNewButton.click();
    await expect(form.root).toBeHidden();

    await sawoPage.goto();
    await sawoPage.item("25 Januari 2001").click();
    const foto = sawoPage.photo("Sawo", "25 Januari 2001");
    // naturalWidth > 0: gambarnya benar-benar termuat, bukan ikon rusak
    await expect.poll(() => foto.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1);
  });

  test("TC-SW-011: [Negatif] foto transaksi lain, foto belum dipakai, dan upload ditolak tanpa login", async ({ sawoPage, request }) => {
    const jpeg = { name: "foto.jpg", mimeType: "image/jpeg", buffer: Buffer.from([0xff, 0xd8, 0xff, 0xd9]) };
    const url = await uploadPhoto(request);
    const anonim = sawoPage.page.request;

    expect((await anonim.get(url)).status()).toBe(404); // belum dipakai transaksi mana pun
    await createTransaction(request, { keterangan: "pupuk sawo", tanggal: testDate(26), buktiUrl: url });
    expect((await anonim.get(url)).status()).toBe(404); // uang keluar, tidak tampil di /sawo
    const login = await request.get(url);
    expect(login.status()).toBe(200);
    expect(login.headers()["content-type"]).toBe("image/jpeg");

    const tanpaLogin = await anonim.post("/api/upload", { multipart: { file: jpeg }, maxRedirects: 0 });
    expect([302, 307, 401]).toContain(tanpaLogin.status());
    const bukanFoto = await request.post("/api/upload", { multipart: { file: { ...jpeg, buffer: Buffer.from("<script>") } } });
    expect(bukanFoto.status()).toBe(400);
    const urlLuar = await request.post("/api/keuangan/transaksi", {
      data: { tanggal: testDate(27), tipe: "PEMASUKAN", kategori: "PENJUALAN_BUAH", akun: "CASH", jumlah: 1, jumlahEkspektasi: 1, keterangan: `${PREFIX} sawo`, buktiUrl: "https://contoh.test/a.jpg" },
    });
    expect(urlLuar.status(), "foto dari situs luar ditolak").toBe(400);
  });
});

test.describe("Data Sawo · negatif", () => {
  test("TC-SW-004: [Negatif] uang keluar, transaksi lain, dan keterangan tidak ikut terkirim", async ({ sawoPage, request }) => {
    await createTransaction(request, { keterangan: "pupuk sawo", tanggal: testDate(13) });
    await createTransaction(request, { tipe: "PEMASUKAN", keterangan: "jual naga", tanggal: testDate(14) });
    await createTransaction(request, { ...sawo, keterangan: "sawo rahasia", jumlah: 0, tanggal: testDate(15) });
    await sawoPage.goto();
    await expect(sawoPage.item("15 Januari 2001")).toBeVisible();
    for (const alamat of ["/sawo", "/api/sawo"]) {
      const isi = await (await sawoPage.page.request.get(alamat)).text();
      expect(isi).toContain("15 Januari 2001");
      for (const bocor of ["13 Januari 2001", "14 Januari 2001", "rahasia"]) expect(isi, alamat).not.toContain(bocor);
    }
  });

  test("TC-SW-005: [Negatif] alamat di bawah /sawo tetap wajib login", async ({ sawoPage }) => {
    await sawoPage.page.goto("/sawo/lain");
    await expect(sawoPage.page).toHaveURL(/\/login/);
  });
});

test.describe("Data Sawo · edge", () => {
  test("TC-SW-006: [Edge] bayar sebagian tetap di tab Belum dengan sisanya, tanpa scroll ke samping di 375px", async ({ sawoPage, request }) => {
    await createTransaction(request, { ...sawo, keterangan: "sawo dicicil", jumlah: 200_000, tanggal: testDate(16) });
    await sawoPage.goto();
    await expect(sawoPage.item("16 Januari 2001")).toContainText(rupiah("300.000"));
    expect(await sawoPage.horizontalOverflow()).toBeLessThanOrEqual(0);
  });
});
