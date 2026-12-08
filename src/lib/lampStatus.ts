type ScheduleDates = { startLive: Date; endLive: Date; startOff: Date; endOff: Date };

export type LampStatus =
  | { phase: "on" | "rest"; day: number; totalDays: number; until: Date }
  | { phase: "upcoming"; startsOn: Date }
  | { phase: "none" };

// Bandingkan per tanggal kalender WIB, bukan per jam (jadwal disimpan sebagai timestamp)
const jakartaDay = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" }); // YYYY-MM-DD
const dayDiff = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

/** Fase lampu hari ini: menyala, istirahat, akan mulai, atau belum ada jadwal. */
export function getLampStatus(schedules: ScheduleDates[], now = new Date()): LampStatus {
  const today = jakartaDay(now);
  const sorted = [...schedules].sort((a, b) => +a.startLive - +b.startLive);

  for (const s of sorted) {
    const [liveStart, liveEnd, offStart, offEnd] = [s.startLive, s.endLive, s.startOff, s.endOff].map(jakartaDay);
    if (liveStart <= today && today <= liveEnd) {
      return { phase: "on", day: dayDiff(liveStart, today) + 1, totalDays: dayDiff(liveStart, liveEnd) + 1, until: s.endLive };
    }
    if (offStart <= today && today <= offEnd) {
      return { phase: "rest", day: dayDiff(offStart, today) + 1, totalDays: dayDiff(offStart, offEnd) + 1, until: s.endOff };
    }
  }

  const next = sorted.find((s) => jakartaDay(s.startLive) > today);
  return next ? { phase: "upcoming", startsOn: next.startLive } : { phase: "none" };
}
