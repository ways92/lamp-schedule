import type { CSSProperties } from "react";
import Link from "next/link";
import Image from "next/image";
import dayjs from "dayjs";
import { getServerSession } from "next-auth";
import LogoutButton from "@/components/auth/LogoutButton";
import { formatIDR } from "@/components/keuangan/MetrikKeuangan";
import { authOptions } from "@/lib/authOptions";
import { getSchedules } from "@/actions/schedule-actions";
import { getSummaryKeuangan } from "@/actions/keuangan-actions";
import { getLampStatus, type LampStatus } from "@/lib/jadwal/lampStatus";

const TZ = "Asia/Jakarta";
const fmtDate = (d: Date, opts: Intl.DateTimeFormatOptions) => d.toLocaleDateString("id-ID", { timeZone: TZ, ...opts });

function greeting(now: Date) {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: TZ }).format(now));
  if (hour < 11) return "Selamat pagi";
  if (hour < 15) return "Selamat siang";
  if (hour < 18) return "Selamat sore";
  return "Selamat malam";
}

// Ikon SVG langsung (ikon antd butuh client component)
const BulbIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="w-6 h-6" aria-hidden>
    <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1.1 2V16h5v-.2c.1-.8.5-1.5 1.1-2A6 6 0 0 0 12 3Z" />
  </svg>
);
const WalletIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="w-6 h-6" aria-hidden>
    <path d="M3 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v1M3 7v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2H5a2 2 0 0 1-2-2Z" />
    <circle cx="16.5" cy="13.5" r="1.2" fill="currentColor" stroke="none" />
  </svg>
);
const BookIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="w-6 h-6" aria-hidden>
    <path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2V5ZM4 21a2 2 0 0 1 2-2h13v2H6" />
  </svg>
);
const Arrow = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4 transition-transform group-hover:translate-x-1" aria-hidden>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

function LampTile({ status }: { status: LampStatus | null }) {
  // tahun hanya ditampilkan bila beda dengan tahun ini (mis. jadwal berikutnya di Januari)
  const short = (d: Date) =>
    fmtDate(d, { weekday: "long", day: "numeric", month: "long", ...(fmtDate(d, { year: "numeric" }) !== fmtDate(new Date(), { year: "numeric" }) && { year: "numeric" }) });
  const view =
    !status ? { pill: "Tidak tersedia", dot: "bg-stone-400", title: "—", note: "Jadwal lampu gagal dimuat." }
    : status.phase === "on" ? { pill: "Menyala", dot: "bg-amber-400 animate-pulse", title: `Hari ${status.day} dari ${status.totalDays}`, note: `Nyala sampai ${short(status.until)}` }
    : status.phase === "rest" ? { pill: "Istirahat", dot: "bg-sky-400", title: `Hari ${status.day} dari ${status.totalDays}`, note: `Lampu mati sampai ${short(status.until)}` }
    : status.phase === "upcoming" ? { pill: "Terjadwal", dot: "bg-stone-400", title: "Belum menyala", note: `Mulai ${short(status.startsOn)}` }
    : { pill: "Kosong", dot: "bg-stone-300", title: "Belum ada jadwal", note: "Buat jadwal penyinaran pertama Anda." };
  const progress = status && (status.phase === "on" || status.phase === "rest") ? (status.day / status.totalDays) * 100 : 0;

  return (
    <div className="rounded-3xl bg-white border border-stone-200 p-5 sm:p-6">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-stone-500 m-0">Lampu hari ini</p>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-stone-100 px-2.5 py-1 text-xs font-semibold text-stone-700">
          <span className={`w-1.5 h-1.5 rounded-full ${view.dot}`} />
          {view.pill}
        </span>
      </div>
      <p className="mt-3 mb-0 text-2xl sm:text-3xl font-black tracking-tight text-stone-900">{view.title}</p>
      <p className="mt-1 mb-0 text-sm text-stone-500">{view.note}</p>
      {progress > 0 && (
        <div className="mt-4 h-1.5 rounded-full bg-stone-100 overflow-hidden" role="progressbar" aria-valuenow={Math.round(progress)} aria-valuemin={0} aria-valuemax={100} aria-label="Progres fase lampu">
          <div className={`anim-grow-x h-full rounded-full ${status?.phase === "on" ? "bg-amber-400" : "bg-sky-400"}`} style={{ width: `${progress}%` }} />
        </div>
      )}
    </div>
  );
}

