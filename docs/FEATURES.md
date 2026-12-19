# Dokumentasi Fitur — lamp-schedule

Dokumen ini mencatat **perilaku yang sudah berjalan** di aplikasi, supaya setiap improvement tidak merusak fitur lain.
Sebelum mengubah file, cek bagian **Peta Ketergantungan** (§6) dan **Titik Rawan** (§7).

> Status: ditulis berdasarkan kode di branch `fixing-component` (Desember 2026), termasuk perubahan yang belum di-commit (kolom `jumlahEkspektasi`, edit transaksi).

---

## 1. Ringkasan Stack

| Hal | Isi |
|---|---|
| Framework | Next.js 15.5.29 App Router (NextAuth 4.24.15; keduanya dinaikkan Desember 2026 untuk menutup celah *critical* npm audit) (`npm run dev` memakai webpack, bukan Turbopack: `NEXT_PRIVATE_NO_TURBO=1`) |
| UI | Ant Design 6 + Tailwind CSS, tema "buah naga" (pink/rose, glassmorphism) |
| DB | PostgreSQL via Prisma 6 (`src/lib/prisma.ts`, singleton di dev). **Tidak ada folder migrations** → skema disinkronkan dengan `prisma db push` |
| Auth | NextAuth v4, Credentials (email + password bcrypt), strategi JWT, umur sesi 7 hari |
| Form | react-hook-form + zod (Login, Transaksi); antd Form (Register, Jadwal) |
| Tanggal | dayjs (locale `id`, plugin utc/timezone). Zona waktu bisnis: **Asia/Jakarta** |
| Grafik | recharts |
| Notifikasi | react-hot-toast (`<Toaster/>` di root layout) dan antd `message` (login/register) |
| Responsif (keuangan) | Breakpoint Tailwind: `<440px` satu kolom untuk angka, `sm` 640px (ringkasan saldo: kartu bertumpuk di bawahnya, tabel di atasnya), `lg` 1024px (grid 5 kolom dashboard). Strip laba bulanan & tabel transaksi bergulir ke samping di layar sempit. Popup rentang tanggal ditumpuk lewat kelas `range-picker-popup` di `globals.css`. |
| Alias | `@/*` → `src/*` (di `tsconfig.json` dan `next.config.ts` webpack alias) |
| Build | `prisma generate && next build`. ESLint diabaikan saat build (`ignoreDuringBuilds`) |

Env wajib: `DATABASE_URL`, `NEXTAUTH_SECRET`, `NEXTAUTH_URL`.

---

## 2. Peta Halaman (Routes)

| Route | File | Jenis | Isi |
|---|---|---|---|
| `/` | `src/app/page.tsx` | server | Redirect ke `/dashboard` |
| `/login` | `src/app/login/page.tsx` | client | Form login |
| `/register` | `src/app/register/page.tsx` | client | Form daftar |
| `/dashboard` | `src/app/dashboard/page.tsx` | client | Menu kartu → `/lamp-schedule`, `/jadwal-lampu` (Baru), `/keuangan`, `/panduan`, tombol logout |
| `/jadwal-lampu` | `src/app/jadwal-lampu/page.tsx` | client | Jadwal lampu tampilan baru (kartu "Jadwal Lampu Naga (Baru)") |
| `/lamp-schedule` | `src/app/lamp-schedule/page.tsx` | client | Jadwal lampu tampilan lama (kartu "Jadwal Lampu Naga") |
| `/keuangan` | `src/app/keuangan/page.tsx` | **server** | Dashboard keuangan per bulan (`?bulan=YYYY-MM`) |
| `/keuangan/transaksi` | `src/app/keuangan/transaksi/page.tsx` | client | Daftar + CRUD transaksi |
| `/keuangan/laporan` | `src/app/keuangan/laporan/page.tsx` | **server** | Laporan siap cetak (A4) per bulan (`?bulan=YYYY-MM`) |
| `/sawo` | `src/app/sawo/page.tsx` | **server** | **Publik, tanpa login.** Daftar pembayaran sawo & pelem (§4.10) |

### API Routes

Semua route di bawah `/api/keuangan` dan `/api/upload` memeriksa `getServerSession` → `401` bila tidak login.

| Method & Path | Param | Memanggil | Respon |
|---|---|---|---|
| `GET/POST /api/auth/[...nextauth]` | — | `authOptions` | NextAuth |
| `GET /api/keuangan/transaksi` | `tipe`, `kategori`, `akun` (`CASH`/`DEBIT`/`KOSONG`=belum diisi), `bulan`, `startDate`+`endDate`, `page` (1), `limit` (20); `hanyaId=1` → `{ ids }` semua id non-otomatis sesuai filter | `getTransaksi` | `{ data, total, page, totalPages, ringkasan: { masuk, keluar: { ekspektasi, aktual }, perAkun: { CASH, DEBIT, KOSONG: { masuk, keluar } } } }` (perAkun = nilai aktual) |
| `POST /api/keuangan/transaksi` | body `CreateTransaksiInput` | `createTransaksi` | transaksi baru, `201`; error → `400` |
| `DELETE /api/keuangan/transaksi` | body `{ ids: string[] }` (1–500) | `prisma.transaksi.deleteMany` (hanya `sumberAuto: false`) | `{ dihapus, dilewati }` |
| `PUT /api/keuangan/transaksi?id=` | body `CreateTransaksiInput` | `updateTransaksi` | transaksi, `200`; tanpa id → `400` |
| `GET /api/keuangan/summary?bulan=` | wajib `bulan` | `getSummaryKeuangan` | lihat §4.3 |
| `GET /api/keuangan/insight?bulan=` | wajib `bulan` | `generateInsight` | `Insight[]` |
| `GET /api/keuangan/prediksi?bulan=` | wajib `bulan` | `hitungPrediksi` | `PrediksiResult` |
| `POST /api/keuangan/auto-import` | body `{ bulan }` | `autoImportDariJurnal` | `{ imported, skipped }` |
| `POST /api/keuangan/impor/pratinjau` | form-data `file` (.xlsx, ≤ 5 MB, ≤ 2000 baris) | `bacaXlsxTransaksi` + `kunciTerdaftar` | `{ baris: BarisImpor & { sudahAda, gandaDengan }[] }`, tidak menyimpan |
| `POST /api/keuangan/impor` | body `{ baris: [{ tanggal "YYYY-MM-DD", tipe, kategori, akun (CASH/DEBIT/null), jumlahEkspektasi, jumlah, keterangan }] }` | `prisma.transaksi.createMany` | `{ disimpan, dilewati }`, `201` |
| `GET /api/keuangan/ekspor` | `tipe`, `kategori`, `bulan`, `startDate`+`endDate` (≤ 20.000 baris) | `whereTransaksi` + `tulisXlsxTransaksi` | file `.xlsx` (unduhan) |
| `POST /api/upload` | form-data `file` (JPEG, ≤ 1 MB; dari form selalu ≤ 150 KB) | `simpanFoto` | `{ url: "/api/foto/<id>" }`, `201` |
| `GET /api/sawo` | — | `dataSawo` | **Publik.** `{ belum, sudah }`, isi sama dengan `/sawo` (§4.10) |
| `GET /api/foto/[id]` | — | `ambilFoto`, `fotoPublik` | `image/jpeg`; `404` bila tidak ada **atau** tidak berizin (§4.7) |

