// Self-check parser impor Excel. Jalankan: npx tsx scripts/cek-impor-xlsx.ts
import assert from "node:assert/strict";
import ExcelJS from "exceljs";
import { bacaXlsxTransaksi, parseRupiah, parseTanggal, tebakKategori, tulisXlsxTransaksi, kunciTransaksi } from "../src/lib/keuangan/impor/xlsxTransaksi";

async function main() {
  // parseRupiah
  assert.equal(parseRupiah("Rp 1,485,000.00"), 1485000);
  assert.equal(parseRupiah("Rp 44,942,000"), 44942000);
  assert.equal(parseRupiah("1.485.000"), 1485000);
  assert.equal(parseRupiah("Rp 1.485.000,50"), 1485000.5);
  assert.equal(parseRupiah("41,4"), 41.4);
  assert.equal(parseRupiah("Rp 0"), 0);
  assert.equal(parseRupiah(175000), 175000);
  assert.equal(parseRupiah(""), null);

  // parseTanggal
  assert.equal(parseTanggal(new Date(Date.UTC(2026, 8, 3))), "2026-09-03");
  assert.equal(parseTanggal("September 3, 2026"), "2026-09-03");
  assert.equal(parseTanggal("05/10/2026"), "2026-10-05");
  assert.equal(parseTanggal(46268), "2026-09-03"); // nomor seri Excel

  assert.equal(tebakKategori("npk cair 5L - 100k", "PENGELUARAN"), "PUPUK");
  assert.equal(tebakKategori("unduh naga", "PEMASUKAN"), "PENJUALAN_BUAH");
  assert.equal(tebakKategori("utang ways", "PENGELUARAN"), "LAINNYA_KELUAR");

  // File tiruan sesuai format spreadsheet "Totalan"
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Sheet1");
  ws.addRow(["TIPE", "MASUK", "KELUAR", "SISA SALDO (yg dipegang)"]);
  ws.addRow(["Tunai (Cash)", "Rp 17,967,000", "Rp 14,695,000", "Rp 3,272,000"]);
  ws.addRow([]);
  ws.addRow([]);
  ws.addRow([]);
  ws.addRow(["Tanggal", "Deskripsi", "Jumlah", "Kategori", "Balance Expected (Catatan)", "Balance Actual (Bank/Kas)", "Selisih (Variance)", "Note"]); // baris 6
  ws.addRow([null, "Saldo awal debit", null, "IN DEBIT", "Rp 44,942,000", "Rp 44,942,000", "Rp 0"]); // 7: tanpa tanggal
  ws.addRow([new Date(Date.UTC(2026, 8, 3)), "unduh naga", null, "IN DEBIT", "Rp 11,214,000", "Rp 8,214,000", "Rp 3,000,000", "kurang 3jt"]); // 8
  ws.addRow([new Date(Date.UTC(2026, 9, 6)), "insek preza - 175k", null, "OUT CASH", 175000, { formula: "E9", result: 175000 }, 0]); // 9
  ws.addRow([null, "npk cair 5L - 100k", null, "OUT CASH", "Rp 100,000", "Rp 100,000", "Rp 0"]); // 10: merge -> 2026-10-06
  ws.mergeCells("A9:A10");
  ws.addRow([new Date(Date.UTC(2026, 9, 7)), "unduh sawo", 136, "IN DEBIT", "Rp 1,496,000", "Rp 0", "Rp 1,496,000", "belum tf"]); // 11
  ws.addRow([]); // baris kosong dilewati
  ws.addRow([null, "", null, "", null, null]);

  const buf = (await wb.xlsx.writeBuffer()) as ArrayBuffer;
  const rows = await bacaXlsxTransaksi(buf);

  assert.equal(rows.length, 5);
  assert.deepEqual(rows.map((r) => r.baris), [7, 8, 9, 10, 11]);
  assert.equal(rows[0].masalah, "Tanggal kosong");
  assert.equal(rows[1].tanggal, "2026-09-03");
  assert.equal(rows[1].tipe, "PEMASUKAN");
  assert.equal(rows[1].akun, "DEBIT");
  assert.equal(rows[1].jumlahEkspektasi, 11214000);
  assert.equal(rows[1].jumlah, 8214000);
  assert.equal(rows[1].keterangan, "unduh naga · kurang 3jt");
  assert.equal(rows[1].kategori, "PENJUALAN_BUAH");
  assert.equal(rows[2].kategori, "PESTISIDA");
  assert.equal(rows[2].jumlah, 175000); // dari hasil rumus
  assert.equal(rows[3].tanggal, "2026-10-06"); // tanggal merge diteruskan
  assert.equal(rows[3].kategori, "PUPUK");
  assert.equal(rows[3].tipe, "PENGELUARAN");
  assert.equal(rows[4].jumlah, 0);
  assert.equal(rows[4].masalah, null);

  // Sheet lama: pengeluaran ditulis minus, kategori hanya IN/OUT
  const wbLama = new ExcelJS.Workbook();
  const lama = wbLama.addWorksheet("februari-april 2026");
  lama.addRow(["Tanggal", "Deskripsi", "Jumlah", "Kategori", "Balance Expected (Catatan)", "Balance Actual (Bank/Kas)", "Selisih (Variance)", "Note"]);
  const tglLama = new Date(Date.UTC(2026, 1, 16));
  lama.addRow([tglLama, "celana kerja lek no", 3, "OUT", -85000, -85000]); // 2
  lama.addRow([tglLama, "upah liga", null, "OUT", "-Rp 100,000", "Rp 0"]); // 3: belum dibayar
  lama.addRow([tglLama, "unduh naga", null, "IN", -5000, -5000]); // 4: uang masuk minus tetap ditolak
  lama.addRow([tglLama, null, null, "IN", null, null]); // 5: baris siap isi dilewati
  const hasilLama = await bacaXlsxTransaksi((await wbLama.xlsx.writeBuffer()) as ArrayBuffer);
  assert.deepEqual(
    hasilLama.map((r) => [r.baris, r.tipe, r.jumlahEkspektasi, r.jumlah, r.masalah]),
    [
      [2, "PENGELUARAN", 85000, 85000, null],
      [3, "PENGELUARAN", 100000, 0, null],
      [4, "PEMASUKAN", -5000, -5000, "Uang masuk tidak boleh minus"],
    ],
  );

  // Pulang-pergi: ekspor -> impor harus menghasilkan data yang sama (termasuk kategori kebun & kunci anti-dobel)
  const asli = [
    { tanggal: new Date("2026-09-03T12:00:00Z"), tipe: "PEMASUKAN" as const, kategori: "PENJUALAN_BIBIT" as const, akun: "DEBIT" as const, jumlahEkspektasi: 11214000, jumlah: 8214000, keterangan: "bibit naga merah" },
    { tanggal: new Date("2026-10-06T05:30:00Z"), tipe: "PENGELUARAN" as const, kategori: "ALAT" as const, akun: "CASH" as const, jumlahEkspektasi: 175000, jumlah: 175000, keterangan: "insek preza" },
    { tanggal: new Date("2026-10-07T12:00:00Z"), tipe: "PENGELUARAN" as const, kategori: "LAINNYA_KELUAR" as const, akun: null, jumlahEkspektasi: 5000000, jumlah: 0, keterangan: null },
  ];
  const balik = await bacaXlsxTransaksi(await tulisXlsxTransaksi(asli));
  assert.equal(balik.length, asli.length);
  balik.forEach((b, i) => {
    const a = asli[i];
    const tgl = a.tanggal.toISOString().slice(0, 10);
    assert.equal(b.tanggal, tgl);
    assert.equal(b.tipe, a.tipe);
    assert.equal(b.akun, a.akun, "akun ikut kembali (IN DEBIT / OUT CASH / OUT tanpa akun)");
    assert.equal(b.kategori, a.kategori, "kategori kebun dari kolom, bukan tebakan"); // "insek" akan ditebak PESTISIDA
    assert.equal(b.jumlahEkspektasi, a.jumlahEkspektasi);
    assert.equal(b.jumlah, a.jumlah);
    assert.equal(b.keterangan, a.keterangan ?? "");
    assert.equal(kunciTransaksi({ ...b, tanggal: b.tanggal!, tipe: b.tipe! }), kunciTransaksi({ ...a, tanggal: tgl }));
  });
  assert.equal((await bacaXlsxTransaksi(await tulisXlsxTransaksi([]))).length, 0);

  // Ringkasan per akun di A1:D4 (nilai hasil rumus)
  const wbE = new ExcelJS.Workbook();
  await wbE.xlsx.load(await tulisXlsxTransaksi(asli));
  const hasilSel = (a: string) => { const v = wbE.worksheets[0].getCell(a).value as { result?: number } | number; return typeof v === "number" ? v : v?.result; };
  assert.equal(hasilSel("B3"), 8214000); // IN DEBIT
  assert.equal(hasilSel("C2"), 175000); // OUT CASH
  assert.equal(hasilSel("D4"), 8214000 - 175000); // gabungan (transaksi tanpa akun tidak dihitung)
  assert.equal(hasilSel("K3"), 8214000 - 175000 - 0); // total aktual semua transaksi

  console.log("OK: semua cek impor xlsx lolos");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
