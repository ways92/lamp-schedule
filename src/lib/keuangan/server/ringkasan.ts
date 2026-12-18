// Ringkasan & tren per bulan (khusus server). Tidak memeriksa login: pemanggil yang wajib memeriksa.
import dayjs from "dayjs";
import { TipeTransaksi } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export async function ringkasanBulan(bulan: string) {
  try {
    const start = dayjs(bulan).startOf("month").toDate();
    const end = dayjs(bulan).endOf("month").toDate();

    // dua query sekaligus: tiap query ke DB ~150 ms, jadi jangan menunggu satu per satu
    const [transaksi, panen] = await Promise.all([
      prisma.transaksi.findMany({
        where: { tanggal: { gte: start, lte: end } },
        select: { tipe: true, kategori: true, jumlah: true },
      }),
      prisma.catatanPanen.findMany({
        where: { tanggal: { gte: start, lte: end } },
        select: { totalKg: true, hargaPerKg: true },
      }),
    ]);

    let totalPemasukan = 0;
    let totalPengeluaran = 0;
    const categoryTotals: Record<string, number> = {};
    for (const t of transaksi) {
      if (t.tipe === TipeTransaksi.PEMASUKAN) {
        totalPemasukan += t.jumlah;
      } else {
        totalPengeluaran += t.jumlah;
        categoryTotals[t.kategori] = (categoryTotals[t.kategori] || 0) + t.jumlah;
      }
    }

    const labaBersih = totalPemasukan - totalPengeluaran;
    const marginPersen = totalPemasukan > 0 ? (labaBersih / totalPemasukan) * 100 : 0;

    const totalKg = panen.reduce((acc, curr) => acc + curr.totalKg, 0);
    const totalNilaiJual = panen.reduce((acc, curr) => acc + curr.totalKg * curr.hargaPerKg, 0);
    const hargaJualRataRata = totalKg > 0 ? totalNilaiJual / totalKg : 0;

    return {
      totalPemasukan,
      totalPengeluaran,
      labaBersih,
      marginPersen,
      hppPerKg: totalKg > 0 ? totalPengeluaran / totalKg : 0,
      bepKg: hargaJualRataRata > 0 ? totalPengeluaran / hargaJualRataRata : 0,
      breakdown: Object.entries(categoryTotals).map(([kategori, jumlah]) => ({ kategori, jumlah })),
    };
  } catch (error) {
    throw new Error(`Gagal mengambil ringkasan keuangan: ${(error as Error).message}`);
  }
}

/** Total masuk, keluar, dan laba per bulan untuk `jumlahBulan` bulan yang berakhir di `bulanAkhir` (YYYY-MM), dengan satu query. */
export async function trenLaba(bulanAkhir: string, jumlahBulan = 12) {
  const bulanList = Array.from({ length: jumlahBulan }, (_, i) =>
    dayjs(bulanAkhir).subtract(jumlahBulan - 1 - i, "month").format("YYYY-MM"),
  );
  const transaksi = await prisma.transaksi.findMany({
    where: {
      tanggal: { gte: dayjs(bulanList[0]).startOf("month").toDate(), lte: dayjs(bulanAkhir).endOf("month").toDate() },
    },
    select: { tanggal: true, tipe: true, jumlah: true },
  });

  // dikelompokkan dengan dayjs (zona waktu server), sama seperti batas bulan di ringkasanBulan
  const perBulan = new Map(bulanList.map((b) => [b, { pemasukan: 0, pengeluaran: 0 }]));
  for (const t of transaksi) {
    const total = perBulan.get(dayjs(t.tanggal).format("YYYY-MM"));
    if (!total) continue;
    if (t.tipe === TipeTransaksi.PEMASUKAN) total.pemasukan += t.jumlah;
    else total.pengeluaran += t.jumlah;
  }
  return bulanList.map((bulan) => {
    const { pemasukan, pengeluaran } = perBulan.get(bulan)!;
    return { bulan, pemasukan, pengeluaran, laba: pemasukan - pengeluaran };
  });
}
