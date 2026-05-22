"use client";

import React from "react";
import { Card, Divider } from "antd";
import { CalendarOutlined } from "@ant-design/icons";
import { formatIDR } from "./MetrikKeuangan";

interface JadwalPupuk {
  tanggal: string;
  estimasiBiaya: number;
}

interface PanelPrediksiProps {
  prediksi: {
    estimasiPemasukan: number;
    estimasiPengeluaran: number;
    estimasiLaba: number;
    jadwalPupuk: JadwalPupuk[];
  };
}

export default function PanelPrediksi({ prediksi }: PanelPrediksiProps) {
  const labaNegatif = prediksi.estimasiLaba < 0;

  return (
    <Card
      title={<span className="text-gray-800 font-bold text-base">Prediksi Arus Kas Bulan Depan</span>}
      className="bg-white/60 backdrop-blur-md border border-white/80 rounded-2xl shadow-md"
    >
      <div className="space-y-4">
        {/* Estimasi Pemasukan */}
        <div className="flex justify-between items-center">
          <span className="text-gray-500 font-medium text-sm">Estimasi Pemasukan</span>
          <span className="font-bold text-emerald-600 text-sm">
            {formatIDR(prediksi.estimasiPemasukan)}
          </span>
        </div>

        {/* Estimasi Pengeluaran */}
        <div className="flex justify-between items-center">
          <span className="text-gray-500 font-medium text-sm">Estimasi Pengeluaran</span>
          <span className="font-bold text-rose-600 text-sm">
            {formatIDR(prediksi.estimasiPengeluaran)}
          </span>
        </div>

        {/* Estimasi Laba */}
        <div className="flex justify-between items-center bg-gray-50 p-2.5 rounded-lg border border-gray-100">
          <span className="text-gray-700 font-bold text-sm">Estimasi Laba Bersih</span>
          <span className={`font-extrabold text-sm ${labaNegatif ? "text-rose-600" : "text-emerald-600"}`}>
            {formatIDR(prediksi.estimasiLaba)}
          </span>
        </div>

        <Divider className="my-2 border-gray-200" />

        {/* Jadwal Pemupukan Berikutnya */}
        <div>
          <span className="text-gray-700 font-bold text-xs uppercase tracking-wider block mb-2">
            Jadwal Pemupukan Berikutnya
          </span>
          <div className="space-y-2">
            {prediksi.jadwalPupuk.map((j, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between p-2 bg-amber-50/60 border border-amber-100 rounded-lg"
              >
                <div className="flex items-center gap-2">
                  <CalendarOutlined className="text-amber-600 text-xs" />
                  <span className="text-gray-700 font-semibold text-xs">{j.tanggal}</span>
                </div>
                <span className="text-amber-700 font-bold text-xs">
                  Est: {formatIDR(j.estimasiBiaya)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Card>
  );
}
