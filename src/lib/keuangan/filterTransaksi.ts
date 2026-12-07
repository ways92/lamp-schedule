import dayjs from "dayjs";
import type { Prisma } from "@prisma/client";
import type { TransaksiFilter } from "@/lib/validations/keuangan";

// Satu sumber filter untuk daftar transaksi dan "pilih semua sesuai filter" (bulk delete).
const AKUN_VALID = ["CASH", "DEBIT", "KOSONG"] as const;
// Nilai ?akun= dari URL -> filter; nilai lain diabaikan
export const akunDariParam = (v: string | null): TransaksiFilter["akun"] =>
  (AKUN_VALID as readonly string[]).includes(v ?? "") ? (v as TransaksiFilter["akun"]) : undefined;

export function whereTransaksi({ tipe, kategori, akun, bulan, startDate, endDate }: TransaksiFilter): Prisma.TransaksiWhereInput {
  const where: Prisma.TransaksiWhereInput = {};
  if (tipe) where.tipe = tipe;
  if (kategori) where.kategori = kategori;
  if (akun) where.akun = akun === "KOSONG" ? null : akun;
  if (bulan) {
    where.tanggal = { gte: dayjs(bulan).startOf("month").toDate(), lte: dayjs(bulan).endOf("month").toDate() };
  }
  if (startDate && endDate) {
    where.tanggal = { gte: dayjs(startDate).startOf("day").toDate(), lte: dayjs(endDate).endOf("day").toDate() };
  }
  return where;
}
