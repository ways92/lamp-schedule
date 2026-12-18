"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { LeftOutlined, RightOutlined } from "@ant-design/icons";
import { formatIDR } from "@/lib/keuangan/format";

interface LineData {
  key: string; // YYYY-MM
  bulan: string; // label pendek, mis. "Des"
  laba: number;
  adaCatatan: boolean; // false = bulan itu belum ada transaksi sama sekali
}

interface GrafikTrenLabaProps {
  data: LineData[];
  aktif: string; // YYYY-MM
}

const TINGGI = 64; // px, tinggi maksimum batang di atas garis nol

// Angka pendek untuk label batang: 4.250.000 -> "4,3 jt", -800.000 -> "−800 rb".
function ringkas(n: number) {
  const abs = Math.abs(n);
  const tanda = n < 0 ? "−" : "";
  const satu = (x: number) => x.toLocaleString("id-ID", { maximumFractionDigits: x < 10 ? 1 : 0 });
  if (abs >= 1e9) return `${tanda}${satu(abs / 1e9)} M`;
  if (abs >= 1e6) return `${tanda}${satu(abs / 1e6)} jt`;
  if (abs >= 1e3) return `${tanda}${Math.round(abs / 1e3)} rb`;
  return `${tanda}${abs}`;
}

const tombolGeser =
  "grid place-items-center w-7 h-7 rounded-full border border-stone-300 bg-white text-stone-700 text-xs transition-colors hover:bg-stone-900 hover:text-white hover:border-stone-900 disabled:opacity-30 disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900";

