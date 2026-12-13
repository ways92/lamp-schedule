// Fungsi bantu untuk menghitung tanggal siklus lampu.
// Satu siklus = 20 malam lampu menyala, lalu 10 hari istirahat.
// Semua tanggal dihitung dalam zona waktu WIB (Asia/Jakarta).

import dayjs, { type Dayjs } from "dayjs";
import utc from "dayjs/plugin/utc";
import timezone from "dayjs/plugin/timezone";
import "@/config/dateConfig"; // bahasa Indonesia untuk nama hari & bulan
import type { Schedule } from "@/types/schedule";
import type { LampStatus } from "./lampStatus";

dayjs.extend(utc);
dayjs.extend(timezone);

export const TIMEZONE = "Asia/Jakarta";

/** Satu siklus: kapan nyala mulai & selesai, kapan istirahat mulai & selesai. */
export type Cycle = { start: Dayjs; endLive: Dayjs; startOff: Dayjs; endOff: Dayjs };

/** Ubah tanggal apa pun ke waktu WIB. */
export const toWib = (date: Dayjs) => date.tz(TIMEZONE);

/** Tulis tanggal dalam format singkat, misalnya "15 Jan". */
export const formatDate = (date: Dayjs, format = "D MMM") => toWib(date).format(format);

/** Jumlah hari dari `from` sampai `to`, keduanya ikut dihitung (1 Jan – 3 Jan = 3 hari). */
export const countDays = (from: Dayjs, to: Dayjs) =>
  toWib(to).startOf("day").diff(toWib(from).startOf("day"), "day") + 1;

/**
 * Tanggal yang dipilih user disimpan sebagai jam 12 siang WIB.
 * Jam tengah hari aman: bergeser beberapa jam karena zona waktu pun tetap di hari yang sama.
 */
export const toNoonWib = (date: Dayjs) => dayjs.tz(`${date.format("YYYY-MM-DD")} 12:00`, TIMEZONE);

/** Ambil 4 tanggal siklus dari data jadwal. */
export const cycleOf = (schedule: Schedule): Cycle => ({
  start: schedule.startLive,
  endLive: schedule.endLive,
  startOff: schedule.startOff,
  endOff: schedule.endOff,
});

/** Data jadwal dalam bentuk `Date` biasa, sesuai yang diminta `getLampStatus`. */
export const toPlainDates = (schedule: Schedule) => ({
  startLive: schedule.startLive.toDate(),
  endLive: schedule.endLive.toDate(),
  startOff: schedule.startOff.toDate(),
  endOff: schedule.endOff.toDate(),
});

/** Perkiraan panen: 50–55 hari setelah istirahat selesai (rumus yang sama dengan tabel lama). */
export const harvestStart = (cycle: Cycle) => cycle.endOff.add(50, "day");
export const harvestEnd = (cycle: Cycle) => cycle.endOff.add(55, "day");
export const harvestRange = (cycle: Cycle) =>
  `${formatDate(harvestStart(cycle))} – ${formatDate(harvestEnd(cycle), "D MMM YYYY")}`;

/**
 * Hari ini ada di hari ke berapa dalam siklus (mulai dari 0).
 * Hasilnya -1 bila siklus belum mulai atau sudah selesai.
 */
export function todayIndex(cycle: Cycle, status: LampStatus) {
  if (status.phase === "on") return status.day - 1;
  if (status.phase === "rest") return countDays(cycle.start, cycle.endLive) + status.day - 1;
  return -1;
}
