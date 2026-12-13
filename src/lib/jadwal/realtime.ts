import Pusher from "pusher";
import { scheduleChannel, SCHEDULE_CHANGED } from "./realtimeChannels";

// Setara broadcast() di Laravel Reverb. Pusher memakai protokol yang sama dengan Reverb/Soketi.
// Tanpa env Pusher, realtime nonaktif dan halaman kembali ke polling.
const { PUSHER_APP_ID, PUSHER_SECRET, NEXT_PUBLIC_PUSHER_KEY, NEXT_PUBLIC_PUSHER_CLUSTER } = process.env;

export const pusher =
  PUSHER_APP_ID && PUSHER_SECRET && NEXT_PUBLIC_PUSHER_KEY && NEXT_PUBLIC_PUSHER_CLUSTER
    ? new Pusher({ appId: PUSHER_APP_ID, key: NEXT_PUBLIC_PUSHER_KEY, secret: PUSHER_SECRET, cluster: NEXT_PUBLIC_PUSHER_CLUSTER, useTLS: true })
    : null;

/** Beri tahu semua tab/perangkat milik user bahwa jadwalnya berubah. Isi event kosong: klien mengambil ulang data lewat jalur yang sudah terautentikasi. */
export async function broadcastScheduleChanged(userId: string) {
  try {
    await pusher?.trigger(scheduleChannel(userId), SCHEDULE_CHANGED, {});
  } catch (error) {
    console.error("Broadcast jadwal gagal", error); // jangan gagalkan penyimpanan data hanya karena realtime bermasalah
  }
}
