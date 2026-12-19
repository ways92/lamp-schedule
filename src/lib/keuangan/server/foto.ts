// Foto bukti transaksi di database (khusus server). Tidak memeriksa login: pemanggil (route API) yang wajib memeriksa.
import { prisma } from "@/lib/prisma";
import { urlFoto } from "@/lib/keuangan/validasi";
import { whereBuahPublik } from "./sawo";

// Pengaman untuk request yang tidak lewat form; dari form, foto sudah diperkecil jadi maksimal 150 KB (kecilkanFoto)
export const MAKS_UKURAN_FOTO = 1024 * 1024;

/** Simpan foto JPEG, kembalikan alamatnya untuk Transaksi.buktiUrl. */
export async function simpanFoto(data: Uint8Array<ArrayBuffer>) {
  const { id } = await prisma.fotoBukti.create({ data: { data }, select: { id: true } });
  return urlFoto(id);
}

export const ambilFoto = (id: string) => prisma.fotoBukti.findUnique({ where: { id }, select: { data: true } });

/** true bila foto dipakai transaksi yang memang tampil di halaman publik /sawo. */
export async function fotoPublik(id: string) {
  return (await prisma.transaksi.count({ where: { ...whereBuahPublik, buktiUrl: urlFoto(id) } })) > 0;
}

/**
 * Hapus foto yang tidak dipakai transaksi mana pun: form dibatalkan, foto diganti, atau transaksinya dihapus.
 * Foto berumur kurang dari 1 hari dibiarkan karena formnya mungkin belum disimpan.
 */
export const bersihkanFotoTakTerpakai = () => prisma.$executeRaw`
  DELETE FROM "FotoBukti" f
  WHERE f."createdAt" < (now() AT TIME ZONE 'utc') - interval '1 day'
    AND NOT EXISTS (SELECT 1 FROM "Transaksi" t WHERE t."buktiUrl" LIKE '%/api/foto/' || f."id")`;
