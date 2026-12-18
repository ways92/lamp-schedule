"use client";

import React from "react";
import { Card, Progress, Row, Col } from "antd";
import { formatIDR } from "@/lib/keuangan/format";

interface BreakdownItem {
  label: string;
  jumlah: number;
  persenDariTotal: number;
}

interface KalkulasiHPPProps {
  hpp: {
    hppPerKg: number;
    totalPengeluaran: number;
    totalPanenKg: number;
    breakdown: BreakdownItem[];
    penyusutanBulanan: number;
  };
  rataHargaJual?: number; // Opsional: rata-rata harga jual aktual
}

export default function KalkulasiHPP({ hpp, rataHargaJual = 15000 }: KalkulasiHPPProps) {
  const selisih = rataHargaJual - hpp.hppPerKg;
  const untung = selisih >= 0;

  const formatKategoriName = (cat: string) => {
    return cat.replace("_", " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
  };

  return (
    <Card
      title={<span className="text-gray-800 font-bold text-base">Breakdown Harga Pokok Produksi (HPP)</span>}
      className="bg-white/60 backdrop-blur-md border border-white/80 rounded-2xl shadow-md"
    >
      <Row gutter={[24, 24]} className="items-center">
        {/* Angka Besar di Tengah */}
        <Col xs={24} md={10} className="text-center md:border-r border-gray-100 pr-4">
          <div className="p-4 bg-amber-50 rounded-2xl border border-amber-100 shadow-sm inline-block w-full">
            <span className="text-gray-500 text-xs font-semibold uppercase tracking-wider block mb-1">
              HPP per Kg
            </span>
            <span className="text-3xl font-extrabold text-amber-600 block">
              {formatIDR(hpp.hppPerKg)}
            </span>
            <span className="text-gray-400 text-xs mt-1 block">
              Produksi: <strong className="text-gray-600">{hpp.totalPanenKg.toLocaleString("id-ID")} kg</strong>
            </span>
          </div>

          {/* Perbandingan Harga Jual */}
          <div className={`mt-4 p-3 rounded-xl border text-center ${untung ? "bg-emerald-50 border-emerald-200" : "bg-rose-50 border-rose-200"}`}>
            <span className="text-xs text-gray-500 block mb-0.5">Selisih vs Rata Harga Jual</span>
            <strong className={`text-sm ${untung ? "text-emerald-700" : "text-rose-700"}`}>
              {untung ? "Untung" : "Rugi"} {formatIDR(Math.abs(selisih))} / kg
            </strong>
          </div>
        </Col>

        {/* Progres Biaya per Kategori */}
        <Col xs={24} md={14}>
          <div className="space-y-3">
            <span className="text-gray-700 font-bold text-xs uppercase tracking-wider block mb-1">
              Rincian Biaya Pengeluaran
            </span>
            {hpp.breakdown.length === 0 ? (
              <p className="text-gray-400 text-xs text-center my-4">Belum ada rincian pengeluaran.</p>
            ) : (
              hpp.breakdown.map((item, idx) => (
                <div key={idx} className="space-y-0.5">
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="text-gray-600">{formatKategoriName(item.label)}</span>
                    <span className="text-gray-800">
                      {formatIDR(item.jumlah)} ({item.persenDariTotal.toFixed(0)}%)
                    </span>
                  </div>
                  <Progress
                    percent={item.persenDariTotal}
                    showInfo={false}
                    strokeColor="#ca8a04"
                    trailColor="#f3f4f6"
                    strokeWidth={6}
                    className="m-0"
                  />
                </div>
              ))
            )}

            {/* Penyusutan Aset */}
            <div className="pt-2 border-t border-gray-100 flex justify-between items-center text-xs text-gray-500">
              <span>Penyusutan Aset Bulanan (Alat/Tiang/Irigasi)</span>
              <strong className="text-gray-700 font-semibold">
                {formatIDR(hpp.penyusutanBulanan)}
              </strong>
            </div>
          </div>
        </Col>
      </Row>
    </Card>
  );
}
