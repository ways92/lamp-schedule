"use client";

// Halaman Jadwal Lampu (/jadwal-lampu).
// File ini hanya merangkai bagian-bagian halaman; isi tiap bagian ada di src/components/jadwal/.

import Link from "next/link";
import { ConfigProvider } from "antd";
import idID from "antd/es/locale/id_ID";
import { useSession } from "next-auth/react";
import { useSchedule } from "@/hooks/useSchedule";
import { useScheduleSync } from "@/hooks/useScheduleSync";
import TonightCard from "@/components/jadwal/TonightCard";
import NewCycleForm from "@/components/jadwal/NewCycleForm";
import CycleTable from "@/components/jadwal/CycleTable";
import { displayFont } from "@/components/jadwal/displayFont";

export default function JadwalLampuPage() {
  // Data jadwal + aksi tambah/ubah/hapus.
  const state = useSchedule();
  // Perbarui data otomatis bila jadwal diubah dari tab/perangkat lain.
  const userId = useSession().data?.user?.id;
  useScheduleSync(state.refresh, userId);

  return (
    <ConfigProvider locale={idID} theme={{ token: { colorPrimary: "#1c1917", borderRadius: 12 } }}>
      <div className="finance-ui min-h-screen bg-[#f4f1ec] text-stone-900">
        <main className="max-w-5xl mx-auto px-4 sm:px-6 md:px-8 py-8 sm:py-12 space-y-6">
          <Header />

          {state.loading ? (
            <LoadingPlaceholder />
          ) : (
            <>
              <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
                <TonightCard schedules={state.schedule} />
                <NewCycleForm onAdd={state.addNewSchedule} busy={state.isPending} />
              </div>
              <CycleTable state={state} />
            </>
          )}
        </main>
      </div>
    </ConfigProvider>
  );
}

/** Judul halaman, tombol kembali, penanda Live, dan link ke tampilan lama. */
function Header() {
  return (
    <header className="anim-rise flex items-center gap-3">
      <Link href="/dashboard" aria-label="Ke Dashboard" className="w-9 h-9 rounded-full bg-white border border-stone-200 flex items-center justify-center hover:border-stone-900">←</Link>
      <div className="flex-1">
        <h1 className={`${displayFont.className} m-0 text-xl md:text-2xl font-extrabold tracking-tight`}>Jadwal Lampu</h1>
        <p className="m-0 text-xs text-stone-500">Penyinaran malam untuk memicu bunga buah naga di luar musim.</p>
      </div>
      <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-white border border-stone-200 px-3 py-1 text-xs font-semibold text-stone-600" title="Perubahan dari perangkat lain muncul otomatis">
        <span className="relative flex w-2 h-2">
          <span className="absolute inset-0 rounded-full bg-green-500 animate-ping opacity-60" />
          <span className="relative w-2 h-2 rounded-full bg-green-500" />
        </span>
        Live
      </span>
      <Link href="/lamp-schedule" className="text-xs font-semibold text-stone-500 underline underline-offset-2 hover:text-stone-900">Tampilan lama</Link>
    </header>
  );
}

/** Kotak abu-abu berkedip selama data pertama kali dimuat. */
function LoadingPlaceholder() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Memuat jadwal">
      <div className="h-72 rounded-[2rem] bg-stone-900/90 animate-pulse" />
      <div className="h-48 rounded-[2rem] bg-white animate-pulse" />
    </div>
  );
}
