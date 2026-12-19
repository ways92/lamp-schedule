# E2E Playwright: Keuangan Kebun & Buku Transaksi

## Menjalankan
1. Tambahkan akun uji di `.env.local` (jangan di-commit):
   ```
   E2E_EMAIL=email-akun-yang-bisa-login
   E2E_PASSWORD=passwordnya
   # opsional, default http://localhost:3000
   # E2E_BASE_URL=http://localhost:3000
   ```
2. Jalankan (dev server yang sudah jalan dipakai ulang; kalau belum, dijalankan otomatis):

| Perintah | Kegunaan |
|---|---|
| `npm run test:e2e` | Semua test, tanpa jendela browser |
| `npm run test:e2e:headed` | Semua test, browser terlihat |
| `npm run test:e2e:ui` | Mode visual Playwright (pilih & jalankan test satu per satu) |
| `npm run test:e2e -- -g "TC-BT-005"` | Satu test lewat ID-nya |
| `npm run test:e2e -- tests/finance-dashboard.spec.ts` | Satu file |
| `npx playwright show-report` | Buka laporan HTML hasil terakhir |
| `npm run test:visual` | Hanya visual regression (bandingkan tampilan dengan acuan) |
| `npm run test:visual:update` | Perbarui screenshot acuan setelah perubahan tampilan yang disengaja |

## Struktur folder (Page Object Model)

```
e2e/
├── fixtures.ts                 ← `test` + `expect` yang dipakai semua spec (berisi page object siap pakai)
├── pages/                      ← PAGE OBJECT: "di mana" elemen berada & "bagaimana" berinteraksi
│   ├── BasePage.ts             ←   hal umum semua halaman (toast, cek layar melebar)
│   ├── LoginPage.ts            ←   halaman /login
│   ├── SawoPage.ts             ←   halaman publik /sawo
│   ├── HomeDashboardPage.ts    ←   halaman depan /dashboard
│   ├── LedgerPage.ts           ←   halaman Buku Transaksi
│   ├── TransactionForm.ts      ←   modal form Catat/Edit transaksi (bagian dari LedgerPage)
│   └── FinanceDashboardPage.ts ←   halaman Keuangan Kebun
├── support/
│   ├── test-data.ts            ← data uji lewat API + pengaman data asli
│   ├── screenshot.css          ← sembunyikan indikator dev Next saat visual regression
│   └── bug-report-reporter.ts  ← laporan bug Excel kalau ada test gagal
├── setup/
│   ├── auth.setup.ts           ← login sekali sebelum semua test
│   └── cleanup.teardown.ts     ← hapus sisa data uji setelah semua test
└── tests/                      ← SPEC: "apa" yang diuji (skenario + pengecekan)
    ├── transaction-ledger.spec.ts   TC-BT-001–033
    ├── finance-dashboard.spec.ts    TC-KK-001–014
    ├── home-dashboard.spec.ts       TC-HD-001–007
    ├── jadwal-lampu.spec.ts         TC-JL-001–006
    ├── guide.spec.ts                TC-PB-001–010
    ├── sawo.spec.ts                 TC-SW-001–013
    ├── unauthenticated.spec.ts      TC-TL-001–008
    ├── visual.spec.ts               TC-VR-001–008
    └── visual.spec.ts-snapshots/    ← screenshot acuan visual regression (lokal, tidak di-commit)
```

Urutan project di [playwright.config.ts](../playwright.config.ts):
`setup` (login) → `authenticated` (test yang butuh login) → `cleanup` (bersih-bersih). Project `unauthenticated` berjalan sendiri tanpa sesi.

### Aturan pembagian tugas
- **Spec** (`tests/`) hanya berisi langkah dan `expect`. Tidak ada selector CSS di sini.
- **Page object** (`pages/`) berisi locator dan aksi. Tidak ada `expect` hasil akhir di sini (yang ada hanya tunggu halaman siap).
- **Data uji** selalu dibuat lewat `support/test-data.ts` (API), bukan lewat UI, kecuali yang memang sedang diuji adalah UI-nya.

### Contoh test
```ts
import { test, expect } from "../fixtures";
import { createTransaction, rupiah } from "../support/test-data";

test("TC-BT-099: [Positif] contoh judul dalam bahasa Indonesia", async ({ ledgerPage, request }) => {
  await createTransaction(request, { keterangan: "contoh", jumlah: 50_000 }); // siapkan data
  await ledgerPage.goto();                                                    // buka halaman
  await expect(ledgerPage.row("contoh")).toContainText(rupiah("50.000"));     // cek hasil
});
```

