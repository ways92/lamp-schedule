import React from "react";
import { formatIDR } from "@/lib/keuangan/format";

interface GrafikPengeluaranProps {
  data: {
    kategori: string;
    jumlah: number;
  }[];
}

const formatCategoryName = (cat: string) =>
  cat.replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());

// Ke mana uang keluar: daftar berperingkat dengan batang proporsi.
export default function GrafikPengeluaran({ data }: GrafikPengeluaranProps) {
  const rows = [...data].sort((a, b) => b.jumlah - a.jumlah);
  const total = rows.reduce((s, r) => s + r.jumlah, 0);

  return (
    <section className="anim-rise rounded-3xl bg-white border border-stone-200 p-5 sm:p-6 h-full" style={{ ["--d" as string]: "180ms" }}>
      <div className="flex items-baseline justify-between">
        <h3 className="m-0 text-base font-bold text-stone-900">Ke mana uang keluar</h3>
        {total > 0 && <span className="text-xs text-stone-500 tabular-nums">{formatIDR(total)}</span>}
      </div>

      {rows.length === 0 ? (
        <p className="text-sm text-stone-500 mt-6 mb-0">Belum ada pengeluaran di bulan ini.</p>
      ) : (
        <ol className="list-none p-0 m-0 mt-5 space-y-4">
          {rows.map((r, i) => {
            const persen = total > 0 ? (r.jumlah / total) * 100 : 0;
            return (
              <li key={r.kategori}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="text-stone-800 font-medium min-w-0 truncate">
                    <span className="text-stone-400 tabular-nums mr-2">{String(i + 1).padStart(2, "0")}</span>
                    {formatCategoryName(r.kategori)}
                  </span>
                  <span className="tabular-nums text-stone-900 font-semibold shrink-0">
                    {formatIDR(r.jumlah)} <span className="text-stone-400 font-normal">· {persen.toFixed(0)}%</span>
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 rounded-full bg-stone-100 overflow-hidden">
                  <div
                    className={`anim-grow-x h-full rounded-full ${i === 0 ? "bg-pink-600" : "bg-pink-300"}`}
                    style={{ width: `${persen}%`, ["--d" as string]: `${250 + i * 60}ms` }}
                  />
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