function ProfitTile({ summary, month }: { summary: { totalPemasukan: number; totalPengeluaran: number; labaBersih: number } | null; month: string }) {
  const positive = (summary?.labaBersih ?? 0) >= 0;
  return (
    <div className="rounded-3xl bg-white border border-stone-200 p-5 sm:p-6">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-stone-500 m-0">Laba bersih · {month}</p>
      <p className={`mt-3 mb-0 text-2xl sm:text-3xl font-black tracking-tight tabular-nums ${!summary ? "text-stone-900" : positive ? "text-green-700" : "text-pink-700"}`}>
        {summary ? formatIDR(summary.labaBersih) : "—"}
      </p>
      <p className="mt-1 mb-0 text-sm text-stone-500 tabular-nums">
        {summary ? <>Masuk {formatIDR(summary.totalPemasukan)} · Keluar {formatIDR(summary.totalPengeluaran)}</> : "Data keuangan gagal dimuat."}
      </p>
    </div>
  );
}

export default async function Dashboard() {
  const now = new Date();
  const month = dayjs().format("YYYY-MM");
  const [session, schedules, summary] = await Promise.all([
    getServerSession(authOptions),
    getSchedules().catch(() => null),
    getSummaryKeuangan(month).catch(() => null),
  ]);
  const lampStatus = schedules ? getLampStatus(schedules, now) : null;
  const firstName = session?.user?.name?.split(" ")[0];
  const monthName = fmtDate(now, { month: "long" });

  return (
    <div className="finance-ui min-h-screen bg-[#f4f1ec] text-stone-900">
      {/* Navbar */}
      <nav className="sticky top-0 z-50 border-b border-stone-200/70 bg-[#f4f1ec]/80 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 md:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white border border-stone-200 flex items-center justify-center shadow-sm">
              <Image unoptimized src="/images/img-dragon.png" alt="" width={28} height={28} className="object-contain" />
            </div>
            <div className="leading-tight">
              <p className="m-0 text-base font-black tracking-tight">Naga Dashboard</p>
              <p className="m-0 text-[11px] text-stone-500">Kebun buah naga</p>
            </div>
          </div>
          <LogoutButton />
        </div>
      </nav>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 md:px-8 py-8 sm:py-12 space-y-8 sm:space-y-10">
        {/* Sapaan */}
        <section className="anim-rise">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-stone-500 m-0">
            {fmtDate(now, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
          </p>
          <h1 className="mt-2 mb-0 text-3xl sm:text-4xl md:text-5xl font-black tracking-tight">
            {greeting(now)}{firstName ? `, ${firstName}` : ""}.
          </h1>
          <p className="mt-2 mb-0 text-stone-500 max-w-xl">Ringkasan kebun hari ini dan menu untuk mengelola operasional Anda.</p>
        </section>

        {/* Ringkasan cepat */}
        <section className="anim-rise grid gap-4 sm:grid-cols-2" style={{ "--d": "80ms" } as CSSProperties} aria-label="Ringkasan hari ini">
          <LampTile status={lampStatus} />
          <ProfitTile summary={summary} month={monthName} />
        </section>

        {/* Menu */}
        <section className="anim-rise space-y-4" style={{ "--d": "160ms" } as CSSProperties}>
          <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-stone-500 m-0">Menu</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {/* Kartu gelap: penyinaran lampu malam */}
            <Link
              href="/lamp-schedule"
              className="group relative overflow-hidden rounded-3xl bg-stone-900 p-6 sm:p-8 text-white transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_20px_40px_-20px_rgba(28,25,23,0.7)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
            >
              <div className="pointer-events-none absolute -top-16 -right-16 w-56 h-56 rounded-full bg-amber-400/25 blur-3xl transition-opacity group-hover:opacity-100 opacity-70" />
              <div className="relative">
                <div className="w-12 h-12 rounded-2xl bg-amber-400/15 text-amber-300 flex items-center justify-center ring-1 ring-amber-300/30">
                  <BulbIcon />
                </div>
                <h3 className="mt-6 mb-0 text-2xl font-black tracking-tight">Jadwal Lampu Naga</h3>
                <p className="mt-2 mb-0 text-stone-300 text-sm leading-relaxed max-w-md">
                  Atur penyinaran malam untuk memicu bunga di luar musim. Tambah jadwal, pantau fase nyala dan istirahat, dan perkirakan waktu panen.
                </p>
                <div className="mt-5 flex flex-wrap gap-2 text-xs">
                  <span className="rounded-full bg-white/10 px-3 py-1">20 hari nyala</span>
                  <span className="rounded-full bg-white/10 px-3 py-1">10 hari istirahat</span>
                </div>
                <span className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-amber-300">
                  Buka jadwal <Arrow />
                </span>
              </div>
            </Link>

            {/* Kartu terang: keuangan */}
            <Link
              href="/keuangan"
              className="group relative overflow-hidden rounded-3xl bg-white border border-stone-200 p-6 sm:p-8 transition-all duration-300 hover:-translate-y-1 hover:border-stone-900 hover:shadow-[0_20px_40px_-24px_rgba(28,25,23,0.45)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900"
            >
              <div className="pointer-events-none absolute -top-16 -right-16 w-56 h-56 rounded-full bg-green-300/30 blur-3xl transition-opacity group-hover:opacity-100 opacity-70" />
              <div className="relative">
                <div className="w-12 h-12 rounded-2xl bg-green-50 text-green-700 flex items-center justify-center ring-1 ring-green-200">
                  <WalletIcon />
                </div>
                <h3 className="mt-6 mb-0 text-2xl font-black tracking-tight text-stone-900">Keuangan & Analitik</h3>
                <p className="mt-2 mb-0 text-stone-500 text-sm leading-relaxed max-w-md">
                  Catat arus kas kebun, pantau laba-rugi bersih, HPP, dan BEP, serta lihat prediksi arus kas bulan depan secara otomatis.
                </p>
                <span className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-stone-900">
                  Buka keuangan <Arrow />
                </span>
              </div>
            </Link>

            {/* Kartu lebar: panduan budidaya */}
            <Link
              href="/panduan"
              className="group relative overflow-hidden rounded-3xl bg-white border border-stone-200 p-6 sm:p-8 md:col-span-2 transition-all duration-300 hover:-translate-y-1 hover:border-stone-900 hover:shadow-[0_20px_40px_-24px_rgba(28,25,23,0.45)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900"
            >
              <div className="pointer-events-none absolute -top-16 -right-16 w-56 h-56 rounded-full bg-pink-300/30 blur-3xl transition-opacity group-hover:opacity-100 opacity-70" />
              <div className="relative">
                <div className="w-12 h-12 rounded-2xl bg-pink-50 text-pink-600 flex items-center justify-center ring-1 ring-pink-200">
                  <BookIcon />
                </div>
                <h3 className="mt-6 mb-0 text-2xl font-black tracking-tight text-stone-900">Panduan Budidaya</h3>
                <p className="mt-2 mb-0 text-stone-500 text-sm leading-relaxed max-w-2xl">
                  Rangkuman jurnal riset buah naga terbaru dari seluruh dunia, dalam Bahasa Indonesia atau English.
                </p>
                <span className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-stone-900">
                  Buka panduan <Arrow />
                </span>
              </div>
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
