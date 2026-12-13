"use client";

// Menjaga data jadwal tetap terbaru saat ada perubahan dari tab/perangkat lain.
// Cara kerjanya mirip Laravel Echo + Reverb: halaman mendengarkan channel privat milik user lewat Pusher,
// lalu memanggil `refresh()` setiap ada event. Bila kunci Pusher belum diisi, data diperiksa ulang tiap 10 detik.

import { useEffect } from "react";
import { scheduleChannel, SCHEDULE_CHANGED } from "@/lib/jadwal/realtimeChannels";

const POLL_INTERVAL_MS = 10_000;

/**
 * @param refresh Fungsi untuk mengambil ulang data jadwal.
 * @param userId  ID user yang sedang login, dipakai untuk nama channel. Kosong selama sesi belum dimuat.
 */
export function useScheduleSync(refresh: () => void, userId: string | undefined) {
  useEffect(() => {
    // 1. Ambil ulang data saat user kembali ke tab ini (menutup event yang mungkin terlewat).
    const refreshIfVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", refreshIfVisible);
    window.addEventListener("focus", refreshIfVisible);

    // 2. Dengarkan perubahan: lewat Pusher bila tersedia, kalau tidak, periksa berkala.
    const pusherKey = process.env.NEXT_PUBLIC_PUSHER_KEY;
    const stopListening = pusherKey && userId
      ? listenWithPusher(pusherKey, userId, refresh)
      : pollEvery(POLL_INTERVAL_MS, refreshIfVisible);

    // 3. Bersihkan semuanya saat halaman ditutup.
    return () => {
      stopListening();
      document.removeEventListener("visibilitychange", refreshIfVisible);
      window.removeEventListener("focus", refreshIfVisible);
    };
  }, [refresh, userId]);
}

/** Jalankan `callback` setiap `ms` milidetik. Mengembalikan fungsi untuk berhenti. */
function pollEvery(ms: number, callback: () => void) {
  const timer = setInterval(callback, ms);
  return () => clearInterval(timer);
}

/** Berlangganan channel jadwal milik user di Pusher. Mengembalikan fungsi untuk berhenti. */
function listenWithPusher(key: string, userId: string, onChange: () => void) {
  let client: { disconnect(): void } | null = null;
  let stopped = false;

  // Library Pusher dimuat hanya saat dibutuhkan, supaya halaman awal tetap ringan.
  import("pusher-js").then(({ default: Pusher }) => {
    if (stopped) return; // halaman sudah ditutup sebelum library selesai dimuat
    const pusher = new Pusher(key, {
      cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER!,
      channelAuthorization: { endpoint: "/api/pusher/auth", transport: "ajax" },
    });
    pusher.subscribe(scheduleChannel(userId)).bind(SCHEDULE_CHANGED, onChange);
    client = pusher;
  });

  return () => {
    stopped = true;
    client?.disconnect();
  };
}
