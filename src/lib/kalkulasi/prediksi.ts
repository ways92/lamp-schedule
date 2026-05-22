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

  // 1. Rata-rata harga jual 3 bulan terakhir dari CatatanPanen
  const panen = await prisma.catatanPanen.aggregate({
    _avg: {
      hargaPerKg: true,
    },
    where: {
      tanggal: {
        gte: start3MonthsAgo,
        lte: end1MonthAgo,
      },
    },
  });
  const avgHargaPerKg = panen._avg.hargaPerKg || 12000; // default 12,000 jika kosong

  // 2. Estimasi Pemasukan = PrediksiPanen bulan target * avgHargaPerKg
  const prediksiPanen = await prisma.prediksiPanen.aggregate({
    _sum: {
      estimasiKg: true,
    },
    where: {
      tanggal: {
        gte: startTarget,
        lte: endTarget,
      },
    },
  });
  const estimasiKg = prediksiPanen._sum.estimasiKg || 0;
  const estimasiPemasukan = estimasiKg * avgHargaPerKg;

  // 3. Estimasi Pengeluaran = total pengeluaran 3 bulan terakhir / 3
  const pengeluaranTotal = await prisma.transaksi.aggregate({
    _sum: {
      jumlah: true,
    },
    where: {
      tipe: "PENGELUARAN",
      tanggal: {
        gte: start3MonthsAgo,
        lte: end1MonthAgo,
      },
    },
  });
  const total3Bulan = pengeluaranTotal._sum.jumlah || 0;
  const estimasiPengeluaran = total3Bulan / 3;

  // 4. Estimasi Laba
  const estimasiLaba = estimasiPemasukan - estimasiPengeluaran;

  // 5. Jadwal Pupuk
  // Dapatkan rata-rata biaya pupuk per transaksi dari history
  const pupukHistory = await prisma.transaksi.aggregate({
    _avg: { jumlah: true },
    where: {
      tipe: "PENGELUARAN",
      kategori: "PUPUK",
      tanggal: {
        gte: start3MonthsAgo,
        lte: end1MonthAgo,
      },
    },
  });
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
