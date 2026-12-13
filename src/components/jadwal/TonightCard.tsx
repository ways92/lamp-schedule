"use client";

// Kartu gelap di atas: kondisi lampu malam ini (menyala, istirahat, akan mulai, atau belum ada jadwal).

import type { ReactNode } from "react";
import dayjs from "dayjs";
import { getLampStatus } from "@/lib/jadwal/lampStatus";
import { countDays, cycleOf, formatDate, harvestRange, toPlainDates, todayIndex } from "@/lib/jadwal/cycle";
import AngkaBerjalan from "@/components/keuangan/AngkaBerjalan";
import type { Schedule } from "@/types/schedule";
import CycleStrip from "./CycleStrip";
import LampBulb from "./LampBulb";
import { displayFont } from "./displayFont";

/** Teks yang tampil di kartu, disusun sesuai fase lampu hari ini. */
function cardText(schedules: Schedule[]) {
  const status = getLampStatus(schedules.map(toPlainDates));

  if (status.phase === "on") {
    return {
      kicker: "Malam ini",
      headline: "Lampu menyala",
      big: <><AngkaBerjalan nilai={status.day} format={String} /><span className="text-white/30">/{status.totalDays}</span></>,
      note: `Malam ke-${status.day}. Tetap nyalakan sampai ${formatDate(dayjs(status.until), "dddd, D MMMM")}.`,
    };
  }
  if (status.phase === "rest") {
    return {
      kicker: "Malam ini",
      headline: "Lampu istirahat",
      big: <><AngkaBerjalan nilai={status.day} format={String} /><span className="text-white/30">/{status.totalDays}</span></>,
      note: `Hari ke-${status.day} istirahat. Lampu boleh dinyalakan lagi setelah ${formatDate(dayjs(status.until), "dddd, D MMMM")}.`,
    };
  }
  if (status.phase === "upcoming") {
    const daysLeft = countDays(dayjs(), dayjs(status.startsOn)) - 1;
    return {
      kicker: "Siklus berikutnya",
      headline: "Segera menyala",
      big: <><AngkaBerjalan nilai={daysLeft} format={String} /><span className="text-white/30 text-[0.4em] ml-2">hari lagi</span></>,
      note: `Lampu mulai dinyalakan ${formatDate(dayjs(status.startsOn), "dddd, D MMMM YYYY")}.`,
    };
  }
  return {
    kicker: "Malam ini",
    headline: "Belum ada siklus",
    big: null as ReactNode,
    note: "Pilih tanggal mulai di samping. Satu siklus = 20 malam lampu menyala, lalu 10 hari istirahat.",
  };
}

/** Siklus yang ditampilkan di pita: yang sedang berjalan, atau kalau tidak ada, yang akan datang. */
function cycleToShow(schedules: Schedule[]) {
  const running = schedules.find((s) => ["on", "rest"].includes(getLampStatus([toPlainDates(s)]).phase));
  if (running) return running;

  const status = getLampStatus(schedules.map(toPlainDates));
  if (status.phase !== "upcoming") return undefined;
  return schedules.find((s) => +s.startLive.toDate() === +status.startsOn);
}

export default function TonightCard({ schedules }: { schedules: Schedule[] }) {
  const { kicker, headline, big, note } = cardText(schedules);
  const isLit = getLampStatus(schedules.map(toPlainDates)).phase === "on";
  const shown = cycleToShow(schedules);
  const cycle = shown && cycleOf(shown);

  return (
    <section aria-label="Status lampu malam ini" className="anim-rise relative overflow-hidden rounded-[2rem] bg-[#14120f] text-white p-6 sm:p-10">
      {/* Latar: cahaya kuning (hanya saat lampu menyala) dan pola titik halus */}
      <div className={`pointer-events-none absolute -top-24 -left-24 w-96 h-96 rounded-full blur-3xl transition-opacity duration-1000 bg-amber-400/30 ${isLit ? "opacity-100" : "opacity-0"}`} />
      <div className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:radial-gradient(#fff_1px,transparent_1px)] [background-size:22px_22px]" />

      {/* Judul + bohlam */}
      <div className="relative flex items-start justify-between gap-6">
        <div className="min-w-0">
          <p className="m-0 text-xs font-semibold uppercase tracking-[0.2em] text-amber-300/80">{kicker}</p>
          <h2 className={`${displayFont.className} m-0 mt-2 text-4xl sm:text-5xl font-extrabold tracking-tight leading-[0.95]`}>{headline}</h2>
        </div>
        <LampBulb lit={isLit} />
      </div>

      {/* Angka besar + keterangan */}
      <div className="relative mt-6 flex flex-wrap items-end gap-x-6 gap-y-3">
        {big && <div className={`${displayFont.className} text-7xl sm:text-8xl font-extrabold tabular-nums leading-[0.85] text-amber-300`}>{big}</div>}
        <div className="max-w-xs space-y-2">
          <p className="m-0 text-sm text-stone-300 leading-relaxed">{note}</p>
          {cycle && <p className="m-0 text-sm font-semibold text-orange-300">🐉 Perkiraan panen 50-55 hari {harvestRange(cycle)}</p>}
        </div>
      </div>

      {/* Pita 30 hari */}
      {shown && cycle && (
        <div className="relative mt-8">
          <CycleStrip cycle={cycle} today={todayIndex(cycle, getLampStatus([toPlainDates(shown)]))} />
        </div>
      )}
    </section>
  );
}
