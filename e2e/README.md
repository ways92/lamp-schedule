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

## Struktur folder (Page Object Model)

```
e2e/
├── fixtures.ts                 ← `test` + `expect` yang dipakai semua spec (berisi page object siap pakai)
├── pages/                      ← PAGE OBJECT: "di mana" elemen berada & "bagaimana" berinteraksi
│   ├── BasePage.ts             ←   hal umum semua halaman (toast, cek layar melebar)
│   ├── LoginPage.ts            ←   halaman /login
│   ├── HomeDashboardPage.ts    ←   halaman depan /dashboard
│   ├── LedgerPage.ts           ←   halaman Buku Transaksi
│   ├── TransactionForm.ts      ←   modal form Catat/Edit transaksi (bagian dari LedgerPage)
│   └── FinanceDashboardPage.ts ←   halaman Keuangan Kebun
├── support/
│   └── test-data.ts            ← data uji lewat API + pengaman data asli
├── setup/
│   ├── auth.setup.ts           ← login sekali sebelum semua test
│   └── cleanup.teardown.ts     ← hapus sisa data uji setelah semua test
└── tests/                      ← SPEC: "apa" yang diuji (skenario + pengecekan)
    ├── transaction-ledger.spec.ts   TC-BT-001–028
    ├── finance-dashboard.spec.ts    TC-KK-001–014
    ├── home-dashboard.spec.ts       TC-HD-001–006
    └── unauthenticated.spec.ts      TC-TL-001–006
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

test("TC-BT-029: contoh judul dalam bahasa Indonesia", async ({ ledgerPage, request }) => {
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
- Judul test memakai bahasa Indonesia dan diawali ID test case: `TC-BT-xxx` (Buku Transaksi), `TC-KK-xxx` (Keuangan Kebun), `TC-TL-xxx` (tanpa login), `TC-HD-xxx` (halaman depan).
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
| `transaction-ledger.spec.ts` | Positif: catat/edit/hapus, filter + chip + reset, rentang tanggal, ringkasan per akun, bulk delete per halaman & lintas halaman, ekspor & impor Excel. Negatif: validasi form, batal, file bukan .xlsx, impor ganda, API menolak data salah. Edge: hasil kosong, 200 karakter, nominal besar, centang lintas halaman, ganti filter mengosongkan centang, ukuran halaman, transaksi tanpa akun, parameter akun aneh, layar 375px. |
| `finance-dashboard.spec.ts` | Positif: header, metrik, tabel terbaru (tanpa Aksi), rincian pengeluaran, navigasi bulan, strip laba bulanan, Lihat semua, Laporan, Impor dari Jurnal. Negatif: impor gagal, bulan tidak valid. Edge: bulan kosong, layar 375px. |
| `home-dashboard.spec.ts` | Logika status lampu (nyala/istirahat/terjadwal/kosong, batas hari WIB), sapaan, ringkasan, kartu menu, layar 375px. |
| `unauthenticated.spec.ts` | Halaman & API menolak tanpa login, login salah, validasi email. |
