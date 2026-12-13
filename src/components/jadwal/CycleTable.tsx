"use client";

// Tabel "Semua siklus": satu tab per tahun, kolom Awal/Ujung untuk tiap fase (seperti tabel lama).

import { useState, type CSSProperties } from "react";
import { DatePicker, Popconfirm, Tooltip } from "antd";
import { CheckOutlined, CloseOutlined, DeleteOutlined, EditOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { DATE_FORMAT } from "@/config/dateConfig";
import { getLampStatus } from "@/lib/jadwal/lampStatus";
import { cycleOf, formatDate, harvestEnd, harvestStart, toNoonWib, toPlainDates, toWib } from "@/lib/jadwal/cycle";
import type { useSchedule } from "@/hooks/useSchedule";
import type { Schedule } from "@/types/schedule";
import { displayFont } from "./displayFont";

/** Semua data & aksi jadwal dari hook useSchedule (daftar jadwal, ubah, hapus, dll.). */
type ScheduleState = ReturnType<typeof useSchedule>;

const DATE = "D MMM YYYY";
const CELL = "border border-stone-200 px-3 py-2.5 whitespace-nowrap tabular-nums";
const ICON_BUTTON = "w-7 h-7 text-xs inline-flex items-center justify-center rounded-full border transition-all hover:scale-110 active:scale-95 disabled:opacity-40 disabled:hover:scale-100";

// Warna tiap fase: judul grup, sub-judul (Awal/Ujung), dan sel isi.
const COLORS = {
  lamp: { head: "bg-amber-400 text-stone-900", sub: "bg-amber-100 text-amber-900", cell: "bg-amber-50/60" },
  rest: { head: "bg-sky-500 text-white", sub: "bg-sky-100 text-sky-900", cell: "bg-sky-50/60" },
  harvest: { head: "bg-orange-500 text-white", sub: "bg-orange-100 text-orange-900", cell: "bg-orange-50/60 text-orange-800 font-semibold" },
} as const;

/* ---------- Satu baris tabel ---------- */
function CycleRow({ schedule, no, state }: { schedule: Schedule; no: number; state: ScheduleState }) {
  const cycle = cycleOf(schedule);
  const phase = getLampStatus([toPlainDates(schedule)]).phase;
  const isRunning = phase === "on" || phase === "rest";
  const isEditing = state.editKey === schedule.id;

  // Siklus yang sedang berjalan diberi garis tebal di kiri: kuning saat nyala, biru saat istirahat.
  const runningMark = phase === "on" ? "shadow-[inset_4px_0_0_#f59e0b]" : phase === "rest" ? "shadow-[inset_4px_0_0_#0ea5e9]" : "";

  return (
    <tr
      className="anim-rise [&>td]:transition-[filter] [&:hover>td]:brightness-95"
      style={{ "--d": `${no * 40}ms` } as CSSProperties} // baris muncul berurutan
      aria-current={isRunning ? "true" : undefined}
    >
      <td className={`${CELL} text-center text-stone-500 ${runningMark}`}>{no}</td>

      {/* Hidup: Awal (bisa diubah) & Ujung */}
      <td className={`${CELL} ${COLORS.lamp.cell} font-semibold`}>
        {isEditing ? (
          <DatePicker
            autoFocus
            value={state.editDate}
            onChange={(date) => state.setEditDate(date ? toNoonWib(date) : null)}
            format={DATE_FORMAT}
            inputReadOnly
            allowClear={false}
            disabled={state.isPending}
            className="w-60"
          />
        ) : (
          formatDate(cycle.start, DATE)
        )}
      </td>
      <td className={`${CELL} ${COLORS.lamp.cell}`}>{formatDate(cycle.endLive, DATE)}</td>

      {/* Istirahat */}
      <td className={`${CELL} ${COLORS.rest.cell}`}>{formatDate(cycle.startOff, DATE)}</td>
      <td className={`${CELL} ${COLORS.rest.cell}`}>{formatDate(cycle.endOff, DATE)}</td>

      {/* Perkiraan panen */}
      <td className={`${CELL} ${COLORS.harvest.cell}`}>{formatDate(harvestStart(cycle), DATE)}</td>
      <td className={`${CELL} ${COLORS.harvest.cell}`}>{formatDate(harvestEnd(cycle), DATE)}</td>

      {/* Aksi */}
      <td className="border border-stone-200 bg-white sticky right-0 w-px px-1.5 py-2.5">
        <div className="flex justify-center gap-1">
          {isEditing ? <EditActions schedule={schedule} state={state} /> : <RowActions schedule={schedule} state={state} />}
        </div>
      </td>
    </tr>
  );
}

/** Tombol saat baris sedang diubah: Batal & Simpan. */
function EditActions({ schedule, state }: { schedule: Schedule; state: ScheduleState }) {
  return (
    <>
      <Tooltip title="Batal">
        <button type="button" aria-label="Batal" onClick={state.cancelEdit} className={`${ICON_BUTTON} border-stone-200 hover:border-stone-900`}>
          <CloseOutlined />
        </button>
      </Tooltip>
      <Tooltip title="Simpan">
        <button
          type="button"
          aria-label="Simpan"
          disabled={!state.editDate || state.isPending}
          onClick={() => state.editDate && state.saveEdit(schedule.id, state.editDate)}
          className={`${ICON_BUTTON} bg-stone-900 border-stone-900 text-white hover:bg-white hover:text-stone-900`}
        >
          <CheckOutlined />
        </button>
      </Tooltip>
    </>
  );
}

/** Tombol biasa: Ubah & Hapus (hapus minta konfirmasi dulu). */
function RowActions({ schedule, state }: { schedule: Schedule; state: ScheduleState }) {
  return (
    <>
      <Tooltip title="Ubah">
        <button type="button" aria-label="Ubah" onClick={() => state.startEdit(schedule)} disabled={state.isPending} className={`${ICON_BUTTON} border-stone-200 hover:border-stone-900`}>
          <EditOutlined />
        </button>
      </Tooltip>
      <Popconfirm
        title="Hapus siklus ini?"
        description={`Siklus mulai ${formatDate(schedule.startLive, "D MMMM YYYY")} akan dihapus.`}
        okText="Hapus"
        cancelText="Batal"
        okButtonProps={{ danger: true }}
        onConfirm={() => state.removeSchedule(schedule.id)}
      >
        {/* Tooltip di dalam Popconfirm agar keduanya tetap terpicu dari tombol yang sama */}
        <span className="inline-flex">
          <Tooltip title="Hapus">
            <button type="button" aria-label="Hapus" disabled={state.isPending} className={`${ICON_BUTTON} border-stone-200 text-red-600 hover:border-red-600 hover:bg-red-50`}>
              <DeleteOutlined />
            </button>
          </Tooltip>
        </span>
      </Popconfirm>
    </>
  );
}

/* ---------- Tabel lengkap + tab tahun ---------- */
export default function CycleTable({ state }: { state: ScheduleState }) {
  const thisYear = toWib(dayjs()).year();
  const yearOf = (schedule: Schedule) => toWib(schedule.startLive).year();

  // Urutkan dari siklus paling lama ke paling baru.
  const sorted = [...state.schedule].sort((a, b) => +a.startLive - +b.startLive);
  // Daftar tahun untuk tab, terbaru di kiri. Tahun ini selalu ada (meski kosong) dan jadi tab awal.
  const years = [...new Set([thisYear, ...sorted.map(yearOf)])].sort((a, b) => b - a);

  const [year, setYear] = useState(thisYear);
  const rows = sorted.filter((schedule) => yearOf(schedule) === year);

  return (
    <section aria-labelledby="riwayat" className="anim-rise space-y-4" style={{ "--d": "160ms" } as CSSProperties}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="riwayat" className={`${displayFont.className} m-0 text-2xl font-extrabold tracking-tight`}>Semua siklus</h2>

        <div role="tablist" aria-label="Tahun" className="flex max-w-full overflow-x-auto rounded-full bg-white border border-stone-200 p-1">
          {years.map((y) => (
            <button
              key={y}
              type="button"
              role="tab"
              aria-selected={y === year}
              aria-controls="tabel-siklus"
              onClick={() => setYear(y)}
              className={`rounded-full px-4 py-1.5 text-sm font-semibold tabular-nums transition-all duration-300 active:scale-95 ${y === year ? "bg-stone-900 text-white shadow-[0_6px_16px_-8px_rgba(28,25,23,0.8)]" : "text-stone-500 hover:text-stone-900 hover:bg-stone-100"}`}
            >
              {y}
            </button>
          ))}
        </div>
      </div>

      <div id="tabel-siklus" role="tabpanel" aria-label={`Siklus tahun ${year}`}>
        {rows.length === 0 ? (
          <p className="m-0 rounded-3xl border border-dashed border-stone-300 p-8 text-center text-sm text-stone-500">
            Belum ada siklus di tahun {year}. Buat siklus baru di atas.
          </p>
        ) : (
          <div className="overflow-x-auto overflow-y-hidden rounded-2xl bg-white border border-stone-200">
            {/* Garis tepi luar sel dihapus agar tidak dobel dengan bingkai kotak */}
            <table aria-label={`Siklus tahun ${year}`} className="w-full text-sm border-collapse [&_tr>*:first-child]:border-l-0 [&_tr>*:last-child]:border-r-0 [&_thead_tr:first-child>*]:border-t-0 [&_tbody_tr:last-child>*]:border-b-0">
              <thead className="text-xs font-semibold text-center whitespace-nowrap">
                <tr>
                  <th rowSpan={2} className="border border-stone-200 bg-stone-900 text-white px-3 py-2">No</th>
                  <th colSpan={2} className={`border border-stone-200 px-3 py-2 ${COLORS.lamp.head}`}>☀︎ Hidup (20 Hari)</th>
                  <th colSpan={2} className={`border border-stone-200 px-3 py-2 ${COLORS.rest.head}`}>Istirahat (10 Hari)</th>
                  <th colSpan={2} className={`border border-stone-200 px-3 py-2 ${COLORS.harvest.head}`}>🐉 Perkiraan Panen (50–55 Hari)</th>
                  <th rowSpan={2} className="border border-stone-200 bg-stone-900 text-white w-px px-1.5 py-2 sticky right-0">Aksi</th>
                </tr>
                <tr>
                  {(["lamp", "rest", "harvest"] as const).flatMap((phase) =>
                    ["Awal", "Ujung"].map((title) => (
                      <th key={phase + title} className={`border border-stone-200 px-3 py-1.5 font-semibold ${COLORS[phase].sub}`}>{title}</th>
                    )),
                  )}
                </tr>
              </thead>
              {/* key={year}: isi tabel dibuat ulang saat ganti tab, sehingga animasi baris diputar lagi */}
              <tbody key={year}>
                {rows.map((schedule, i) => <CycleRow key={schedule.id} schedule={schedule} no={i + 1} state={state} />)}
              </tbody>
            </table>
          </div>
        )}
        <p className="m-0 mt-2 text-right text-xs text-stone-500">{rows.length} siklus di {year} · {sorted.length} total</p>
      </div>
    </section>
  );
}
