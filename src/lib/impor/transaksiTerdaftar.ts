import { prisma } from "@/lib/prisma";
import { kunciTransaksi } from "./xlsxTransaksi";

// Tanggal hasil impor disimpan jam 12:00 UTC supaya tidak bergeser hari di zona waktu mana pun.
export const keTanggalDb = (tanggal: string) => new Date(`${tanggal}T12:00:00.000Z`);

// Kunci semua transaksi yang sudah ada di rentang tanggal tsb, untuk mencegah impor ganda.
export async function kunciTerdaftar(tanggal: string[]): Promise<Set<string>> {
  if (tanggal.length === 0) return new Set();
  const urut = [...tanggal].sort();
  const ada = await prisma.transaksi.findMany({
    where: { tanggal: { gte: new Date(`${urut[0]}T00:00:00.000Z`), lte: new Date(`${urut[urut.length - 1]}T23:59:59.999Z`) } },
    select: { tanggal: true, tipe: true, jumlah: true, jumlahEkspektasi: true, keterangan: true },
  });
  return new Set(ada.map((t) => kunciTransaksi({ ...t, tanggal: t.tanggal.toISOString().slice(0, 10) })));
}