### Kalau UI berubah
Selector berubah? Ubah **satu tempat** di `pages/`, dan semua test yang memakainya ikut benar.
Butuh elemen baru? Tambahkan sebagai `readonly` locator di constructor page object, lalu pakai dari spec.

## Konvensi
- Nama file, class, fungsi, variabel, dan project memakai bahasa Inggris (`LedgerPage`, `createTransaction`, `cleanup`).
- Judul test memakai bahasa Indonesia dan diawali ID test case: `TC-BT-xxx` (Buku Transaksi), `TC-KK-xxx` (Keuangan Kebun), `TC-TL-xxx` (tanpa login), `TC-HD-xxx` (halaman depan), `TC-JL-xxx` (Jadwal Lampu baru), `TC-PB-xxx` (Panduan Budidaya), `TC-SW-xxx` (Data Sawo), `TC-VR-xxx` (visual regression).
- Setelah ID, tulis kategorinya dalam kurung siku: `[Positif]`, `[Negatif]`, atau `[Edge]`. Contoh: `TC-BT-012: [Negatif] simpan form kosong ...`. Positif = alur normal berhasil, Negatif = input/akses salah harus ditolak, Edge = kasus batas (kosong, sangat besar, layar sempit, data tak lazim).
- ID baru melanjutkan nomor terakhir di file-nya. ID lama jangan diubah agar laporan tetap bisa dibandingkan.
- Kelompokkan test dengan `test.describe("<Halaman> · positif | negatif | edge")`.

## Data asli aman
- Semua data uji bertanggal **Januari 2001** dan keterangannya diawali `[E2E]`.
- Sebelum mulai, test memeriksa bahwa Januari 2001 tidak berisi data asli. Kalau ada, test berhenti.
- Bulk delete dari UI dicegat (`guardBulkDelete`): request yang memuat ID selain data uji dibatalkan.
- Tiap test menghapus data ujinya sendiri, dan teardown `cleanup` menyapu sisanya di tanggal mana pun.
- "Impor dari Jurnal" di dashboard memakai respon tiruan (mock), jadi tidak ada data jurnal yang dibuat.

## Cakupan
| File | Isi |
|---|---|
| `transaction-ledger.spec.ts` | Positif: catat/edit/hapus, filter + chip + reset, rentang tanggal, ringkasan per akun, bulk delete per halaman & lintas halaman, ekspor & impor Excel. Negatif: validasi form, batal, file bukan .xlsx, impor ganda, API menolak data salah, sesi habis saat halaman terbuka (hapus ditolak middleware, baris tetap ada), pesan "silakan login ulang" dari server action (respons action di-mock). Edge: hasil kosong, 200 karakter, nominal besar, centang lintas halaman, ganti filter mengosongkan centang, ukuran halaman, transaksi tanpa akun, parameter akun aneh, layar 375px. |
| `finance-dashboard.spec.ts` | Positif: header, metrik, tabel terbaru (tanpa Aksi), rincian pengeluaran, navigasi bulan, strip laba bulanan, Lihat semua, Laporan, Impor dari Jurnal. Negatif: impor gagal, bulan tidak valid. Edge: bulan kosong, layar 375px. |
| `home-dashboard.spec.ts` | Logika status lampu (nyala/istirahat/terjadwal/kosong, batas hari WIB), sapaan, ringkasan, kartu menu termasuk Jadwal Lampu (Baru), layar 375px. |
| `jadwal-lampu.spec.ts` | Status malam ini, form siklus baru + pratinjau tanggal, tab tahun, ikon aksi + tooltip, pita siklus, layar 390px. Tidak menekan Simpan. |
| `guide.spec.ts` | Logika potongan & rangkuman abstrak jurnal, halaman Panduan, rangkuman jurnal, ganti bahasa Indonesia/English, id jurnal tidak valid. |
| `sawo.spec.ts` | Halaman publik Data Sawo & Pelem: label buah, urutan terlama dulu, total belum dibayar, tab Belum/Lunas, accordion satu terbuka, foto asli dari form upload, izin membuka foto, data terbaru, pembaruan otomatis, sinyal putus, data lain tidak bocor, bayar sebagian, layar 375px. |
| `unauthenticated.spec.ts` | Halaman & API menolak tanpa login, login salah, validasi email, header keamanan, pesan login yang sama untuk email tak terdaftar. |
| `visual.spec.ts` | Screenshot pembanding: Keuangan & Buku Transaksi (desktop + 375px), form Catat transaksi, kartu menu halaman depan, form siklus Jadwal Lampu, halaman login. |

