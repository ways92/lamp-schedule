import React, { Suspense } from "react";
import dayjs from "dayjs";
import "dayjs/locale/id";
import { ConfigProvider } from "antd";
import idID from "antd/es/locale/id_ID";
import { getSummaryKeuangan, getTransaksi, getTrenLaba } from "@/actions/keuangan-actions";
import { generateInsight } from "@/lib/keuangan/kalkulasi/insight";
import { hitungPrediksi } from "@/lib/keuangan/kalkulasi/prediksi";
import HeaderKeuangan from "@/components/keuangan/HeaderKeuangan";
import MetrikKeuangan from "@/components/keuangan/MetrikKeuangan";
import GrafikPengeluaran from "@/components/keuangan/GrafikPengeluaran";
import GrafikTrenLaba from "@/components/keuangan/GrafikTrenLaba";
import PanelInsight from "@/components/keuangan/PanelInsight";
import PanelPrediksi from "@/components/keuangan/PanelPrediksi";
import TabelTransaksi from "@/components/keuangan/TabelTransaksi";
import SkeletonLoading from "@/components/ui/SkeletonLoading";
import { temaKeuangan } from "@/components/keuangan/temaKeuangan";
import Link from "next/link";

interface PageProps {
  searchParams: Promise<{ bulan?: string }>;
}

export default async function KeuanganDashboardPage({ searchParams }: PageProps) {
  const params = await searchParams;
  // ?bulan= yang tidak berformat YYYY-MM (mis. diketik manual) jatuh ke bulan ini, bukan error 500
  const activeBulan = /^\d{4}-(0[1-9]|1[0-2])$/.test(params.bulan ?? "") ? params.bulan! : dayjs().format("YYYY-MM");

  // Strip berakhir di bulan sekarang dan bisa digeser 24 bulan ke belakang.
  // Bulan aktif di luar rentang itu (mis. dibuka dari link lama) jadi ujung strip agar tetap terlihat.
  const bulanIni = dayjs().format("YYYY-MM");
  const batasAwal = dayjs().subtract(24, "month").format("YYYY-MM");
  const ujungStrip = activeBulan >= batasAwal && activeBulan <= bulanIni ? bulanIni : activeBulan;

  // Semua data diambil sekaligus; tren cukup satu query. +1 bulan di depan untuk "bulan lalu" kolom pertama.
  const [summary, insights, prediksi, transaksiRes, tren] = await Promise.all([
    getSummaryKeuangan(activeBulan),
    generateInsight(activeBulan),
    hitungPrediksi(activeBulan),
    getTransaksi({ bulan: activeBulan, limit: 10 }),
    getTrenLaba(ujungStrip, 26),
  ]);

  const trendData = tren.slice(1).map((t) => ({
    key: t.bulan,
    bulan: dayjs(t.bulan).locale("id").format("MMM"),
    laba: t.laba,
    adaCatatan: t.pemasukan > 0 || t.pengeluaran > 0,
  }));

  const trenBulanLalu = tren[tren.findIndex((t) => t.bulan === activeBulan) - 1];
  const bulanLalu = { totalPemasukan: trenBulanLalu.pemasukan, totalPengeluaran: trenBulanLalu.pengeluaran, labaBersih: trenBulanLalu.laba };
  const namaBulan = dayjs(activeBulan).locale("id").format("MMMM YYYY");
  const namaBulanLalu = dayjs(trenBulanLalu.bulan).locale("id").format("MMMM");

  // Serialisasi data untuk Client Components
  const serializedSummary = {
    totalPemasukan: summary.totalPemasukan,
    totalPengeluaran: summary.totalPengeluaran,
    labaBersih: summary.labaBersih,
    marginPersen: summary.marginPersen,
    hppPerKg: summary.hppPerKg,
  };

  const serializedInsights = insights.map((ins) => ({
    tipe: ins.tipe,
    judul: ins.judul,
    deskripsi: ins.deskripsi,
  }));

  const serializedPrediksi = {
    estimasiPemasukan: prediksi.estimasiPemasukan,
    estimasiPengeluaran: prediksi.estimasiPengeluaran,
    estimasiLaba: prediksi.estimasiLaba,
    jadwalPupuk: prediksi.jadwalPupuk,
  };

  const serializedTransaksi = transaksiRes.data.map((tx) => ({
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
  }));

  return (
    <div className="finance-ui min-h-screen bg-[#f4f1ec] text-stone-900">
      <ConfigProvider
        locale={idID}
        theme={temaKeuangan}
      >
        <Suspense fallback={<SkeletonLoading />}>
          <main className="px-3 py-4 sm:p-6 md:p-8 max-w-6xl mx-auto space-y-5 sm:space-y-6">
            <HeaderKeuangan bulan={activeBulan} />

            <MetrikKeuangan
              summary={serializedSummary}
              bulanLalu={bulanLalu}
              namaBulan={namaBulan}
              namaBulanLalu={namaBulanLalu}
            />

            <GrafikTrenLaba data={trendData} aktif={activeBulan} />

            <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
              <div className="lg:col-span-3">
                <GrafikPengeluaran data={summary.breakdown} />
              </div>
              <div className="lg:col-span-2 flex [&>section]:flex-1">
                <PanelPrediksi prediksi={serializedPrediksi} namaBulan={namaBulan} />
              </div>
            </div>

            <section className="anim-rise rounded-3xl bg-white border border-stone-200 p-5 sm:p-6" style={{ ["--d" as string]: "300ms" }}>
              <h3 className="m-0 mb-4 text-base font-bold text-stone-900">Catatan bulan ini</h3>
              <PanelInsight insights={serializedInsights} />
            </section>

            <section className="anim-rise rounded-3xl bg-white border border-stone-200 p-3 sm:p-6" style={{ ["--d" as string]: "360ms" }}>
              <div className="flex flex-wrap justify-between items-baseline gap-x-3 gap-y-1 mb-4 px-2 pt-2 sm:p-0">
                <div>
                  <h3 className="text-base font-bold text-stone-900 m-0">Transaksi terbaru</h3>
                  <p className="text-stone-500 text-xs m-0">10 catatan terakhir di {namaBulan}.</p>
                </div>
                <Link href="/keuangan/transaksi" className="rounded-full px-3 py-1.5 -mr-3 text-pink-700 font-semibold text-sm transition-colors hover:bg-pink-700 hover:text-white">
                  Lihat semua →
                </Link>
              </div>
              <TabelTransaksi data={serializedTransaksi} />
            </section>
          </main>
        </Suspense>
      </ConfigProvider>
    </div>
  );
}
