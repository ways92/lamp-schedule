import { prisma } from "@/lib/prisma";
import dayjs from "dayjs";

export interface HPPResult {
  hppPerKg: number;
  totalPengeluaran: number;
  totalPanenKg: number;
  breakdown: { label: string; jumlah: number; persenDariTotal: number }[];
  penyusutanBulanan: number;
}

export interface SaluranResult {
  saluran: string;
  totalKg: number;
  rataHarga: number;
  totalPendapatan: number;
}

export async function hitungHPP(bulan: string): Promise<HPPResult> {
  const start = dayjs(bulan).startOf("month").toDate();
  const end = dayjs(bulan).endOf("month").toDate();

  // 1. totalPanenKg
  const panenAggregation = await prisma.catatanPanen.aggregate({
    _sum: {
      totalKg: true,
    },
    where: {
      tanggal: {
        gte: start,
        lte: end,
      },
    },
  });
  const totalPanenKg = panenAggregation._sum.totalKg || 0;

  // 2. totalPengeluaran
  const pengeluaranAggregation = await prisma.transaksi.aggregate({
    _sum: {
      jumlah: true,
    },
    where: {
      tipe: "PENGELUARAN",
      tanggal: {
        gte: start,
        lte: end,
      },
    },
  });
  const totalPengeluaran = pengeluaranAggregation._sum.jumlah || 0;

  // 3. penyusutanBulanan
  const aset = await prisma.asetKebun.findMany();
  const penyusutanBulanan = aset.reduce((acc, curr) => {
    if (curr.umurEkonomiThn <= 0) return acc;
    return acc + curr.nilaiPerolehan / (curr.umurEkonomiThn * 12);
  }, 0);

  // 4. hppPerKg
  const hppPerKg = totalPanenKg > 0 ? (totalPengeluaran + penyusutanBulanan) / totalPanenKg : 0;

  // 5. breakdown
  const transaksi = await prisma.transaksi.findMany({
    where: {
      tipe: "PENGELUARAN",
      tanggal: {
        gte: start,
        lte: end,
      },
    },
  });

  const grouped: Record<string, number> = {};
  let totalPengeluaranBreakdown = 0;
  transaksi.forEach((t) => {
    grouped[t.kategori] = (grouped[t.kategori] || 0) + t.jumlah;
    totalPengeluaranBreakdown += t.jumlah;
  });

  const breakdown = Object.entries(grouped).map(([label, jumlah]) => ({
    label,
    jumlah,
    persenDariTotal: totalPengeluaranBreakdown > 0 ? (jumlah / totalPengeluaranBreakdown) * 100 : 0,
  }));

  return {
    hppPerKg,
    totalPengeluaran,
    totalPanenKg,
    breakdown,
    penyusutanBulanan,
  };
}

export function hitungBEP(hppPerKg: number, hargaJualPerKg: number): number {
  if (hargaJualPerKg - hppPerKg <= 0) return 0;
  return (hppPerKg / (hargaJualPerKg - hppPerKg)) * hargaJualPerKg;
}

export async function bandingkanSaluranJual(bulan: string): Promise<SaluranResult[]> {
  const start = dayjs(bulan).startOf("month").toDate();
  const end = dayjs(bulan).endOf("month").toDate();

  const panen = await prisma.catatanPanen.findMany({
    where: {
      tanggal: {
        gte: start,
        lte: end,
      },
    },
  });

  const grouped: Record<string, { totalKg: number; totalPendapatan: number; count: number }> = {};
  panen.forEach((p) => {
    const key = p.pembeli || "Lainnya";
    if (!grouped[key]) {
      grouped[key] = { totalKg: 0, totalPendapatan: 0, count: 0 };
    }
    grouped[key].totalKg += p.totalKg;
    grouped[key].totalPendapatan += p.totalKg * p.hargaPerKg;
    grouped[key].count += 1;
  });

  return Object.entries(grouped).map(([saluran, data]) => ({
    saluran,
    totalKg: data.totalKg,
    rataHarga: data.totalKg > 0 ? data.totalPendapatan / data.totalKg : 0,
    totalPendapatan: data.totalPendapatan,
  }));
}
