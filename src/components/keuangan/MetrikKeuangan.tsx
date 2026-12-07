import React from "react";
import AngkaBerjalan from "./AngkaBerjalan";

export const formatIDR = (num: number) => {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(num);
};

interface Ringkasan {
  totalPemasukan: number;
  totalPengeluaran: number;
  labaBersih: number;
  marginPersen: number;
  hppPerKg: number;
}

interface MetrikProps {
  summary: Ringkasan;
  bulanLalu: { labaBersih: number; totalPemasukan: number; totalPengeluaran: number };
  namaBulan: string;
  namaBulanLalu: string;
}

// Perubahan relatif terhadap bulan lalu; null bila bulan lalu 0 (persen tidak bermakna).
const ubah = (kini: number, lalu: number) => (lalu === 0 ? null : ((kini - lalu) / Math.abs(lalu)) * 100);

function Delta({ nilai, naikBagus = true }: { nilai: number | null; naikBagus?: boolean }) {
  if (nilai === null) return <span className="text-stone-500">—</span>;
  const bagus = nilai >= 0 === naikBagus;
  return (
    <span className={`font-semibold tabular-nums ${bagus ? "text-green-400" : "text-pink-400"}`}>
      {nilai >= 0 ? "▲" : "▼"} {Math.abs(nilai).toFixed(0)}%
    </span>
  );
}

export default function MetrikKeuangan({ summary, bulanLalu, namaBulan, namaBulanLalu }: MetrikProps) {
  const rugi = summary.labaBersih < 0;
  const porsiKeluar =
    summary.totalPemasukan > 0 ? (summary.totalPengeluaran / summary.totalPemasukan) * 100 : summary.totalPengeluaran > 0 ? 100 : 0;

  const baris = [
    { label: "Uang masuk", nilai: formatIDR(summary.totalPemasukan), delta: <Delta nilai={ubah(summary.totalPemasukan, bulanLalu.totalPemasukan)} />, warna: "bg-green-700" },
    { label: "Uang keluar", nilai: formatIDR(summary.totalPengeluaran), delta: <Delta nilai={ubah(summary.totalPengeluaran, bulanLalu.totalPengeluaran)} naikBagus={false} />, warna: "bg-pink-700" },
    { label: "Margin", nilai: `${summary.marginPersen.toFixed(1)}%`, delta: <span>{summary.marginPersen >= 20 ? "sehat" : "tipis"}</span>, warna: "bg-stone-300" },
    { label: "HPP per kg", nilai: summary.hppPerKg > 0 ? formatIDR(summary.hppPerKg) : "—", delta: <span>{summary.hppPerKg > 0 ? "dari biaya bulan ini" : "belum ada panen"}</span>, warna: "bg-amber-600" },
  ];

  return (
    <section className="anim-naik rounded-3xl bg-stone-900 text-stone-100 p-5 sm:p-6 md:p-8 overflow-hidden relative">
      {/* Biji buah naga: titik-titik halus sebagai tekstur */}
      <div
        aria-hidden
        className="absolute inset-0 opacity-[0.07] pointer-events-none"
        style={{ backgroundImage: "radial-gradient(#fff 1.2px, transparent 1.2px)", backgroundSize: "22px 22px" }}
      />

      <div className="relative">
        <p className="text-stone-400 text-sm m-0">Laba bersih · {namaBulan}</p>
        <div className="flex flex-wrap items-end gap-x-4 gap-y-1 mt-1">
          <h2 className={`m-0 text-[clamp(1.75rem,9vw,3.75rem)] leading-tight font-black tracking-tight tabular-nums break-words ${rugi ? "text-pink-400" : "text-white"}`}>
            <AngkaBerjalan nilai={summary.labaBersih} />
          </h2>
          <p className="m-0 pb-2 text-sm text-stone-400">
            <Delta nilai={ubah(summary.labaBersih, bulanLalu.labaBersih)} />{" "}
            dibanding {namaBulanLalu}
          </p>
        </div>

        {/* Pita arus kas: seberapa banyak pemasukan habis untuk pengeluaran */}
        <div className="mt-6">
          <div className="h-3 rounded-full bg-green-600/90 overflow-hidden flex" role="img"
            aria-label={`Pengeluaran ${porsiKeluar.toFixed(0)}% dari pemasukan`}>
            <div className="anim-tumbuh-x h-full bg-pink-500" style={{ width: `${Math.min(porsiKeluar, 100)}%`, ["--d" as string]: "200ms" }} />
          </div>
          <p className="text-xs text-stone-400 mt-2 mb-0">
            {summary.totalPemasukan === 0 && summary.totalPengeluaran === 0
              ? "Belum ada transaksi di bulan ini."
              : porsiKeluar > 100 || summary.totalPemasukan === 0
                ? "Pengeluaran melebihi pemasukan bulan ini."
                : `${porsiKeluar.toFixed(0)}% pemasukan terpakai untuk biaya kebun, ${(100 - porsiKeluar).toFixed(0)}% tersisa sebagai laba.`}
          </p>
        </div>

        <dl className="grid grid-cols-1 min-[440px]:grid-cols-2 lg:grid-cols-4 gap-px mt-6 rounded-2xl overflow-hidden bg-stone-700/60">
          {baris.map((b, i) => (
            <div key={b.label} className="anim-naik bg-stone-900 p-4 min-w-0" style={{ ["--d" as string]: `${150 + i * 70}ms` }}>
              <dt className="flex items-center gap-2 text-xs text-stone-400">
                <span className={`w-2 h-2 rounded-full ${b.warna}`} />
                {b.label}
              </dt>
              <dd className="m-0 mt-1 text-base sm:text-lg font-bold tabular-nums text-white break-words">{b.nilai}</dd>
              <dd className="m-0 mt-0.5 text-xs text-stone-400">{b.delta}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
