import React, { Suspense } from "react";
import dayjs from "dayjs";
import "dayjs/locale/id";
import { ConfigProvider } from "antd";
import idID from "antd/es/locale/id_ID";
import { getSummaryKeuangan, getTransaksi } from "@/lib/actions/keuangan";
import { generateInsight } from "@/lib/kalkulasi/insight";
import { hitungPrediksi } from "@/lib/kalkulasi/prediksi";
import HeaderKeuangan from "@/components/keuangan/HeaderKeuangan";
import MetrikKeuangan from "@/components/keuangan/MetrikKeuangan";
import GrafikPengeluaran from "@/components/keuangan/GrafikPengeluaran";
import GrafikTrenLaba from "@/components/keuangan/GrafikTrenLaba";
import PanelInsight from "@/components/keuangan/PanelInsight";
import PanelPrediksi from "@/components/keuangan/PanelPrediksi";
import TabelTransaksi from "@/components/keuangan/TabelTransaksi";
import SkeletonLoading from "@/components/SkeletonLoading";
import { temaKeuangan } from "@/components/keuangan/temaKeuangan";
import Link from "next/link";

interface PageProps {
  searchParams: Promise<{ bulan?: string }>;
}

export default async function KeuanganDashboardPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const activeBulan = params.bulan || dayjs().format("YYYY-MM");

  // Fetch all required data in parallel on the server
  const [summary, insights, prediksi, transaksiRes] = await Promise.all([
    getSummaryKeuangan(activeBulan),
    generateInsight(activeBulan),
    hitungPrediksi(activeBulan),
    getTransaksi({ bulan: activeBulan, limit: 10 }),
  ]);

  // Hitung tren laba bersih 12 bulan terakhir secara paralel untuk performa maksimal
  const trendMonths = Array.from({ length: 12 }, (_, i) =>
    dayjs(activeBulan).subtract(11 - i, "month").format("YYYY-MM")
  );

  const trendSummaries = await Promise.all(
    trendMonths.map((m) => getSummaryKeuangan(m))
  );

  const trendData = trendMonths.map((m, idx) => ({
    key: m,
    bulan: dayjs(m).locale("id").format("MMM"),
    laba: trendSummaries[idx].labaBersih,
  }));

  // trendMonths[10] = bulan sebelum bulan aktif
  const bulanLalu = trendSummaries[10];
  const namaBulan = dayjs(activeBulan).locale("id").format("MMMM YYYY");
  const namaBulanLalu = dayjs(trendMonths[10]).locale("id").format("MMMM");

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
    <div className="keuangan-ui min-h-screen bg-[#f4f1ec] text-stone-900">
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

            <section className="anim-naik rounded-3xl bg-white border border-stone-200 p-5 sm:p-6" style={{ ["--d" as string]: "300ms" }}>
              <h3 className="m-0 mb-4 text-base font-bold text-stone-900">Catatan bulan ini</h3>
              <PanelInsight insights={serializedInsights} />
            </section>

            <section className="anim-naik rounded-3xl bg-white border border-stone-200 p-3 sm:p-6" style={{ ["--d" as string]: "360ms" }}>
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
