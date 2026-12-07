import React from "react";

interface Insight {
  tipe: "warning" | "info" | "success";
  judul: string;
  deskripsi: string;
}

interface PanelInsightProps {
  insights: Insight[];
}

const GAYA = {
  success: { garis: "bg-green-600", label: "Bagus", teks: "text-green-700" },
  warning: { garis: "bg-pink-600", label: "Perhatikan", teks: "text-pink-700" },
  info: { garis: "bg-stone-400", label: "Catatan", teks: "text-stone-500" },
};

// Catatan otomatis dari kebun, ditampilkan seperti buku catatan.
export default function PanelInsight({ insights }: PanelInsightProps) {
  if (insights.length === 0) return null;

  return (
    <ul className="list-none p-0 m-0 divide-y divide-stone-200">
      {insights.map((item, idx) => {
        const g = GAYA[item.tipe] ?? GAYA.info;
        return (
          <li key={idx} className="anim-naik flex gap-4 py-4 first:pt-0 last:pb-0" style={{ ["--d" as string]: `${300 + idx * 80}ms` }}>
            <span aria-hidden className={`w-1 shrink-0 rounded-full ${g.garis}`} />
            <div>
              <span className={`text-[11px] font-bold uppercase tracking-wider ${g.teks}`}>{g.label}</span>
              <h4 className="m-0 mt-0.5 text-sm font-bold text-stone-900">{item.judul}</h4>
              <p className="m-0 mt-1 text-sm text-stone-600 leading-relaxed">{item.deskripsi}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
