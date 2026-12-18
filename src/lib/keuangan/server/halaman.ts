// Data siap pakai untuk halaman Keuangan Kebun dan Laporan cetak (khusus server).
// Tidak memeriksa login: pemanggil (server action) yang wajib memeriksa.
import dayjs from "dayjs";
import "dayjs/locale/id";
import { TipeTransaksi } from "@prisma/client";
import { ringkasanBulan, trenLaba } from "./ringkasan";
import { daftarTransaksi } from "./transaksi";
import { generateInsight } from "@/lib/keuangan/kalkulasi/insight";
import { hitungPrediksi } from "@/lib/keuangan/kalkulasi/prediksi";
import { hitungHPP, bandingkanSaluranJual } from "@/lib/keuangan/kalkulasi/hpp";

const namaBulanId = (bulan: string, format: string) => dayjs(bulan).locale("id").format(format);

export async function dataDashboard(bulan: string) {
  // Strip berakhir di bulan sekarang dan bisa digeser 24 bulan ke belakang.
  // Bulan aktif di luar rentang itu (mis. dibuka dari link lama) jadi ujung strip agar tetap terlihat.
  const bulanIni = dayjs().format("YYYY-MM");
  const batasAwal = dayjs().subtract(24, "month").format("YYYY-MM");
  const ujungStrip = bulan >= batasAwal && bulan <= bulanIni ? bulanIni : bulan;

  // Semua data diambil sekaligus; tren cukup satu query. +1 bulan di depan untuk "bulan lalu" kolom pertama.
  const [summary, insights, prediksi, transaksiRes, tren] = await Promise.all([
    ringkasanBulan(bulan),
    generateInsight(bulan),
    hitungPrediksi(bulan),
    daftarTransaksi({ bulan, limit: 10 }),
    trenLaba(ujungStrip, 26),
  ]);

  const trenBulanLalu = tren[tren.findIndex((t) => t.bulan === bulan) - 1];

  // Hanya data polos (tanpa Date/class) agar bisa dikirim ke Client Components
  return {
    namaBulan: namaBulanId(bulan, "MMMM YYYY"),
    namaBulanLalu: namaBulanId(trenBulanLalu.bulan, "MMMM"),
    summary: {
      totalPemasukan: summary.totalPemasukan,
      totalPengeluaran: summary.totalPengeluaran,
      labaBersih: summary.labaBersih,
      marginPersen: summary.marginPersen,
      hppPerKg: summary.hppPerKg,
    },
    breakdown: summary.breakdown,
    bulanLalu: { totalPemasukan: trenBulanLalu.pemasukan, totalPengeluaran: trenBulanLalu.pengeluaran, labaBersih: trenBulanLalu.laba },
    trendData: tren.slice(1).map((t) => ({
      key: t.bulan,
      bulan: namaBulanId(t.bulan, "MMM"),
      laba: t.laba,
      adaCatatan: t.pemasukan > 0 || t.pengeluaran > 0,
    })),
    insights: insights.map((ins) => ({ tipe: ins.tipe, judul: ins.judul, deskripsi: ins.deskripsi })),
    prediksi: {
      estimasiPemasukan: prediksi.estimasiPemasukan,
      estimasiPengeluaran: prediksi.estimasiPengeluaran,
      estimasiLaba: prediksi.estimasiLaba,
      jadwalPupuk: prediksi.jadwalPupuk,
    },
    transaksi: transaksiRes.data.map((tx) => ({
      id: tx.id,
      tanggal: tx.tanggal.toISOString(),
      tipe: tx.tipe,
      kategori: tx.kategori,
      jumlahEkspektasi: tx.jumlahEkspektasi,
      akun: tx.akun,
      jumlah: tx.jumlah,
      keterangan: tx.keterangan,
      buktiUrl: tx.buktiUrl,
      sumberAuto: tx.sumberAuto,
    })),
  };
}

// Baris transaksi + saldo kumulatif per tipe
const denganKumulatif = <T extends { jumlah: number }>(rows: T[]) => {
  let jalan = 0;
  return rows.map((r) => ({ ...r, kumulatif: (jalan += r.jumlah) }));
};

export async function dataLaporan(bulan: string) {
  const [summary, hpp, saluran, transaksiRes] = await Promise.all([
    ringkasanBulan(bulan),
    hitungHPP(bulan),
    bandingkanSaluranJual(bulan),
    daftarTransaksi({ bulan, limit: 1000 }),
  ]);

  // daftarTransaksi mengurutkan terbaru dulu; laporan dibaca kronologis
  const kronologis = [...transaksiRes.data].reverse();
  return {
    namaBulan: namaBulanId(bulan, "MMMM YYYY"),
    summary,
    hpp,
    saluran,
    pemasukanList: denganKumulatif(kronologis.filter((t) => t.tipe === TipeTransaksi.PEMASUKAN)),
    pengeluaranList: denganKumulatif(kronologis.filter((t) => t.tipe === TipeTransaksi.PENGELUARAN)),
    rugi: summary.labaBersih < 0,
    porsiKeluar:
      summary.totalPemasukan > 0
        ? Math.min((summary.totalPengeluaran / summary.totalPemasukan) * 100, 100)
        : summary.totalPengeluaran > 0 ? 100 : 0,
    totalBeban: hpp.totalPengeluaran + hpp.penyusutanBulanan,
  };
}

export type BarisLaporan = Awaited<ReturnType<typeof dataLaporan>>["pemasukanList"][number];
