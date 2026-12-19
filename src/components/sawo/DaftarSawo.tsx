"use client";

import { useState } from "react";
import { Oxanium } from "next/font/google";
import { formatIDR } from "@/lib/keuangan/format";
import { useDataSawo } from "@/hooks/sawo/useDataSawo";
import type { DataSawo, ItemSawo } from "@/lib/keuangan/server/sawo";

// Huruf bergaya digital, khusus angka total. Diunduh saat build lalu disajikan dari situs sendiri.
const hurufAngka = Oxanium({ subsets: ["latin"], weight: "600" });

const TAB = [
  { key: "belum", label: "Belum", kosong: "Tidak ada yang belum dibayar." },
  { key: "sudah", label: "Lunas", kosong: "Belum ada yang lunas." },
] as const;
type KunciTab = (typeof TAB)[number]["key"];

// Item terbuka berlatar hitam, jadi nominalnya memakai warna yang lebih terang
const WARNA_NOMINAL = {
  belum: { tertutup: "text-pink-700", terbuka: "text-pink-300" },
  sudah: { tertutup: "text-green-700", terbuka: "text-green-300" },
} as const;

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
        <KotakTotal items={items} />
      )}

      {items.length === 0 ? (
        <p className="mt-10 text-center text-sm text-stone-500">{TAB.find((t) => t.key === tab)!.kosong}</p>
      ) : (
        <ul className="m-0 mt-4 list-none space-y-2 p-0">
          {items.map((item) => (
            <ItemAccordion key={item.id} item={item} tab={tab} buka={terbuka === item.id} onKlik={() => setTerbuka(terbuka === item.id ? null : item.id)} />
          ))}
        </ul>
      )}
    </>
  );
}

// Buka-tutup dan perubahan warna memakai durasi yang sama supaya terasa satu gerakan
const HALUS = "duration-500 ease-in-out motion-reduce:transition-none";

function KotakTotal({ items }: { items: ItemSawo[] }) {
  const total = items.reduce((jumlah, item) => jumlah + item.nominal, 0);

  return (
    <div className="mt-4 rounded-2xl border border-stone-900 px-4 py-3">
      <div className="flex items-baseline justify-between gap-3 text-sm text-stone-600">
        <span className="font-semibold">Total belum dibayar</span>
        <span className="tabular-nums">{items.length} item</span>
      </div>
      <p className={`${hurufAngka.className} m-0 mt-2 flex items-start gap-1.5 text-3xl leading-none tracking-tight`}>
        <span className="pt-[0.15em] text-[0.5em] leading-none tracking-normal text-stone-500">Rp</span>
        {formatIDR(total).replace(/^Rp\s*/, "")}
      </p>
    </div>
  );
}

/** Tinggi 0 -> setinggi isinya dengan animasi (CSS tidak bisa menganimasikan height: auto). */
function Lipatan({ buka, id, children }: { buka: boolean; id?: string; children: React.ReactNode }) {
  return (
    <div id={id} className={`grid transition-[grid-template-rows,visibility] ${HALUS} ${buka ? "visible grid-rows-[1fr]" : "invisible grid-rows-[0fr]"}`}>
      <div className="min-h-0 overflow-hidden">{children}</div>
    </div>
  );
}

function ItemAccordion({ item, tab, buka, onKlik }: { item: ItemSawo; tab: KunciTab; buka: boolean; onKlik: () => void }) {
  const [pernahBuka, setPernahBuka] = useState(false); // isi (dan unduhan foto) baru dibuat saat item dibuka, hemat kuota di HP
  const [foto, setFoto] = useState<"memuat" | "siap" | "gagal">("memuat");
  if (buka && !pernahBuka) setPernahBuka(true);
  const idIsi = `sawo-${item.id}`;

  return (
    <li className={`overflow-hidden rounded-2xl border transition-colors ${HALUS} ${buka ? "border-stone-900 bg-stone-900 text-white" : "border-stone-200 bg-white"}`}>
      <button type="button" aria-expanded={buka} aria-controls={idIsi} onClick={onKlik} className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left">
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{item.buah}</span>
          <span className={`block text-xs transition-colors ${HALUS} ${buka ? "text-stone-300" : "text-stone-500"}`}>{item.tanggal}</span>
        </span>
        <span className={`font-bold tabular-nums transition-colors ${HALUS} ${WARNA_NOMINAL[tab][buka ? "terbuka" : "tertutup"]}`}>{formatIDR(item.nominal)}</span>
        <svg aria-hidden viewBox="0 0 20 20" className={`h-4 w-4 shrink-0 text-stone-400 transition-transform ${HALUS} ${buka ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="2">
          <path d="m5 8 5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      <Lipatan buka={buka} id={idIsi}>
        {pernahBuka && (
          <div className="border-t border-white/15 p-4">
            {item.foto ? (
              // tinggi minimum tetap ada dan teksnya menumpang di atas, jadi kartu tidak menyusut saat foto muncul
              <div className="relative min-h-5 text-sm text-stone-300">
                {foto !== "siap" && <p className="absolute inset-x-0 top-0 m-0 text-center">{foto === "gagal" ? "Foto gagal dimuat." : "Memuat foto…"}</p>}
                <Lipatan buka={buka && foto === "siap"}>
                  <img
                    src={item.foto}
                    alt={`Foto ${item.buah} ${item.tanggal}`}
                    onLoad={() => setFoto("siap")}
                    onError={() => setFoto("gagal")}
                    className={`block h-auto w-full rounded-xl transition-opacity ${HALUS} ${foto === "siap" ? "opacity-100" : "opacity-0"}`}
                  />
                </Lipatan>
              </div>
            ) : (
              <p className="m-0 text-center text-sm text-stone-300">Belum ada foto.</p>
            )}
          </div>
        )}
      </Lipatan>
    </li>
  );
}
