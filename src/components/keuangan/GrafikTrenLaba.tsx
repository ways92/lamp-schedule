import React from "react";
import Link from "next/link";
import { formatIDR } from "./MetrikKeuangan";

interface LineData {
  key: string; // YYYY-MM
  bulan: string; // label pendek, mis. "Des"
  laba: number;
}

interface GrafikTrenLabaProps {
  data: LineData[];
  aktif: string; // YYYY-MM
}

const TINGGI = 56; // px, tinggi maksimum batang di atas/bawah garis nol

// Strip 12 bulan: batang laba (hijau naik / magenta turun), klik untuk pindah bulan.
export default function GrafikTrenLaba({ data, aktif }: GrafikTrenLabaProps) {
  const maks = Math.max(...data.map((d) => Math.abs(d.laba)), 1);
  const adaRugi = data.some((d) => d.laba < 0);

  return (
    <section className="anim-naik" style={{ ["--d" as string]: "120ms" }}>
      <div className="flex items-baseline justify-between mb-2 px-1">
        <h3 className="m-0 text-sm font-bold text-stone-800">Laba 12 bulan</h3>
        <span className="hidden sm:inline text-xs text-stone-500">Klik bulan untuk melihat detailnya</span>
      </div>
      <div className="overflow-x-auto rounded-2xl bg-white border border-stone-200 [scrollbar-width:thin]">
      <nav aria-label="Pilih bulan" className="grid grid-cols-12 gap-1 p-2 min-w-[520px]">
        {data.map((d, i) => {
          const tinggi = Math.round((Math.abs(d.laba) / maks) * TINGGI);
          const dipilih = d.key === aktif;
          const rugi = d.laba < 0;
          return (
            <Link
              key={d.key}
              href={`/keuangan?bulan=${d.key}`}
              scroll={false}
              aria-current={dipilih ? "page" : undefined}
              title={`${d.bulan}: ${formatIDR(d.laba)}`}
              className={`group flex flex-col items-center rounded-xl pt-1 pb-1.5 transition-colors ${
                dipilih ? "bg-stone-900" : "hover:bg-stone-200 hover:ring-1 hover:ring-stone-400"
              }`}
            >
              <div className="w-full flex flex-col items-center" style={{ height: TINGGI }}>
                <div className="flex-1" />
                {!rugi && (
                  <div
                    className={`anim-tumbuh-y origin-bottom w-3/5 max-w-[22px] rounded-t-md ${dipilih ? "bg-green-400" : "bg-green-600 group-hover:bg-green-700"}`}
                    style={{ height: Math.max(tinggi, d.laba > 0 ? 3 : 0), ["--d" as string]: `${i * 40}ms` }}
                  />
                )}
              </div>
              <div className={`w-full h-px ${dipilih ? "bg-stone-600" : "bg-stone-200"}`} />
              {adaRugi && (
                <div className="w-full flex flex-col items-center" style={{ height: TINGGI / 2 }}>
                  {rugi && (
                    <div
                      className={`anim-tumbuh-y origin-top w-3/5 max-w-[22px] rounded-b-md ${dipilih ? "bg-pink-400" : "bg-pink-600 group-hover:bg-pink-700"}`}
                      style={{ height: Math.max(Math.min(tinggi, TINGGI / 2), 3), ["--d" as string]: `${i * 40}ms` }}
                    />
                  )}
                </div>
              )}
              <span className={`mt-1 text-[11px] font-semibold ${dipilih ? "text-white" : "text-stone-500"}`}>{d.bulan}</span>
            </Link>
          );
        })}
      </nav>
      </div>
    </section>
  );
}
