import React from "react";
import dayjs from "dayjs";
import "dayjs/locale/id";
import { formatIDR } from "@/lib/keuangan/format";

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
  namaBulan: string;
}

// Proyeksi dari rata-rata 3 bulan sebelumnya (lihat lib/kalkulasi/prediksi.ts).
export default function PanelPrediksi({ prediksi, namaBulan }: PanelPrediksiProps) {
  const rugi = prediksi.estimasiLaba < 0;

  return (
    <section
      className="anim-rise rounded-3xl border-2 border-dashed border-stone-300 bg-[#fbf9f5] p-5 sm:p-6 flex flex-col"
      style={{ ["--d" as string]: "240ms" }}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 className="m-0 text-base font-bold text-stone-900">Perkiraan {namaBulan}</h3>
        <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">dari 3 bulan terakhir</span>
      </div>

      <p className="m-0 mt-5 text-xs text-stone-500">Estimasi laba</p>
      <p className={`m-0 text-2xl sm:text-3xl font-black tabular-nums tracking-tight break-words ${rugi ? "text-pink-700" : "text-green-700"}`}>
        {formatIDR(prediksi.estimasiLaba)}
      </p>
      <p className="m-0 mt-1 text-sm text-stone-600 tabular-nums">
        <span className="text-green-700">+{formatIDR(prediksi.estimasiPemasukan)}</span>
        <span className="text-stone-400"> masuk · </span>
        <span className="text-pink-700">−{formatIDR(prediksi.estimasiPengeluaran)}</span>
        <span className="text-stone-400"> keluar</span>
      </p>

      <div className="mt-auto pt-6">
        <p className="m-0 mb-2 text-xs font-bold text-stone-700">Jadwal pemupukan</p>
        <div className="grid grid-cols-1 min-[440px]:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-2">
          {prediksi.jadwalPupuk.map((j) => {
            const t = dayjs(j.tanggal).locale("id");
            return (
              <div key={j.tanggal} className="flex items-center gap-3 rounded-2xl bg-white border border-stone-200 p-3">
                <div className="text-center leading-none">
                  <div className="text-2xl font-black text-stone-900 tabular-nums">{t.format("DD")}</div>
                  <div className="text-[10px] uppercase font-bold text-amber-600 mt-1">{t.format("MMM")}</div>
                </div>
                <div className="text-xs text-stone-500">
                  perkiraan biaya
                  <div className="text-sm font-semibold text-stone-900 tabular-nums">{formatIDR(j.estimasiBiaya)}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
