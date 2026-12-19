// Data halaman publik /sawo (khusus server). Halaman ini dibuka TANPA login:
// kembalikan hanya tanggal, nama buah, nominal, dan foto. Jangan tambahkan kolom lain tanpa sengaja.
import { TipeTransaksi, type Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

// Kata yang dicari di keterangan. Tambah buah baru cukup di sini.
const BUAH = ["Sawo", "Pelem"];

/** Transaksi yang boleh dilihat umum. Dipakai daftar /sawo dan izin membuka fotonya (/api/foto). */
export const whereBuahPublik: Prisma.TransaksiWhereInput = {
  tipe: TipeTransaksi.PEMASUKAN,
  OR: BUAH.map((b) => ({ keterangan: { contains: b, mode: "insensitive" } })),
};

export interface ItemSawo {
  id: string; // penanda baris, supaya accordion yang terbuka tidak berpindah saat daftar berubah
  buah: string; // mis. "Sawo"; keterangan yang menyebut keduanya: "Sawo & Pelem"
  tanggal: string; // sudah diformat, mis. "1 Desember 2026"
  nominal: number; // lunas: uang yang diterima; belum lunas: sisa yang harus dibayar
  foto: string | null;
}

// Zona waktu ditulis jelas karena server production memakai UTC
const formatTanggal = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" });

export interface DataSawo {
  belum: ItemSawo[];
  sudah: ItemSawo[];
}

/** Uang masuk yang keterangannya menyebut salah satu BUAH, terlama dulu. Lunas = aktual sudah mencapai catatan. */
export async function dataSawo(): Promise<DataSawo> {
  const rows = await prisma.transaksi.findMany({
    where: whereBuahPublik,
    select: { id: true, keterangan: true, tanggal: true, jumlah: true, jumlahEkspektasi: true, buktiUrl: true },
    orderBy: [{ tanggal: "asc" }, { id: "asc" }], // id: urutan tetap untuk tanggal yang sama
  });

  const belum: ItemSawo[] = [];
  const sudah: ItemSawo[] = [];
  for (const r of rows) {
    const keterangan = r.keterangan?.toLowerCase() ?? "";
    const lunas = r.jumlah > 0 && r.jumlah >= r.jumlahEkspektasi;
    (lunas ? sudah : belum).push({
      id: r.id,
      buah: BUAH.filter((b) => keterangan.includes(b.toLowerCase())).join(" & "),
      tanggal: formatTanggal.format(r.tanggal),
      nominal: lunas ? r.jumlah : r.jumlahEkspektasi - r.jumlah,
      foto: r.buktiUrl || null,
    });
  }
  return { belum, sudah };
}