Hapus **satu** transaksi tidak lewat API; dipanggil langsung sebagai server action `deleteTransaksi` dari `TabelTransaksi`. Hapus **banyak** (bulk) lewat `DELETE /api/keuangan/transaksi` (dengan cek sesi).

`/api/keuangan/summary`, `/insight`, `/prediksi` saat ini tidak dipanggil oleh UI (halaman server memanggil fungsinya langsung), tapi tetap jadi kontrak publik.

---

## 3. Autentikasi & Sesi

**File:** `src/lib/authOptions.ts`, `src/middleware.ts`, `src/components/auth/AutoLogout.tsx`, `src/components/auth/LoginForm.tsx`, `src/components/auth/LogoutButton.tsx`, `src/components/auth/SessionProvider.tsx`, `src/actions/auth-actions.ts`, `src/types/next-auth.d.ts`.

### Registrasi
- Field: nama (wajib), email (wajib, format email), password (min **6** karakter) — validasi antd di `register/page.tsx`.
- `registerUser(name, email, password)` (server action): hash bcrypt (cost 10), tolak email duplikat dengan error `"Email already exists"`.
- Sukses → pesan sukses, redirect ke `/login`.

### Login
- Skema zod di `LoginForm.tsx`: email valid, password min **3** karakter (beda dengan register — jangan disamakan tanpa sengaja).
- `signIn("credentials", { redirect: false })`; sukses → redirect ke **`/lamp-schedule`** (bukan `/dashboard`).
- `authorize` melempar `"User not found"` / `"Invalid password"`; UI hanya menampilkan pesan generik.

### Sesi
- JWT, `maxAge` 7 hari. Callback `jwt` menaruh `user.id` di `token.sub`; callback `session` menyalin ke `session.user.id` (tipe diperluas di `next-auth.d.ts`). **Semua kode yang butuh id user bergantung pada ini.**
- Halaman sign-in kustom: `/login`.

### Middleware (`src/middleware.ts`)
- Matcher: semua path kecuali `_next`, `api/auth`, `images`, `favicon.ico`.
- Halaman di `src/lib/halamanPublik.ts` (`/sawo` dan `/api/sawo`, harus sama persis) dilewatkan tanpa cek login. `/api/foto/*` juga dilewatkan karena memeriksa izinnya sendiri (§4.7).
- Belum login & bukan `/login`/`/register` → redirect `/login`.
- Sudah login & membuka `/login`/`/register` → redirect `/lamp-schedule`.
- Error saat baca token → redirect `/login`.
- Catatan: matcher **juga** mencakup `/api/keuangan/*` dan `/api/upload`, jadi request tanpa token di-redirect (HTML), bukan `401` JSON.
- Aset di `public/` selain folder `images/` dan `favicon.ico` (misal `favicon-dragon.png`) ikut kena middleware.

### Auto-logout (`src/components/auth/AutoLogout.tsx`, dipasang di root layout)
- Tidak berjalan di halaman publik (`halamanPublik`).
- Status `unauthenticated` di halaman selain login/register → `router.push("/login")`.
- Memasang timer sampai `session.expires`; saat habis → toast "Sesi telah berakhir", 3 detik kemudian `signOut`.

### Logout (`LogoutButton.tsx`)
- Toast "Logout berhasil!" lalu `signOut({ callbackUrl: "/login" })` setelah 1,5 detik.

---

## 4. Fitur Bisnis

### 4.1 Jadwal Lampu Buah Naga (`/lamp-schedule`)

**File:** `src/app/lamp-schedule/page.tsx`, `src/hooks/useSchedule.ts`, `src/actions/schedule-actions.ts`, `src/components/jadwal/ScheduleForm.tsx`, `src/components/jadwal/ScheduleTable.tsx`, `src/types/schedule.ts`, `src/config/dateConfig.ts`, `src/lib/jadwal/scheduleDates.ts`.

**Model:** `Schedule { startLive, endLive, startOff, endOff (Timestamptz), authorId → User }`.

**Aturan siklus (inti bisnis — jangan diubah tanpa sengaja):**

| Fase | Rumus dari `startLive` | Disimpan di DB? |
|---|---|---|
| Hidup (20 hari) | `startLive` … `startLive + 19 hari` = `endLive` | ya |
| Istirahat (10 hari) | `startOff = endLive + 1 hari`, `endOff = startOff + 9 hari` | ya |
| Perkiraan panen | `startLive + 50 hari` … `startLive + 55 hari` | **tidak**, dihitung saat render di `ScheduleTable` |

