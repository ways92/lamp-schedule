import React, { Suspense } from "react";
import dayjs from "dayjs";
import { ConfigProvider, Button, Tooltip } from "antd";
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
import Link from "next/link";
import Image from "next/image";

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
    bulan: dayjs(m).format("MMM YY"),
    laba: trendSummaries[idx].labaBersih,
  }));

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
    jumlah: tx.jumlah,
    keterangan: tx.keterangan,
    buktiUrl: tx.buktiUrl,
    sumberAuto: tx.sumberAuto,
  }));

  return (
    <div className="relative min-h-screen bg-gradient-to-br from-gray-200 via-gray-300 to-gray-100 text-black">
      {/* Background decorations */}
      <div className="absolute top-[-100px] right-[-100px] w-[250px] h-[250px] bg-gray-400 rounded-full shadow-[10px_10px_30px_rgba(0,0,0,0.3)]"></div>
      <div className="absolute top-[-40px] right-[-50px] w-[200px] h-[200px] flex items-center justify-center overflow-hidden z-0 pointer-events-none">
        <div className="w-full h-full animate-[spin_30s_linear_infinite]">
          <Image
            priority
            unoptimized
            src="/images/img-dragon.png"
            alt="Dragon"
            width={150}
            height={150}
            className="object-contain w-full h-full"
          />
        </div>
      </div>

      <div className="absolute top-1/3 left-1/4 w-96 h-96 bg-white opacity-30 blur-3xl rounded-full"></div>
      <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-gray-400 opacity-30 blur-3xl rounded-full"></div>

      <ConfigProvider locale={idID}>
        <Suspense fallback={<SkeletonLoading />}>
          <div className="relative z-10 p-4 max-w-7xl mx-auto pt-6 space-y-6">
            {/* Header */}
            <HeaderKeuangan bulan={activeBulan} />

            {/* Row 1: Metrik Keuangan */}
            <MetrikKeuangan summary={serializedSummary} />

            {/* Row 2: Dua Kolom (Distribusi & Prediksi) */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <GrafikPengeluaran data={summary.breakdown} />
              <PanelPrediksi prediksi={serializedPrediksi} />
            </div>

            {/* Row 3: Grafik Tren Laba */}
            <GrafikTrenLaba data={trendData} />

            {/* Row 4: Panel Insight */}
            <div className="space-y-2">
              <h3 className="text-gray-800 font-bold text-base m-0">Wawasan Keuangan Otomatis</h3>
              <PanelInsight insights={serializedInsights} />
            </div>

            {/* Row 5: Tabel Transaksi Terbaru */}
            <div className="space-y-3 bg-white/40 backdrop-blur-md border border-white/60 p-5 rounded-2xl shadow-md">
              <div className="flex justify-between items-center">
                <div>
                  <h3 className="text-gray-800 font-bold text-base m-0">Transaksi Terbaru</h3>
                  <p className="text-gray-500 text-xs m-0">10 transaksi terakhir yang dicatat di kebun Anda.</p>
                </div>
                <Link href="/keuangan/transaksi" className="text-indigo-600 hover:text-indigo-800 font-bold text-sm">
                  Lihat semua →
                </Link>
              </div>
              <TabelTransaksi data={serializedTransaksi} />
            </div>
          </div>
        </Suspense>
      </ConfigProvider>
    </div>
  );
}