// Strip bulanan (s.d. bulan ini, bisa digeser ke belakang): batang laba hijau untung / merah muda rugi, klik untuk pindah bulan.
export default function GrafikTrenLaba({ data, aktif }: GrafikTrenLabaProps) {
  const wadah = useRef<HTMLDivElement>(null);
  const [ujung, setUjung] = useState({ kiri: true, kanan: true });

  // Catat apakah strip sudah mentok kiri/kanan, untuk mematikan tombol panah
  const cekUjung = () => {
    const el = wadah.current;
    if (!el) return;
    setUjung({ kiri: el.scrollLeft <= 2, kanan: el.scrollLeft + el.clientWidth >= el.scrollWidth - 2 });
  };

  // Saat dibuka / ganti bulan: geser strip supaya bulan aktif terlihat di tengah
  useEffect(() => {
    const el = wadah.current;
    const kolom = el?.querySelector<HTMLElement>('[aria-current="page"]');
    if (el && kolom) el.scrollLeft = kolom.offsetLeft - el.clientWidth / 2 + kolom.clientWidth / 2;
    cekUjung();
  }, [aktif]);

  const geser = (arah: 1 | -1) => wadah.current?.scrollBy({ left: arah * wadah.current.clientWidth * 0.8, behavior: "smooth" });

  const maks = Math.max(...data.map((d) => Math.abs(d.laba)), 1);
  const adaRugi = data.some((d) => d.laba < 0);
  const total = data.reduce((jumlah, d) => jumlah + d.laba, 0);
  const bulanTercatat = data.filter((d) => d.adaCatatan).length;

  return (
    <section className="anim-rise" style={{ ["--d" as string]: "120ms" }}>
      <div className="flex items-center justify-between gap-3 mb-2 px-1">
        <h3 className="m-0 text-sm font-bold text-stone-800">Laba per bulan</h3>
        <div className="flex items-center gap-3">
          <p className="m-0 text-xs text-stone-500" title={formatIDR(total)}>
            Total{" "}
            <span className={`text-sm font-bold tabular-nums ${total < 0 ? "text-pink-700" : "text-green-700"}`}>
              {total > 0 ? "+" : ""}
              {ringkas(total)}
            </span>
            <span className="hidden sm:inline">, {bulanTercatat} dari {data.length} bulan tercatat</span>
          </p>
          <div className="flex gap-1">
            <button type="button" aria-label="Geser grafik ke kiri" className={tombolGeser} disabled={ujung.kiri} onClick={() => geser(-1)}>
              <LeftOutlined />
            </button>
            <button type="button" aria-label="Geser grafik ke kanan" className={tombolGeser} disabled={ujung.kanan} onClick={() => geser(1)}>
              <RightOutlined />
            </button>
          </div>
        </div>
      </div>

      <div ref={wadah} onScroll={cekUjung} className="overflow-x-auto rounded-2xl bg-white border border-stone-200 [scrollbar-width:thin]">
        <nav aria-label="Pilih bulan" className="grid grid-flow-col auto-cols-[minmax(56px,1fr)] gap-1 p-2 min-w-full w-max">
          {data.map((d, i) => {
            const tinggi = Math.round((Math.abs(d.laba) / maks) * TINGGI);
            const dipilih = d.key === aktif;
            const rugi = d.laba < 0;
            const tahunBaru = i === 0 || d.key.endsWith("-01");
            const keterangan = d.adaCatatan ? formatIDR(d.laba) : "belum ada catatan";

            return (
              <Link
                key={d.key}
                href={`/keuangan?bulan=${d.key}`}
                scroll={false}
                aria-current={dipilih ? "page" : undefined}
                aria-label={`${d.bulan} ${d.key.slice(0, 4)}: ${keterangan}`}
                title={`${d.bulan} ${d.key.slice(0, 4)}: ${keterangan}`}
                className={`group relative flex flex-col items-center rounded-xl pt-1.5 pb-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900 ${
                  dipilih ? "bg-stone-900" : "hover:bg-stone-100"
                }`}
              >
                {/* Nilai singkat di atas batang; "—" bila bulan itu kosong */}
                <span
                  className={`text-[10px] font-semibold tabular-nums leading-none whitespace-nowrap ${
                    !d.adaCatatan
                      ? dipilih ? "text-stone-500" : "text-stone-300"
                      : dipilih ? "text-white" : rugi ? "text-pink-700" : "text-green-700"
                  }`}
                >
                  {d.adaCatatan ? ringkas(d.laba) : "—"}
                </span>

                <div className="w-full flex flex-col items-center justify-end mt-1" style={{ height: TINGGI }}>
                  {d.adaCatatan && !rugi && (
                    <div
                      className={`anim-grow-y origin-bottom w-3/5 max-w-[24px] rounded-t-md ${dipilih ? "bg-green-400" : "bg-green-600 group-hover:bg-green-700"}`}
                      style={{ height: Math.max(tinggi, 3), ["--d" as string]: `${i * 40}ms` }}
                    />
                  )}
                  {!d.adaCatatan && (
                    <div className={`w-3/5 max-w-[24px] h-1.5 rounded-t-sm border border-b-0 border-dashed ${dipilih ? "border-stone-500" : "border-stone-300"}`} />
                  )}
                </div>

                <div className={`w-full h-px ${dipilih ? "bg-stone-600" : "bg-stone-300"}`} />

                {adaRugi && (
                  <div className="w-full flex flex-col items-center" style={{ height: TINGGI / 2 }}>
                    {d.adaCatatan && rugi && (
                      <div
                        className={`anim-grow-y origin-top w-3/5 max-w-[24px] rounded-b-md ${dipilih ? "bg-pink-400" : "bg-pink-600 group-hover:bg-pink-700"}`}
                        style={{ height: Math.max(Math.min(tinggi, TINGGI / 2), 3), ["--d" as string]: `${i * 40}ms` }}
                      />
                    )}
                  </div>
                )}

                <span className={`mt-1 text-[11px] font-semibold ${dipilih ? "text-white" : "text-stone-600"}`}>{d.bulan}</span>
                {/* Penanda tahun di kolom pertama dan setiap Januari */}
                <span className={`text-[9px] leading-none tabular-nums ${tahunBaru ? "" : "invisible"} text-stone-400`}>
                  {d.key.slice(0, 4)}
                </span>
              </Link>
            );
          })}
        </nav>
      </div>
    </section>
  );
}