Rumus yang sama ada di **tiga** tempat: `addSchedule`, `updateSchedule` (server) dan `generateScheduleDates` (`src/lib/jadwal/scheduleDates.ts`, dipakai untuk pratinjau di `/jadwal-lampu`). Ubah semuanya sekaligus.

**Alur:**
- `useSchedule` memuat data via `getSchedules()` (hanya milik user login, urut `createdAt` asc), mengubah tanggal ke `Dayjs`, dan menyediakan `addNewSchedule`, `removeSchedule`, `startEdit`, `saveEdit`, `cancelEdit`. Setiap mutasi dibungkus `startTransition` lalu refetch tanpa skeleton.
- Tambah: `ScheduleForm` mengambil tanggal → `tz("Asia/Jakarta").startOf("day").hour(12).utc()` → `addSchedule(iso)`. Server mem-parse dengan `dayjs.tz(..., "Asia/Jakarta")` lalu simpan UTC. Jam 12 siang dipakai agar tanggal tidak bergeser karena zona waktu.
- Edit inline di tabel: hanya `startLive` yang bisa diubah; fase lain dihitung ulang di `updateSchedule`.
- Hapus: langsung, tanpa konfirmasi.
- Tampilan tanggal: `dayjs.utc(x).tz("Asia/Jakarta").format("dddd, DD MMMM YYYY")` (format `DATE_FORMAT`, locale `id`).
- Tabel: tab per tahun (`startLive`), default tahun terbaru; paginasi 10, nomor urut lanjut antar halaman; kelompok kolom "Hidup (20 Hari)", "Istirahat (10 Hari)", "Perkiraan Panen (50-55 Hari)".
- `useSchedule` juga punya `searchYear`/`setSearchYear` (filter tahun) yang **tidak dipakai** halaman; filter tahun yang aktif adalah tab di `ScheduleTable`.

### 4.2 Dashboard Menu (`/dashboard`)
Halaman statis: logo, `LogoutButton`, kartu link ke `/lamp-schedule`, `/jadwal-lampu` (Baru), `/keuangan`, dan `/panduan`. Ada slot komentar untuk menu baru.

### 4.3 Dashboard Keuangan (`/keuangan`)

**File:** `src/app/keuangan/page.tsx` + `src/components/keuangan/*`, `src/actions/keuangan-actions.ts`, `src/lib/kalkulasi/*`.

Server component. Bulan aktif dari `?bulan=YYYY-MM`, default bulan ini. Data dimuat paralel:
- `getSummaryKeuangan(bulan)`, `generateInsight(bulan)`, `hitungPrediksi(bulan)`, `getTransaksi({ bulan, limit: 10 })`.
- Tren 12 bulan: `getSummaryKeuangan` dipanggil **12 kali** (bulan aktif dan 11 bulan sebelumnya) → `[{ bulan: "MMM YY", laba }]`.
- Semua data diserialisasi manual ke objek polos sebelum dikirim ke komponen client (Date → ISO string). Field yang tidak ikut diserialisasi tidak sampai ke client.

Susunan halaman (desain ulang Desember 2026: latar kertas `#f4f1ec`, hijau = uang masuk/untung, magenta = uang keluar/rugi, tinta `stone-900` untuk kontrol; tema antd `colorPrimary #1c1917` lewat `ConfigProvider` di halaman ini saja):
1. `HeaderKeuangan` — tombol kembali ke `/dashboard`, logo, navigasi bulan (‹ picker ›, ubah `?bulan` dengan `router.push`), tombol **Impor dari Jurnal** (§4.6), link **Laporan** ke `/keuangan/laporan?bulan=` (tab baru).
2. `MetrikKeuangan` — panel gelap: laba bersih besar (animasi hitung lewat `AngkaBerjalan`, client), delta vs bulan lalu, "pita arus kas" (porsi pengeluaran terhadap pemasukan), lalu 4 angka: uang masuk, uang keluar (dengan delta), margin, HPP/kg. Props: `summary`, `bulanLalu` (= `trendSummaries[10]`), `namaBulan`, `namaBulanLalu`. File ini juga mengekspor helper **`formatIDR`** (dipakai banyak file) dan **bukan** client component, supaya `formatIDR` aman dipanggil dari server.
3. `GrafikTrenLaba` (client) — strip laba bulanan: 24 bulan ke belakang s.d. bulan ini (bila bulan aktif di luar rentang itu, strip berakhir di bulan aktif), bisa digeser dan tombol ‹ ›, otomatis menengahkan bulan aktif. Tiap kolom: nilai singkat (mis. `4,2 jt`), batang hijau untung / merah muda rugi, "—" bila belum ada catatan; `Link` ke `/keuangan?bulan=`. Props: `data: { key: "YYYY-MM", bulan, laba, adaCatatan }[]`, `aktif`. Header: total laba strip.
4. `GrafikPengeluaran` ("Ke mana uang keluar") — daftar berperingkat dengan batang proporsi (CSS, tanpa recharts) + `PanelPrediksi` ("Perkiraan {bulan aktif}", prop tambahan `namaBulan`).
5. `PanelInsight` — daftar catatan (Bagus / Perhatikan / Catatan).
6. Transaksi terbaru — `TabelTransaksi` **hanya baca** (tanpa kolom Aksi), 10 transaksi bulan aktif. Tambah/edit/hapus hanya di Buku Transaksi lewat "Lihat semua →" (`/keuangan/transaksi`).

Animasi masuk memakai kelas `anim-rise`, `anim-grow-x`, `anim-grow-y` di `globals.css` (jeda via CSS var `--d`), dimatikan bila `prefers-reduced-motion`.

**`getSummaryKeuangan(bulan)`** mengembalikan:
- `totalPemasukan`, `totalPengeluaran` = jumlah field **`jumlah`** (aktual) transaksi bulan itu.
- `labaBersih = pemasukan − pengeluaran`; `marginPersen = laba / pemasukan × 100` (0 bila pemasukan 0).
- `hppPerKg = totalPengeluaran / totalKg panen` (dari `CatatanPanen`, **tanpa** penyusutan aset).
- `bepKg = totalPengeluaran / harga jual rata-rata`.
- `breakdown = [{ kategori, jumlah }]` hanya untuk pengeluaran.

