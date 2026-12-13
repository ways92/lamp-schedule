"use client";

// Pita siklus: deretan kapsul, satu kapsul = satu hari.
// Kuning = malam lampu menyala, biru = hari istirahat. Hari yang sudah lewat tampil lebih terang.

import type { CSSProperties } from "react";
import { Tooltip } from "antd";
import { countDays, formatDate, type Cycle } from "@/lib/jadwal/cycle";

type Props = {
  cycle: Cycle;
  /** Posisi hari ini (mulai dari 0). Isi -1 bila siklus belum berjalan. */
  today: number;
};

/** Warna kapsul berdasarkan jenis hari dan apakah hari itu sudah dilewati. */
function capsuleColor(isLampDay: boolean, isDone: boolean) {
  if (isLampDay && isDone) return "bg-amber-300 shadow-[0_0_12px_rgba(252,211,77,0.9)]";
  if (isLampDay) return "bg-amber-400/70 shadow-[0_0_10px_rgba(251,191,36,0.45)]";
  if (isDone) return "bg-sky-300 shadow-[0_0_12px_rgba(125,211,252,0.8)]";
  return "bg-sky-400/45";
}

export default function CycleStrip({ cycle, today }: Props) {
  const lampDays = countDays(cycle.start, cycle.endLive);
  const restDays = countDays(cycle.startOff, cycle.endOff);
  const totalDays = lampDays + restDays;

  const description =
    `Siklus ${totalDays} hari: ${lampDays} hari nyala lalu ${restDays} hari istirahat` +
    (today >= 0 ? `, sekarang hari ke-${today + 1}` : "");

  return (
    <div>
      <div role="img" aria-label={description} className="flex items-end gap-[3px]">
        {Array.from({ length: totalDays }, (_, index) => {
          const isLampDay = index < lampDays;
          const isToday = index === today;
          const isDone = index < today || isToday;

          const date = cycle.start.add(index, "day");
          const label = isLampDay ? `Malam ke-${index + 1} nyala` : `Istirahat hari ke-${index - lampDays + 1}`;
          // Hari ini paling tinggi & berkedip; hari lampu lebih tinggi dari hari istirahat.
          const size = isToday
            ? "h-14 ring-2 ring-offset-2 ring-white ring-offset-[#14120f] animate-pulse"
            : `anim-rise ${isLampDay ? "h-10" : "h-7"}`;

          return (
            <Tooltip
              key={index}
              mouseEnterDelay={0}
              title={<>{label}{isToday && " · hari ini"}<br />{formatDate(date, "dddd, D MMMM YYYY")}</>}
            >
              <span
                className={`flex-1 rounded-full cursor-default origin-bottom transition-transform duration-200 hover:scale-y-[1.25] hover:brightness-125 ${capsuleColor(isLampDay, isDone)} ${size}`}
                style={{ "--d": `${index * 12}ms` } as CSSProperties} // muncul berurutan dari kiri
              />
            </Tooltip>
          );
        })}
      </div>

      <div className="mt-2 flex text-[11px] font-semibold text-stone-400">
        <span style={{ flex: lampDays }}>☀︎ Nyala · {formatDate(cycle.start)} – {formatDate(cycle.endLive)}</span>
        <span style={{ flex: restDays }} className="text-right">Istirahat · {formatDate(cycle.startOff)} – {formatDate(cycle.endOff)}</span>
      </div>
    </div>
  );
}
