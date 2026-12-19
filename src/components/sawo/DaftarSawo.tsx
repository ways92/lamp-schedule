"use client";

import { useState } from "react";
import { formatIDR } from "@/lib/keuangan/format";
import { useDataSawo } from "@/hooks/sawo/useDataSawo";
import type { DataSawo } from "@/lib/keuangan/server/sawo";

const TAB = [
  { key: "belum", label: "Belum", kosong: "Tidak ada yang belum dibayar." },
  { key: "sudah", label: "Lunas", kosong: "Belum ada yang lunas." },
] as const;
type KunciTab = (typeof TAB)[number]["key"];

export default function DaftarSawo({ awal }: { awal: DataSawo }) {
  const data = useDataSawo(awal);
  const [tab, setTab] = useState<KunciTab>("belum");
  const [terbuka, setTerbuka] = useState<string | null>(null); // id; satu nilai saja: membuka satu item menutup yang lain
  const items = data[tab];

  const gantiTab = (key: KunciTab) => {
    setTab(key);
    setTerbuka(null);
  };

  return (
    <>
      <div role="group" aria-label="Status pembayaran" className="mt-5 grid grid-cols-2 gap-1 rounded-full border border-stone-200 bg-white p-1">
        {TAB.map(({ key, label }) => (
          <button
            key={key}
            type="button"
            aria-pressed={tab === key}
            onClick={() => gantiTab(key)}
            className={`min-h-11 rounded-full px-3 text-sm font-semibold transition-colors ${tab === key ? "bg-stone-900 text-white" : "text-stone-600 hover:bg-stone-100"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "belum" && items.length > 0 && (
        <p className="m-0 mt-4 flex flex-wrap items-baseline justify-between gap-x-3 rounded-2xl bg-stone-900 px-4 py-4 text-white">
          <span className="text-sm text-stone-300">Total belum dibayar</span>
          <span className="text-xl font-black tabular-nums">{formatIDR(items.reduce((total, item) => total + item.nominal, 0))}</span>
        </p>
      )}

      {items.length === 0 ? (
        <p className="mt-10 text-center text-sm text-stone-500">{TAB.find((t) => t.key === tab)!.kosong}</p>
      ) : (
        <ul className="m-0 mt-4 list-none space-y-2 p-0">
          {items.map((item) => {
            const buka = terbuka === item.id;
            const idIsi = `sawo-${item.id}`;
            return (
              <li key={idIsi} className="overflow-hidden rounded-2xl border border-stone-200 bg-white">
                <button
                  type="button"
                  aria-expanded={buka}
                  aria-controls={idIsi}
                  onClick={() => setTerbuka(buka ? null : item.id)}
                  className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{item.buah}</span>
                    <span className="block text-xs text-stone-500">{item.tanggal}</span>
                  </span>
                  <span className={`font-bold tabular-nums ${tab === "sudah" ? "text-green-700" : "text-pink-700"}`}>{formatIDR(item.nominal)}</span>
                  <svg aria-hidden viewBox="0 0 20 20" className={`h-4 w-4 shrink-0 text-stone-400 transition-transform ${buka ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="m5 8 5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
                <div id={idIsi} hidden={!buka} className="border-t border-stone-100 p-4">
                  {/* foto baru diunduh saat item dibuka, hemat kuota di HP */}
                  {buka && (item.foto ? (
                    <img src={item.foto} alt={`Foto ${item.buah} ${item.tanggal}`} className="block h-auto w-full rounded-xl" />
                  ) : (
                    <p className="m-0 text-center text-sm text-stone-500">Belum ada foto.</p>
                  ))}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