### 4.4 Transaksi (`/keuangan/transaksi`)

**File:** `src/app/keuangan/transaksi/page.tsx`, `src/components/keuangan/TabelTransaksi.tsx`, `src/components/keuangan/FormTransaksi.tsx`, `src/lib/keuangan/validasi.ts`, API `transaksi/route.ts`.

**Model `Transaksi`:** `tanggal`, `tipe` (`PEMASUKAN`/`PENGELUARAN`), `kategori` (enum), `jumlahEkspektasi` (catatan, default 0), `jumlah` (aktual bank/kas), `keterangan?`, `idReferensi?`, `sumberAuto` (bool), `buktiUrl?`, `akun?` (enum `AkunTransaksi`: `CASH` tunai / `DEBIT` bank; `null` = transaksi lama, hasil auto-import jurnal, atau baris impor tanpa IN/OUT CASH/DEBIT).
- Form: akun **wajib** dipilih (Kas / Bank), tanpa nilai bawaan. Transaksi lama dengan akun kosong harus dipilih saat diedit.
- Tabel menampilkan label seperti dropdown spreadsheet: `kodeTransaksi(tipe, akun)` → `IN CASH` / `OUT CASH` / `IN DEBIT` / `OUT DEBIT` (komponen `LabelAkun` di `TabelTransaksi.tsx`); akun kosong → `IN · ?` bergaris putus.

**Kategori per tipe** (daftar opsi ditulis ulang di `FormTransaksi` **dan** `transaksi/page.tsx`):
- Pemasukan: `PENJUALAN_BUAH`, `PENJUALAN_BIBIT`, `SUBSIDI`, `HIBAH`, `LAINNYA_MASUK`.
- Pengeluaran: `PUPUK`, `PESTISIDA`, `UPAH`, `IRIGASI`, `ALAT`, `TRANSPORTASI`, `PENYUSUTAN`, `LAINNYA_KELUAR`.

**Validasi (`CreateTransaksiSchema`, dipakai client dan server):**
- `tanggal` dipreproses ke `Date`.
- `jumlah` ≥ 0; `jumlahEkspektasi` ≥ **1** (wajib diisi).
- `keterangan` maks 200 karakter, boleh null.
- `buktiUrl` `/api/foto/<id>` (hasil upload), atau kosong/null. URL luar ditolak.

**Halaman daftar:**
- Tampilan (desain ulang Desember 2026, gaya sama dengan dashboard): judul "Buku Transaksi", tombol "Catat transaksi".
- Indikator **Filter aktif** di bawah filter bar: chip per filter (tipe, kategori, rentang tanggal) dengan tombol × untuk menghapus satu filter, "Hapus semua" bila lebih dari satu, dan jumlah hasil. Tombol Reset hanya muncul saat ada filter.
- Filter: tipe lewat `Segmented` Semua/Masuk/Keluar (reset kategori saat ganti tipe), kategori (opsi mengikuti tipe), akun (Kas / Bank / Akun belum diisi), rentang tanggal; ganti filter → kembali ke halaman 1. Nilai awal tipe/kategori/page/startDate/endDate dibaca dari query string.
- Data diambil dari `GET /api/keuangan/transaksi`, urut `tanggal` desc. Ukuran halaman awal 10.
- **Ringkasan saldo** di atas tabel (format spreadsheet "Totalan"): baris Total catatan / Total aktual / Selisih (catatan − aktual) × kolom Masuk / Keluar / Sisa saldo (masuk − keluar). Dihitung **server** untuk semua transaksi sesuai filter (`ringkasan` di respon `GET /api/keuangan/transaksi`, `groupBy` per tipe dengan `whereTransaksi`), bukan hanya halaman yang tampil.
- Di bawahnya **Sisa saldo yang dipegang · per akun**: kartu Tunai (Cash) / Debit (Bank) / Gabungan × Masuk / Keluar / Sisa (nilai aktual, dari `ringkasan.perAkun`), seperti tabel kiri di spreadsheet. Kartu "Belum ada akun" muncul hanya bila ada transaksi tanpa akun.
- Tombol Reset: kosongkan filter, `pageSize` 20, `router.push("/keuangan/transaksi")`.

**Tabel (`TabelTransaksi`)** — dipakai di halaman transaksi (dengan paginasi server, edit, hapus) dan dashboard (tanpa paginasi, hanya baca). Kolom **Aksi hanya muncul bila prop `onEdit` diberikan**:
- Kolom: Tanggal, Kategori (titik hijau/magenta = masuk/keluar, + label "Otomatis"), Aktual (dengan nilai catatan/ekspektasi di bawahnya), Selisih (|aktual − ekspektasi|, "pas" bila 0), Bukti (preview gambar), Keterangan, Aksi.
- Transaksi `sumberAuto = true`: tombol edit & hapus **disabled**, dan checkbox bulk delete juga disabled.
- **Bulk delete** (hanya di Buku Transaksi, aktif bila prop `selectedIds` + `onSelectChange` diberikan): centang baris → bilah gelap "N transaksi dipilih · Batal pilih · Hapus N transaksi" → konfirmasi → `DELETE /api/keuangan/transaksi` (maks 10.000 id).
  - Per halaman: checkbox header. Centangan **bertahan saat pindah halaman / ganti ukuran halaman** (`preserveSelectedRowKeys`).
  - Semua data: bila semua baris di halaman tampil sudah dicentang, muncul "Pilih semua transaksi sesuai filter" → `GET /api/keuangan/transaksi?hanyaId=1&<filter>` mengembalikan semua id non-`sumberAuto` yang cocok. Filternya sama dengan daftar karena keduanya memakai `whereTransaksi` (`src/lib/keuangan/filterTransaksi.ts`).
  - Centangan dikosongkan saat **filter berubah** (tipe/kategori/tanggal), "Batal pilih", dan setelah hapus. Setelah hapus, bila halaman aktif melewati halaman terakhir, pindah ke halaman terakhir.
