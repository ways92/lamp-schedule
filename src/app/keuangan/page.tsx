import React, { Suspense } from "react";
import { ConfigProvider } from "antd";
import idID from "antd/es/locale/id_ID";
import { getDashboardKeuangan } from "@/actions/keuangan-actions";
import { bulanDariParam } from "@/lib/keuangan/filterTransaksi";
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
  const activeBulan = bulanDariParam(params.bulan);
  const d = await getDashboardKeuangan(activeBulan);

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
              summary={d.summary}
              bulanLalu={d.bulanLalu}
              namaBulan={d.namaBulan}
              namaBulanLalu={d.namaBulanLalu}
            />

            <GrafikTrenLaba data={d.trendData} aktif={activeBulan} />

            <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
              <div className="lg:col-span-3">
                <GrafikPengeluaran data={d.breakdown} />
              </div>
              <div className="lg:col-span-2 flex [&>section]:flex-1">
                <PanelPrediksi prediksi={d.prediksi} namaBulan={d.namaBulan} />
              </div>
            </div>

            <section className="anim-rise rounded-3xl bg-white border border-stone-200 p-5 sm:p-6" style={{ ["--d" as string]: "300ms" }}>
              <h3 className="m-0 mb-4 text-base font-bold text-stone-900">Catatan bulan ini</h3>
              <PanelInsight insights={d.insights} />
            </section>

            <section className="anim-rise rounded-3xl bg-white border border-stone-200 p-3 sm:p-6" style={{ ["--d" as string]: "360ms" }}>
              <div className="flex flex-wrap justify-between items-baseline gap-x-3 gap-y-1 mb-4 px-2 pt-2 sm:p-0">
                <div>
                  <h3 className="text-base font-bold text-stone-900 m-0">Transaksi terbaru</h3>
                  <p className="text-stone-500 text-xs m-0">10 catatan terakhir di {d.namaBulan}.</p>
                </div>
                <Link href="/keuangan/transaksi" className="rounded-full px-3 py-1.5 -mr-3 text-pink-700 font-semibold text-sm transition-colors hover:bg-pink-700 hover:text-white">
                  Lihat semua →
                </Link>
              </div>
              <TabelTransaksi data={d.transaksi} />
            </section>
          </main>
        </Suspense>
      </ConfigProvider>
    </div>
  );
}
