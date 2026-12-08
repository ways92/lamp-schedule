import { prisma } from "@/lib/prisma";
import dayjs from "dayjs";

export interface Insight {
  tipe: "warning" | "info" | "success";
  judul: string;
  deskripsi: string;
}

export async function generateInsight(bulan: string): Promise<Insight[]> {
  const insights: Insight[] = [];
  const currentStart = dayjs(bulan).startOf("month").toDate();
  const currentEnd = dayjs(bulan).endOf("month").toDate();

  const prev1Start = dayjs(bulan).subtract(1, "month").startOf("month").toDate();
  const prev1End = dayjs(bulan).subtract(1, "month").endOf("month").toDate();

  const prev2Start = dayjs(bulan).subtract(2, "month").startOf("month").toDate();
  const prev2End = dayjs(bulan).subtract(2, "month").endOf("month").toDate();

  // Semua query dijalankan sekaligus (tiap query ke DB ~150 ms; berurutan = lambat)
  const [currentPupuk, prev1Pupuk, prev2Pupuk, totalPemasukanAgg, totalPengeluaranAgg, panen] = await Promise.all([
    prisma.transaksi.aggregate({
      _sum: { jumlah: true },
      where: { tipe: "PENGELUARAN", kategori: "PUPUK", tanggal: { gte: currentStart, lte: currentEnd } },
    }),
    prisma.transaksi.aggregate({
      _sum: { jumlah: true },
      where: { tipe: "PENGELUARAN", kategori: "PUPUK", tanggal: { gte: prev1Start, lte: prev1End } },
    }),
    prisma.transaksi.aggregate({
      _sum: { jumlah: true },
      where: { tipe: "PENGELUARAN", kategori: "PUPUK", tanggal: { gte: prev2Start, lte: prev2End } },
    }),
    prisma.transaksi.aggregate({
      _sum: { jumlah: true },
      where: { tipe: "PEMASUKAN", tanggal: { gte: currentStart, lte: currentEnd } },
    }),
    prisma.transaksi.aggregate({
      _sum: { jumlah: true },
      where: { tipe: "PENGELUARAN", tanggal: { gte: currentStart, lte: currentEnd } },
    }),
    prisma.catatanPanen.findMany({
      where: { tanggal: { gte: currentStart, lte: currentEnd } },
      select: { totalKg: true, hargaPerKg: true, pembeli: true },
    }),
  ]);

  // 1. Biaya PUPUK
  const curPupukVal = currentPupuk._sum.jumlah || 0;
  const p1PupukVal = prev1Pupuk._sum.jumlah || 0;
  const p2PupukVal = prev2Pupuk._sum.jumlah || 0;
  const avgPrevPupuk = (p1PupukVal + p2PupukVal) / 2;

  if (avgPrevPupuk > 0 && curPupukVal > avgPrevPupuk * 1.2) {
    const kenaikan = ((curPupukVal - avgPrevPupuk) / avgPrevPupuk) * 100;
    insights.push({
      tipe: "warning",
      judul: "Biaya Pupuk Meningkat",
      deskripsi: `Biaya pupuk naik ${kenaikan.toFixed(1)}% dibandingkan rata-rata 2 bulan lalu.`,
    });
  }

  // 2. Margin
  const totalPemasukan = totalPemasukanAgg._sum.jumlah || 0;
  const totalPengeluaran = totalPengeluaranAgg._sum.jumlah || 0;
  const laba = totalPemasukan - totalPengeluaran;
  const margin = totalPemasukan > 0 ? (laba / totalPemasukan) * 100 : 0;

  if (margin > 50) {
    insights.push({
      tipe: "success",
      judul: "Margin Bulan Ini Sehat",
      deskripsi: `Margin keuntungan bersih mencapai ${margin.toFixed(1)}%. Bagus, teruskan efisiensi!`,
    });
  } else if (margin < 20 && totalPemasukan > 0) {
    insights.push({
      tipe: "warning",
      judul: "Margin Tipis, Periksa Struktur Biaya",
      deskripsi: `Margin keuntungan bersih hanya ${margin.toFixed(1)}%. Periksa kembali rincian biaya pengeluaran Anda.`,
    });
  }

  // 3. Saluran Jual
  let totalKgPengepul = 0;
  let totalIdrPengepul = 0;
  let totalKgLangsung = 0;
  let totalIdrLangsung = 0;

  panen.forEach((p) => {
    const pembeliLower = p.pembeli.toLowerCase();
    if (pembeliLower.includes("pengepul")) {
      totalKgPengepul += p.totalKg;
      totalIdrPengepul += p.totalKg * p.hargaPerKg;
    } else if (pembeliLower.includes("langsung")) {
      totalKgLangsung += p.totalKg;
      totalIdrLangsung += p.totalKg * p.hargaPerKg;
    }
  });

  const avgPengepul = totalKgPengepul > 0 ? totalIdrPengepul / totalKgPengepul : 0;
  const avgLangsung = totalKgLangsung > 0 ? totalIdrLangsung / totalKgLangsung : 0;

  if (avgPengepul > 0 && avgLangsung > 0) {
    if (avgLangsung > avgPengepul) {
      const diff = ((avgLangsung - avgPengepul) / avgPengepul) * 100;
      insights.push({
        tipe: "info",
        judul: "Saluran Langsung Lebih Menguntungkan",
        deskripsi: `Saluran penjualan langsung ${diff.toFixed(1)}% lebih menguntungkan dibanding pengepul (rata-rata Rp ${avgLangsung.toFixed(0)}/kg vs Rp ${avgPengepul.toFixed(0)}/kg).`,
      });
    } else {
      const diff = ((avgPengepul - avgLangsung) / avgLangsung) * 100;
      insights.push({
        tipe: "info",
        judul: "Saluran Pengepul Lebih Menguntungkan",
        deskripsi: `Saluran penjualan pengepul ${diff.toFixed(1)}% lebih menguntungkan dibanding langsung (rata-rata Rp ${avgPengepul.toFixed(0)}/kg vs Rp ${avgLangsung.toFixed(0)}/kg).`,
      });
    }
  }

  // Jika tidak ada data insight, beri info default
  if (insights.length === 0) {
    insights.push({
      tipe: "info",
      judul: "Keuangan Stabil",
      deskripsi: "Belum ada anomali atau pola signifikan pada transaksi bulan ini.",
    });
  }

  return insights;
}