- Hapus: `Popconfirm` → server action `deleteTransaksi(id)` → `{ success, message }`; server juga menolak hapus bila `sumberAuto`.

**Form (`FormTransaksi`, modal)** — mode tambah (`initialData` null) atau edit (`initialData` = record):
- Tampilan (Desember 2026): modal terang (`colorPrimary` mengikuti tipe: hijau `#15803d` / magenta `#be185d`). Tipe dan kategori berupa tombol `role="radio"` (bukan `Radio`/`Select`), nominal aktual jadi angka besar, selisih aktual vs catatan tampil langsung. Ganti tipe tetap mereset kategori ke `PENJUALAN_BUAH` / `PUPUK`.
- Default tambah: hari ini, `PENGELUARAN`, `PUPUK`.
- Submit: tambah → `POST`, edit → `PUT ?id=`. Sukses → toast, `onSuccess()`, `onClose()`.
- Upload struk: hanya JPG/PNG, kirim ke `/api/upload`, hasil URL diisi ke `buktiUrl` + preview. Tombol simpan disabled selama upload.

### 4.5 Laporan Cetak (`/keuangan/laporan`)

Server component, `?bulan=YYYY-MM`. Memuat `getSummaryKeuangan`, `hitungHPP`, `bandingkanSaluranJual`, `getTransaksi({ bulan, limit: 1000 })`.
Isi (desain ulang Desember 2026): kop, 01 Ringkasan (pemasukan/pengeluaran/laba, pita arus kas, margin, HPP/kg, BEP), 02 Rincian pemasukan, 03 Rincian pengeluaran (urut kronologis, kolom kumulatif, baris total), 04 HPP (porsi per kategori + penyusutan + rumus HPP), 05 Saluran penjualan, 06 Catatan (garis kosong). Di layar tampil sebagai lembar A4 dengan toolbar (kembali ke `/keuangan?bulan=` yang sama). Tombol cetak ada di client component `TombolCetak` (`window.print()`); halaman tetap server component, jadi **jangan menaruh `onClick` langsung di halaman ini**. CSS cetak: `@page` A4 margin 2 cm, `.no-print` disembunyikan, `print-color-adjust: exact` agar batang warna ikut tercetak.

**`hitungHPP(bulan)`** (`src/lib/keuangan/kalkulasi/hpp.ts`):
- `penyusutanBulanan = Σ nilaiPerolehan / (umurEkonomiThn × 12)` untuk semua `AsetKebun` (aset dengan umur ≤ 0 dilewati).
- `hppPerKg = (totalPengeluaran + penyusutanBulanan) / totalPanenKg`.
- `breakdown = [{ label, jumlah, persenDariTotal }]` per kategori pengeluaran.

**`bandingkanSaluranJual(bulan)`**: kelompokkan `CatatanPanen` per `pembeli` → `{ saluran, totalKg, rataHarga, totalPendapatan }`.

**`hitungBEP(hpp, hargaJual)`**: ada tapi tidak dipakai di mana pun.

### 4.6 Auto-Import dari Jurnal

`autoImportDariJurnal(bulan)` (`src/actions/keuangan-actions.ts`), dipicu tombol di `HeaderKeuangan`:
- Ambil `JurnalAktivitas` bulan itu dengan `tipe` ∈ `PEMUPUKAN`, `HAMA`, `PANEN`.
- Lewati jurnal yang `id`-nya sudah ada sebagai `idReferensi` transaksi `sumberAuto` (idempoten).
- `PEMUPUKAN` → pengeluaran `PUPUK`, `HAMA` → pengeluaran `PESTISIDA`, jumlah = `detailTeknis.harga`.
- `PANEN` → pemasukan `PENJUALAN_BUAH`, jumlah = `detailTeknis.bobot × detailTeknis.hargaPerKg`.
- Transaksi hasil import: `sumberAuto: true`, `idReferensi = jurnal.id`, `jumlahEkspektasi` = 0 (default DB).
- UI: `imported > 0` → toast sukses + `router.refresh()`, selain itu toast info.

`JurnalAktivitas.detailTeknis` adalah JSON bebas; kunci yang dibaca: `harga`, `keterangan`, `bobot`, `hargaPerKg`. Mengganti nama kunci ini memutus auto-import.

### 4.6b Impor dari Excel (Buku Transaksi)

**File:** `src/lib/keuangan/impor/xlsxTransaksi.ts` (parser murni, tanpa DB), `src/lib/keuangan/impor/transaksiTerdaftar.ts` (cek duplikat, tanggal DB), `src/app/api/keuangan/impor/pratinjau/route.ts`, `src/app/api/keuangan/impor/route.ts`, `src/components/keuangan/ImporXlsx.tsx`. Library: `exceljs` (hanya di server).

Alur: tombol **Impor Excel** → pilih `.xlsx` → server membaca dan mengembalikan pratinjau → pengguna mengoreksi kategori dan mencentang baris → simpan.