## Visual regression

Test `visual.spec.ts` memotret halaman lalu membandingkannya piksel demi piksel dengan screenshot acuan di `e2e/tests/visual.spec.ts-snapshots/`. Test gagal kalau lebih dari 1% piksel berbeda (`maxDiffPixelRatio` di [playwright.config.ts](../playwright.config.ts)).

### Alur kerja
1. **Pertama kali** (belum ada acuan): jalankan `npm run test:visual:update`. Periksa gambar yang dibuat. Acuan disimpan lokal saja (masuk `.gitignore`), jadi tiap mesin membuat acuannya sendiri.
2. **Setiap perubahan kode**: jalankan `npm run test:e2e` (visual ikut jalan) atau `npm run test:visual` saja.
3. **Kalau gagal**: buka `npx playwright show-report`. Di test yang gagal ada tiga gambar: *Expected* (acuan), *Actual* (sekarang), dan *Diff* (piksel yang berbeda ditandai merah). Pakai slider untuk membandingkan.
   - Perubahan **tidak disengaja**: itu regresi. Perbaiki kodenya.
   - Perubahan **disengaja** (mis. desain baru): jalankan `npm run test:visual:update`, lalu periksa gambar barunya.

### Supaya hasilnya stabil
- Yang difoto hanya bagian yang isinya tetap: data uji Januari 2001, kartu menu, form kosong, dan halaman login. Sapaan, status lampu, laba bulan ini, dan jurnal dari OpenAlex tidak difoto karena berubah menurut waktu dan data asli.
- Animasi CSS dimatikan dan kursor ketik disembunyikan saat memotret (bawaan `toHaveScreenshot`). `reducedMotion: "reduce"` membuat angka berjalan langsung menampilkan nilai akhir.
- Acuan bergantung pada OS: nama file berakhiran `-darwin.png` (macOS) atau `-linux.png` (Linux/CI). Kalau test dijalankan di OS lain, buat acuannya dulu di OS itu dengan `npm run test:visual:update`.
- Halaman baru yang mau difoto: tambahkan test `TC-VR-xxx` di `visual.spec.ts`. Pastikan datanya dibuat lewat `support/test-data.ts`, dan tunggu konten utamanya tampil (`expect(...).toBeVisible()`) sebelum `toHaveScreenshot`.

## Laporan bug (Excel)
Kalau ada test yang gagal, `support/bug-report-reporter.ts` otomatis membuat file `bug-reports/bug-report-<tanggal>_<jam>.xlsx`. Kalau semua lulus, tidak ada file yang dibuat. Folder ini tidak di-commit.

Contoh hasilnya (2 bug buatan) ada di [`contoh-laporan-bug/`](contoh-laporan-bug/): file Excel-nya beserta gambar sheet Bug dan Ringkasan.

Isi file:
- **Ringkasan**: waktu, branch, commit, base URL, jumlah test lulus/gagal/flaky/dilewati.
- **Bug**: satu baris per test gagal, dengan kolom ID Test, Kategori, Deskripsi issue, Prasyarat, Langkah reproduksi, Expected result, Actual result, Status, File test, Lokasi gagal, Trace, dan Screenshot (gambar disisipkan; untuk visual regression yang disisipkan gambar diff).

Langkah reproduksi diambil dari aksi Playwright di badan test (buka halaman, klik, isi, kirim API). Cek di dalam page object, misalnya tunggu halaman siap, tidak dicantumkan kecuali itu yang gagal. Langkah yang gagal ditandai `← GAGAL DI SINI`. Supaya langkahnya lebih mudah dibaca orang lain, bungkus bagian test dengan `test.step("Buka form Catat transaksi", ...)`; judul step itu ikut tampil di laporan.

Perintah trace di kolom Trace hanya berlaku sampai test dijalankan lagi, karena `test-results/` dikosongkan setiap kali test jalan.
