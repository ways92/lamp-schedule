"use server";
// Semua fungsi di file ini bisa dipanggil langsung dari browser (server action),
// jadi setiap fungsi yang diekspor WAJIB memanggil wajibLogin() lebih dulu.
// Isinya sengaja tipis: logika & query ada di src/lib/keuangan/server/.
// Hanya yang dipakai halaman/komponen yang diekspor; route API memanggil src/lib/keuangan/server/ langsung.

import { cache } from "react";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import { hapusTransaksi } from "@/lib/keuangan/server/transaksi";
import { ringkasanBulan } from "@/lib/keuangan/server/ringkasan";
import { dataDashboard, dataLaporan } from "@/lib/keuangan/server/halaman";

// Satu halaman bisa memanggil beberapa fungsi di sini; sesi cukup dibaca sekali per request
const sesiRequest = cache(() => getServerSession(authOptions));

async function wajibLogin() {
  const session = await sesiRequest();
  if (!session?.user) throw new Error("Unauthorized: silakan login ulang");
}

export async function deleteTransaksi(id: string) {
  await wajibLogin();
  return hapusTransaksi(id);
}

export async function getSummaryKeuangan(bulan: string) {
  await wajibLogin();
  return ringkasanBulan(bulan);
}

export async function getDashboardKeuangan(bulan: string) {
  await wajibLogin();
  return dataDashboard(bulan);
}

export async function getLaporanKeuangan(bulan: string) {
  await wajibLogin();
  return dataLaporan(bulan);
}