Aturan baca (format spreadsheet "Totalan"):
- Sheet pertama. Baris header dicari di 40 baris teratas lewat judul kolom: `Tanggal`, `Deskripsi`, `Kategori`, `Balance Expected`/`Balance Actual` (+ opsional `Note`). Baris ringkasan di atas header dilewati; kolom `Jumlah` dan `Selisih` diabaikan.
- Sel tanggal kosong memakai tanggal baris sebelumnya (sel yang di-merge). Baris tanpa tanggal sama sekali (mis. "Saldo awal") ditandai tidak bisa diimpor.
- `Kategori`: `IN …` → `PEMASUKAN`, `OUT …` → `PENGELUARAN`; `CASH`/`DEBIT` hanya ditampilkan (model `Transaksi` belum punya kolom akun).
- `Balance Expected` → `jumlahEkspektasi` (wajib ≥ 1, sama dengan form), `Balance Actual` → `jumlah`. Pengeluaran (`OUT`) yang ditulis minus seperti di sheet lama dibaca sebagai nominal biasa; uang masuk minus ditolak. Angka boleh berupa angka, rumus, atau teks seperti `Rp 1,485,000.00` / `1.485.000`.
- Akun dibaca dari kolom Kategori (`IN CASH` → CASH, `OUT DEBIT` → DEBIT; `IN`/`OUT` saja → null) dan ikut disimpan.
- `keterangan` = Deskripsi + " · " + Note, maksimal 200 karakter.
- Kategori kebun ditebak dari deskripsi (`tebakKategori`, daftar kata kunci di parser), lalu bisa diubah per baris. Opsi kategori memakai `OPSI_KATEGORI` di `validations/keuangan.ts`.
- Tanggal disimpan jam **12:00 UTC** agar tidak bergeser hari.
- Anti-dobel (kunci: tanggal, tipe, jumlah, jumlahEkspektasi, keterangan): baris yang sudah ada di database ("Sudah ada di Buku Transaksi") dan kemunculan kedua dst. dari baris kembar di file ("Ganda dengan baris N", field `gandaDengan`) **tidak bisa dicentang**. Server saat simpan juga melewati keduanya (database + kembar di dalam kiriman).
- Self-check: `npx tsx scripts/cek-impor-xlsx.ts` (membuat file tiruan sesuai format dan memeriksa hasil parser). Jalankan setiap kali parser diubah.

### 4.6c Ekspor ke Excel (Buku Transaksi)

Tombol **Ekspor Excel** mengunduh `/api/keuangan/ekspor?<filter aktif>`. Ditulis oleh `tulisXlsxTransaksi` (`src/lib/keuangan/impor/xlsxTransaksi.ts`) dengan format yang **sama dengan impor**, sehingga file bisa diedit lalu diimpor kembali:
- A1:D4: TIPE / MASUK / KELUAR / SISA SALDO (yg dipegang) untuk Tunai (Cash), Debit (Bank), Gabungan — rumus `SUMIF` nilai aktual atas `IN CASH`, `OUT DEBIT`, dst.
- H1:K4: Expected / Actual / Selisih per Masuk/Keluar/Sisa, rumus `SUMIF` atas `IN*`/`OUT*`. Keduanya ikut berubah bila data diedit di Excel.
- Baris 6: header `Tanggal | Deskripsi | Jumlah | Kategori | Balance Expected (Catatan) | Balance Actual (Bank/Kas) | Selisih (Variance) | Note | Kategori Kebun`. Kategori berisi `IN CASH`/`OUT DEBIT`/… (atau `IN`/`OUT` bila akun kosong), diwarnai seperti dropdown spreadsheet; Selisih berupa rumus; keterangan ditulis di Deskripsi.
- Kolom **Kategori Kebun** (label, mis. "Pupuk") dibaca kembali oleh parser impor bila cocok dengan tipe, jadi kategori tidak ditebak ulang.
- Tanggal = hari **UTC** transaksi (sama dengan kunci anti-dobel), sehingga mengimpor ulang file ekspor tanpa perubahan menandai semua baris "sudah ada".
- Uji pulang-pergi ekspor → impor ada di `scripts/cek-impor-xlsx.ts`.

### 4.7 Upload Bukti Struk

**File:** `src/lib/keuangan/kecilkanFoto.ts` (browser), `src/app/api/upload/route.ts`, `src/app/api/foto/[id]/route.ts`, `src/lib/keuangan/server/foto.ts`.

- Browser menerima JPG/PNG, mengecilkannya sampai **≤ 150 KB** (sisi terpanjang 1600 px; kualitas lalu ukuran diturunkan bila perlu) dan menggambar ulang sebagai JPEG. Foto besar tidak ditolak. Metadata asli (termasuk lokasi GPS) tidak ikut terkirim.
- Server memeriksa login, ukuran, dan isi file (harus JPEG), lalu menyimpan ke tabel `FotoBukti`. Tidak butuh layanan atau env tambahan.
- `Transaksi.buktiUrl` berisi `/api/foto/<id>` tanpa domain, jadi sama di localhost dan production.
- Tombol **Hapus foto** di form mengosongkan `buktiUrl`; berlaku setelah Simpan. Foto langsung tidak bisa dibuka tanpa login, dan isinya dibersihkan lewat aturan foto tak terpakai di bawah.
- Izin `GET /api/foto/[id]`: user login boleh semua foto; tanpa login hanya foto transaksi yang cocok dengan `whereBuahPublik` (tampil di `/sawo`). Middleware melewatkan path ini, jadi **pemeriksaan di route tidak boleh dihapus**.
- Setiap upload juga menghapus foto berumur > 1 hari yang tidak dirujuk transaksi mana pun (form dibatalkan, foto diganti, transaksi dihapus).

### 4.8 Insight Otomatis (`generateInsight`)

Aturan di `src/lib/keuangan/kalkulasi/insight.ts`:
1. **Pupuk naik** (warning): biaya `PUPUK` bulan ini > 120% rata-rata 2 bulan sebelumnya (hanya bila rata-rata > 0).
2. **Margin** = (pemasukan − pengeluaran) / pemasukan: > 50% → success "Margin Sehat"; < 20% (dan pemasukan > 0) → warning "Margin Tipis".
3. **Saluran jual** (info): bandingkan harga rata-rata/kg `CatatanPanen` yang `pembeli` mengandung "pengepul" vs "langsung" (case-insensitive); hanya bila keduanya ada.
4. Tidak ada insight → satu info "Keuangan Stabil".

### 4.9 Prediksi Bulan Depan (`hitungPrediksi`)

