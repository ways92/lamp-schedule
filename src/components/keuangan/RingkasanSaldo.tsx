import React from "react";
import { formatIDR } from "@/lib/keuangan/format";
import { susunRingkasanSaldo } from "@/lib/keuangan/saldo";
import type { RingkasanSaldo as DataRingkasan } from "@/lib/keuangan/api";

const Rp = ({ amount, className = "" }: { amount: number; className?: string }) => (
  <span className={`tabular-nums ${className}`}>{amount < 0 ? "−" : ""}{formatIDR(Math.abs(amount))}</span>
);

const differenceColor = (value: number) => (value === 0 ? "text-stone-500" : "text-amber-400");

interface Props {
  ringkasan: DataRingkasan;
  total: number;
  adaFilter: boolean;
}

/** Ringkasan saldo: total semua transaksi sesuai filter, selisih catatan vs aktual, dan saldo per akun. */
export default function RingkasanSaldo({ ringkasan, total, adaFilter }: Props) {
  const { summaryRows, difference, accountRows } = susunRingkasanSaldo(ringkasan);

  return (
    <section className="anim-rise rounded-3xl bg-stone-900 text-stone-100 p-4 sm:p-5 md:p-6" style={{ ["--d" as string]: "80ms" }}>
      <div className="flex flex-wrap items-baseline justify-between gap-3 mb-4">
        <h2 className="m-0 text-sm font-semibold text-stone-300">Ringkasan saldo</h2>
        <span className="text-xs text-stone-500 tabular-nums">
          {adaFilter ? `${total} transaksi sesuai filter` : `Semua ${total} transaksi`}
        </span>
      </div>
      {/* Ponsel: kartu bertumpuk, tanpa gulir ke samping */}
      <div className="grid gap-2 sm:hidden">
        {[
          ...summaryRows.map((r) => ({ ...r, isDifference: false })),
          { label: "Selisih", note: "catatan − aktual", ...difference, isDifference: true },
        ].map((r) => (
          <div key={r.label} className={`rounded-2xl p-3 ${r.isDifference ? "bg-stone-800/60 ring-1 ring-stone-700" : "bg-stone-800/40"}`}>
            <p className="m-0 mb-2 text-sm">
              <span className={`font-semibold ${r.isDifference ? "text-amber-300" : "text-white"}`}>{r.label}</span>
              <span className="ml-1.5 text-xs text-stone-500">{r.note}</span>
            </p>
            <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
              <dt className="text-stone-400">Masuk</dt>
              <dd className="m-0 text-right font-semibold"><Rp amount={r.income} className={r.isDifference ? differenceColor(r.income) : "text-green-400"} /></dd>
              <dt className="text-stone-400">Keluar</dt>
              <dd className="m-0 text-right font-semibold"><Rp amount={r.expense} className={r.isDifference ? differenceColor(r.expense) : "text-pink-400"} /></dd>
              <dt className="text-stone-300 font-semibold">Sisa saldo</dt>
              <dd className="m-0 text-right font-black"><Rp amount={r.balance} className={r.isDifference ? differenceColor(r.balance) : r.balance < 0 ? "text-pink-400" : "text-white"} /></dd>
            </dl>
          </div>
        ))}
      </div>

      <div className="hidden sm:block overflow-x-auto">
        <table className="w-full min-w-[560px] border-collapse text-sm">
          <thead>
            <tr className="text-[11px] uppercase tracking-wider text-stone-500">
              <th className="py-2 pr-4 text-left font-semibold">Tipe</th>
              <th className="py-2 px-4 text-right font-semibold"><span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-green-500" />Masuk</span></th>
              <th className="py-2 px-4 text-right font-semibold"><span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-pink-500" />Keluar</span></th>
              <th className="py-2 pl-4 text-right font-semibold text-stone-300">Sisa saldo</th>
            </tr>
          </thead>
          <tbody>
            {summaryRows.map((r) => (
              <tr key={r.label} className="border-t border-stone-800">
                <td className="py-3 pr-4">
                  <span className="font-semibold text-white">{r.label}</span>
                  <span className="ml-1.5 text-xs text-stone-500">{r.note}</span>
                </td>
                <td className="py-3 px-4 text-right"><Rp amount={r.income} className="text-green-400" /></td>
                <td className="py-3 px-4 text-right"><Rp amount={r.expense} className="text-pink-400" /></td>
                <td className="py-3 pl-4 text-right"><Rp amount={r.balance} className={`text-lg font-black ${r.balance < 0 ? "text-pink-400" : "text-white"}`} /></td>
              </tr>
            ))}
            <tr className="border-t-2 border-stone-600">
              <td className="py-3 pr-4">
                <span className="font-semibold text-amber-300">Selisih</span>
                <span className="ml-1.5 text-xs text-stone-500">catatan − aktual</span>
              </td>
              <td className="py-3 px-4 text-right font-bold"><Rp amount={difference.income} className={differenceColor(difference.income)} /></td>
              <td className="py-3 px-4 text-right font-bold"><Rp amount={difference.expense} className={differenceColor(difference.expense)} /></td>
              <td className="py-3 pl-4 text-right font-bold"><Rp amount={difference.balance} className={differenceColor(difference.balance)} /></td>
            </tr>
          </tbody>
        </table>
      </div>

      <h3 className="m-0 mt-5 mb-2 text-xs font-semibold uppercase tracking-wider text-stone-500">Sisa saldo yang dipegang · per akun</h3>
      <div className={`grid gap-2 sm:grid-cols-2 ${accountRows.length > 3 ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
        {accountRows.map((r) => (
          <div
            key={r.key}
            className={`rounded-2xl p-3 ${r.key === "GABUNGAN" ? "bg-stone-100 text-stone-900" : r.key === "KOSONG" ? "ring-1 ring-dashed ring-stone-600" : "bg-stone-800/50"}`}
          >
            <p className={`m-0 mb-1.5 text-sm font-semibold ${r.key === "GABUNGAN" ? "" : r.key === "KOSONG" ? "text-amber-300" : "text-white"}`}>{r.label}</p>
            <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs">
              <dt className={r.key === "GABUNGAN" ? "text-stone-500" : "text-stone-400"}>Masuk</dt>
              <dd className="m-0 text-right font-semibold"><Rp amount={r.income} className={r.key === "GABUNGAN" ? "text-green-700" : "text-green-400"} /></dd>
              <dt className={r.key === "GABUNGAN" ? "text-stone-500" : "text-stone-400"}>Keluar</dt>
              <dd className="m-0 text-right font-semibold"><Rp amount={r.expense} className={r.key === "GABUNGAN" ? "text-pink-700" : "text-pink-400"} /></dd>
            </dl>
            <p className="m-0 mt-1.5 text-right text-lg font-black">
              <Rp amount={r.balance} className={r.balance < 0 ? (r.key === "GABUNGAN" ? "text-pink-700" : "text-pink-400") : ""} />
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
