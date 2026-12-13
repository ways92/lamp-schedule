"use client";

// Form "Mulai siklus baru": user memilih malam pertama, lalu melihat pratinjau sebelum menyimpan.

import { useState, type CSSProperties } from "react";
import { DatePicker } from "antd";
import type { Dayjs } from "dayjs";
import { DATE_FORMAT } from "@/config/dateConfig";
import { generateScheduleDates } from "@/lib/jadwal/scheduleDates";
import { formatDate, harvestRange, toNoonWib } from "@/lib/jadwal/cycle";
import CycleStrip from "./CycleStrip";
import { displayFont } from "./displayFont";

type Props = {
  /** Dipanggil saat tombol Simpan ditekan, membawa tanggal malam pertama. */
  onAdd: (firstNight: Dayjs) => void;
  /** true selama data sedang disimpan. */
  busy: boolean;
};

// Isi daftar sebelum tanggal dipilih.
const EMPTY_STEPS = [
  { dot: "bg-amber-200", label: "Nyala 20 malam", value: "—" },
  { dot: "bg-stone-200", label: "Istirahat 10 hari", value: "—" },
  { dot: "bg-stone-200", label: "Perkiraan panen 50-55 hari", value: "—" },
  { dot: "bg-stone-200", label: "Siklus berikutnya bisa mulai", value: "—" },
];

export default function NewCycleForm({ onAdd, busy }: Props) {
  const [firstNight, setFirstNight] = useState<Dayjs | null>(null);

  // Hitung semua tanggal siklus dari malam pertama yang dipilih.
  const dates = firstNight ? generateScheduleDates(toNoonWib(firstNight)) : null;
  const cycle = dates && { start: dates.startLive, endLive: dates.endLive, startOff: dates.startOff, endOff: dates.endOff };

  const steps = cycle
    ? [
        { dot: "bg-amber-400", label: "Nyala 20 malam", value: `${formatDate(cycle.start, "ddd, D MMM")} – ${formatDate(cycle.endLive, "ddd, D MMM")}` },
        { dot: "bg-sky-500", label: "Istirahat 10 hari", value: `${formatDate(cycle.startOff, "ddd, D MMM")} – ${formatDate(cycle.endOff, "ddd, D MMM")}` },
        { dot: "bg-orange-500", label: "Perkiraan panen 50-55 hari", value: harvestRange(cycle) },
        { dot: "bg-stone-900", label: "Siklus berikutnya bisa mulai", value: formatDate(cycle.endOff.add(1, "day"), "dddd, D MMM YYYY") },
      ]
    : EMPTY_STEPS;

  const save = () => {
    if (!firstNight) return;
    onAdd(toNoonWib(firstNight));
    setFirstNight(null); // kosongkan form setelah disimpan
  };

  return (
    <section aria-labelledby="siklus-baru" className="anim-rise rounded-[2rem] bg-white border border-stone-200 p-6 sm:p-8" style={{ "--d": "80ms" } as CSSProperties}>
      <h2 id="siklus-baru" className={`${displayFont.className} m-0 text-2xl font-extrabold tracking-tight`}>Mulai siklus baru</h2>
      <p className="m-0 mt-1 text-sm text-stone-500">Cukup pilih malam pertama lampu dinyalakan. Sisanya dihitung otomatis.</p>

      <label className="mt-5 block text-xs font-semibold uppercase tracking-[0.14em] text-stone-500" htmlFor="tanggal-mulai">Malam pertama</label>
      <DatePicker
        id="tanggal-mulai"
        value={firstNight}
        onChange={setFirstNight}
        format={DATE_FORMAT}
        inputReadOnly
        placeholder="Pilih tanggal"
        disabled={busy}
        size="large"
        className="mt-2 w-full !rounded-2xl"
      />

      {/* Pratinjau pita 30 hari, muncul setelah tanggal dipilih */}
      {cycle && (
        <div className="anim-rise mt-4 rounded-2xl bg-[#14120f] px-4 pt-5 pb-3" aria-label="Pratinjau siklus">
          <CycleStrip cycle={cycle} today={-1} />
        </div>
      )}

      <ol className="mt-5 mb-0 pl-0 list-none space-y-3">
        {steps.map((step) => (
          <li key={step.label} className="flex items-center gap-3 text-sm rounded-xl -mx-2 px-2 py-1 transition-colors hover:bg-stone-50">
            <span className={`w-2.5 h-2.5 rounded-full ${step.dot}`} />
            <span className="text-stone-500 sm:whitespace-nowrap">{step.label}</span>
            <span className="ml-auto font-semibold text-stone-900 tabular-nums text-right sm:whitespace-nowrap">{step.value}</span>
          </li>
        ))}
      </ol>

      <button
        type="button"
        disabled={!firstNight || busy}
        onClick={save}
        className="mt-6 w-full rounded-full bg-stone-900 border border-stone-900 px-5 py-3 text-sm font-semibold text-white transition-all hover:bg-white hover:text-stone-900 hover:-translate-y-0.5 hover:shadow-[0_12px_24px_-12px_rgba(28,25,23,0.5)] active:translate-y-0 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-stone-900 disabled:hover:text-white disabled:hover:translate-y-0 disabled:hover:shadow-none"
      >
        {busy ? "Menyimpan…" : "Simpan jadwal"}
      </button>
    </section>
  );
}