Di `src/lib/keuangan/kalkulasi/prediksi.ts`, dengan jendela histori = 3 bulan sebelum bulan target:
- Harga/kg = rata-rata `CatatanPanen.hargaPerKg` (default **12.000** bila kosong).
- `estimasiPemasukan = Σ PrediksiPanen.estimasiKg bulan target × harga/kg`.
- `estimasiPengeluaran = total pengeluaran 3 bulan / 3`.
- `estimasiLaba = pemasukan − pengeluaran`.
- `jadwalPupuk`: tanggal **10 dan 24** bulan target, biaya = rata-rata per transaksi `PUPUK` (default **1.500.000**).

Catatan: dashboard memanggilnya dengan bulan **aktif**, bukan bulan depan; judul panel menyebut bulan aktif ("Perkiraan {bulan}").

### 4.10 Data Sawo & Pelem (`/sawo`, publik)

**File:** `src/app/sawo/page.tsx`, `src/components/sawo/DaftarSawo.tsx`, `src/hooks/sawo/useDataSawo.ts`, `src/app/api/sawo/route.ts`, `src/lib/keuangan/server/sawo.ts`.

- Realtime: `useDataSawo` memeriksa `GET /api/sawo` tiap 5 detik selama halaman terlihat, dan langsung saat halaman dibuka kembali. Tidak memakai Pusher, jadi tanpa env tambahan.
- Sumber: transaksi `PEMASUKAN` yang `keterangan`-nya mengandung "sawo" atau "pelem" (daftar `BUAH` di `sawo.ts`; huruf besar/kecil sama saja), terlama dulu, dibaca ulang setiap halaman dibuka.
- Tab **Lunas**: `jumlah` > 0 dan ≥ `jumlahEkspektasi`; nominal = `jumlah`. Selain itu tab **Belum**; nominal = sisa (`jumlahEkspektasi − jumlah`). Teks "udah tf"/"belum tf" tidak dipakai. Tab ini juga menampilkan total semua sisa.
- Accordion: hanya satu item terbuka. Isinya foto dari `buktiUrl`.
- Siapa pun bisa membukanya: hanya id, nama buah, tanggal, nominal, dan URL foto yang dikirim ke browser. Jangan menambah kolom tanpa sengaja.

---

## 5. Model Data

| Model | Dipakai oleh | Ada UI input? |
|---|---|---|
| `User` | auth, `Schedule.authorId` | register |
| `Schedule` | jadwal lampu | ya |
| `Transaksi` | semua fitur keuangan | ya |
| `JurnalAktivitas` | auto-import | **tidak** (isi langsung ke DB) |
| `CatatanPanen` | summary (HPP, BEP), HPP, saluran jual, insight, prediksi | **tidak** |
| `PrediksiPanen` | prediksi | **tidak** |
| `AsetKebun` | penyusutan di `hitungHPP` | **tidak** |
| `Saprodi`, `RiwayatSaprodi` | belum dipakai kode | tidak |

Data keuangan (`Transaksi` dan model kebun lain) **tidak punya `userId`**: semua user yang login melihat dan mengubah data yang sama. Hanya `Schedule` yang per-user.

---

## 6. Peta Ketergantungan (cek ini sebelum mengubah)

| Kalau mengubah… | Cek juga… |
|---|---|
| `authOptions` callback `jwt`/`session` | `session.user.id` di `schedule-actions.ts`, `next-auth.d.ts` |
| Redirect / matcher di `middleware.ts` | `AutoLogout`, `LoginForm` (redirect `/lamp-schedule`), semua `/api/*` |
| Rumus siklus jadwal | `addSchedule`, `updateSchedule`, `generateScheduleDates`, kolom panen +50/+55 di `ScheduleTable` |
| Tipe `Schedule` / `ScheduleTableProps` | `useSchedule`, `ScheduleTable`, `ScheduleForm`, `/jadwal-lampu` |
| `DATE_FORMAT` / locale dayjs | `ScheduleForm`, `ScheduleTable`, `/jadwal-lampu` |
| Skema Prisma `Transaksi` | `CreateTransaksiSchema`, `createTransaksi`/`updateTransaksi`, `autoImportDariJurnal`, serialisasi di `keuangan/page.tsx`, interface `Transaksi` di `transaksi/page.tsx` dan `TabelTransaksi.tsx`, jalankan `prisma db push` + `prisma generate` |
| Enum `KategoriTransaksi` | opsi di `FormTransaksi` **dan** `transaksi/page.tsx`, mapping auto-import, filter `"PUPUK"` di insight & prediksi |
| `CreateTransaksiSchema` | Dipakai **client** (`FormTransaksi`, zodResolver) **dan** server (`createTransaksi`, `updateTransaksi`) |
| Respon `GET /api/keuangan/transaksi` | `transaksi/page.tsx` membaca `result.data`, `result.total` |
| `getSummaryKeuangan` (bentuk return) | `keuangan/page.tsx` (metrik, grafik pie, tren 12 bulan), `laporan/page.tsx`, API summary |
| `getTransaksi` / `whereTransaksi` | API transaksi (daftar + `hanyaId`), dashboard (limit 10), laporan (limit 1000) |
| `deleteTransaksi` (bentuk `{success, message}`) | `TabelTransaksi.handleDelete` |
| Props `TabelTransaksi` | `transaksi/page.tsx` (paginasi server + `onEdit`), `keuangan/page.tsx` (hanya `data`, tanpa Aksi) |
| Props `FormTransaksi` | `transaksi/page.tsx` |
| `formatIDR` (di `MetrikKeuangan.tsx`, jangan tambah `"use client"` di file ini) | `transaksi/page.tsx`, `laporan/page.tsx`, `KalkulasiHPP`, komponen keuangan lain |
| Tema antd keuangan (`temaKeuangan.ts`) dan kelas `finance-ui` di `globals.css` | `/keuangan`, `/keuangan/transaksi`, modal `FormTransaksi` (memakai `rootClassName="finance-ui"` dan menimpa hover tombol utama dengan warna tipe) |
| Kunci `detailTeknis` jurnal | `autoImportDariJurnal` |
| Nilai `pembeli` di `CatatanPanen` | insight saluran jual (cari kata "pengepul"/"langsung") |
| Format spreadsheet impor / `xlsxTransaksi.ts` | `scripts/cek-impor-xlsx.ts` (perbarui file tiruan & assert), `ImporXlsx.tsx` (tipe `BarisPratinjau`) |
| Enum `KategoriTransaksi` (tambahan) | `OPSI_KATEGORI` dan daftar `TEBAKAN` di `xlsxTransaksi.ts` |
| Respon `/api/upload` (`{ url }`) | `FormTransaksi.handleUpload`, validasi `buktiUrl`, `urlFoto`, izin di `/api/foto/[id]` |

