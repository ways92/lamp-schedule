import { prisma } from "@/lib/prisma";
import dayjs from "dayjs";

export interface PrediksiResult {
  estimasiPemasukan: number;
  estimasiPengeluaran: number;
  estimasiLaba: number;
  jadwalPupuk: { tanggal: string; estimasiBiaya: number }[];
}

export async function hitungPrediksi(bulanTarget: string): Promise<PrediksiResult> {
  // bulanTarget = "2025-06"
  const startTarget = dayjs(bulanTarget).startOf("month").toDate();
  const endTarget = dayjs(bulanTarget).endOf("month").toDate();

  // Ambil rata-rata 3 bulan sebelum bulanTarget
  const prev1 = dayjs(bulanTarget).subtract(1, "month");
  const prev3 = dayjs(bulanTarget).subtract(3, "month");

  const start3MonthsAgo = prev3.startOf("month").toDate();
  const end1MonthAgo = prev1.endOf("month").toDate();

  const rentang3Bulan = { gte: start3MonthsAgo, lte: end1MonthAgo };

  // Empat query dijalankan sekaligus (tiap query ke DB ~150 ms; berurutan = lambat)
  const [panen, prediksiPanen, pengeluaranTotal, pupukHistory] = await Promise.all([
    // 1. Rata-rata harga jual 3 bulan terakhir dari CatatanPanen
    prisma.catatanPanen.aggregate({ _avg: { hargaPerKg: true }, where: { tanggal: rentang3Bulan } }),
    // 2. Estimasi panen bulan target
    prisma.prediksiPanen.aggregate({ _sum: { estimasiKg: true }, where: { tanggal: { gte: startTarget, lte: endTarget } } }),
    // 3. Total pengeluaran 3 bulan terakhir
    prisma.transaksi.aggregate({ _sum: { jumlah: true }, where: { tipe: "PENGELUARAN", tanggal: rentang3Bulan } }),
    // 5. Rata-rata biaya pupuk per transaksi
    prisma.transaksi.aggregate({ _avg: { jumlah: true }, where: { tipe: "PENGELUARAN", kategori: "PUPUK", tanggal: rentang3Bulan } }),
  ]);

  const avgHargaPerKg = panen._avg.hargaPerKg || 12000; // default 12,000 jika kosong

  // 2. Estimasi Pemasukan = PrediksiPanen bulan target * avgHargaPerKg
  const estimasiKg = prediksiPanen._sum.estimasiKg || 0;
  const estimasiPemasukan = estimasiKg * avgHargaPerKg;

  // 3. Estimasi Pengeluaran = total pengeluaran 3 bulan terakhir / 3
  const total3Bulan = pengeluaranTotal._sum.jumlah || 0;
  const estimasiPengeluaran = total3Bulan / 3;

  // 4. Estimasi Laba
  const estimasiLaba = estimasiPemasukan - estimasiPengeluaran;

  // 5. Jadwal Pupuk
  const estimasiBiayaPupuk = pupukHistory._avg.jumlah || 1500000; // default Rp 1.5jt

  // Jadwalkan pupuk pada tanggal 10 dan 24 bulan depan
  const jadwalPupuk = [
    {
      tanggal: dayjs(bulanTarget).date(10).format("YYYY-MM-DD"),
      estimasiBiaya: estimasiBiayaPupuk,
    },
    {
      tanggal: dayjs(bulanTarget).date(24).format("YYYY-MM-DD"),
      estimasiBiaya: estimasiBiayaPupuk,
    },
  ];

  return {
    estimasiPemasukan,
    estimasiPengeluaran,
    estimasiLaba,
    jadwalPupuk,
  };
}