---

## 7. Titik Rawan & Perilaku Tidak Terduga (sudah ada sekarang)

Dicatat agar tidak dikira bug baru dan agar tidak "diperbaiki" setengah jalan.

1. ~~Filter rentang tanggal tidak berefek~~ — sudah diperbaiki: API dan `getTransaksi` membaca `startDate`/`endDate` (YYYY-MM-DD, awal–akhir hari menurut zona waktu server, sama seperti filter `bulan`).
2. ~~Edit transaksi dari dashboard tanpa `jumlahEkspektasi`~~ — sudah diperbaiki: serialisasi di `keuangan/page.tsx` kini menyertakan `jumlahEkspektasi`.
3. **Dua angka HPP berbeda:** dashboard (`getSummaryKeuangan`) tanpa penyusutan; laporan (`hitungHPP`) dengan penyusutan.
4. ~~Summary bar hanya menjumlah halaman yang tampil~~ — sudah diperbaiki: ringkasan dihitung server untuk semua data sesuai filter.
5. Opsi kategori saat filter "Semua Tipe" di `transaksi/page.tsx` tidak memuat `LAINNYA_MASUK` dan `LAINNYA_KELUAR`.
6. `pageSize` awal 10, setelah Reset menjadi 20.
7. `formatKategoriName` di `KalkulasiHPP` masih memakai `replace("_", " ")` (hanya underscore pertama); di tabel transaksi dan dashboard sudah `/_/g`.
8. ~~Server action keuangan tanpa cek sesi~~ — sudah diperbaiki: setiap fungsi yang diekspor di `src/actions/keuangan-actions.ts` memanggil `wajibLogin()` lebih dulu. **Fungsi baru di file itu wajib melakukan hal yang sama.**
9. **Kepemilikan jadwal:** `deleteSchedule` dan `updateSchedule` cek login tapi tidak cek `authorId`, sehingga user bisa menghapus/mengubah jadwal user lain bila tahu id-nya.
10. `updateSchedule` memakai `dayjs.utc` lalu `tz`, sedangkan `addSchedule` memakai `dayjs.tz` langsung. Hasilnya sama untuk input jam 12 siang dari UI; hati-hati bila format input berubah.
11. ~~Upload struk masih mock~~ — sudah diperbaiki: foto disimpan di tabel `FotoBukti` (§4.7).
12. Data keuangan dipakai bersama oleh semua user (§5).
13. `AutoLogout` dan `LogoutButton` memanggil `signOut` lalu `router.push` — ada redirect ganda, perilaku normal saat ini.
14. Transaksi hasil auto-import punya `jumlahEkspektasi = 0`; karena edit/hapus di-disable untuk `sumberAuto`, ini tidak bentrok dengan validasi ≥ 1.
15. Kolom `jumlahEkspektasi` baru ditambahkan di branch ini (belum di-commit): database harus di-`prisma db push` sebelum deploy.
16. Kolom `akun` (enum `AkunTransaksi`) juga baru: jalankan `npx prisma db push` (aditif, nullable). Laporan cetak belum menampilkan akun; saldo per akun hanya akurat bila transaksi lama sudah diisi akunnya.
17. ~~`/keuangan` & `/keuangan/laporan` membalas HTTP 500 saat render server~~ — sudah diperbaiki: `SkeletonLoading` dipakai sebagai fallback `<Suspense>` di server component, dan `Skeleton.Input`/`Skeleton.Button` (properti statis antd) bernilai `undefined` di sana. Kini bertanda `"use client"`. Komponen yang memakai `Komponen.SubKomponen` dari antd harus client component.
18. ~~Tanggal yang diketik di form transaksi diabaikan~~ — sudah diperbaiki: form memakai `@/config/dateConfig` (dayjs berbahasa Indonesia) agar "10 Januari 2001" bisa dibaca, dan Enter di kolom tanggal tidak lagi men-submit form.
19. `?bulan=` yang bukan `YYYY-MM` di dashboard/laporan jatuh ke bulan ini. Buku Transaksi membaca `startDate`/`endDate` dari URL langsung saat state dibuat (sebelumnya fetch pertama tanpa filter tanggal bisa menimpa hasil).
20. E2E Playwright ada di `e2e/` (lihat `e2e/README.md`). Data uji hanya di Januari 2001 dengan keterangan `[E2E]`; jangan isi bulan itu dengan data asli.

---

## 8. Checklist Sebelum Merge Improvement

- [ ] Login, register, logout, auto-redirect middleware masih jalan.
- [ ] Jadwal: tambah, edit, hapus; tanggal tidak bergeser 1 hari; kolom panen +50/+55.
- [ ] `/keuangan`: ganti bulan, metrik, grafik, insight, prediksi, tabel 10 terbaru (hanya baca, tanpa kolom Aksi).
- [ ] `/keuangan/transaksi`: filter tipe/kategori, paginasi, tambah, edit, hapus, upload struk.
- [ ] Transaksi auto-import tidak bisa diedit/dihapus.
- [ ] Auto-import dua kali berturut-turut → import kedua `imported: 0`.
- [ ] `/keuangan/laporan`: tampil dan bisa dicetak.
- [ ] Bila skema Prisma berubah: `prisma db push` + `prisma generate`, dan semua lokasi di §6 sudah disesuaikan.
- [ ] `npm run build` lolos (ESLint diabaikan saat build, jadi jalankan `npm run lint` terpisah).
