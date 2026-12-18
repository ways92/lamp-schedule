import dayjs from "dayjs";
import type { Prisma, TipeTransaksi, KategoriTransaksi } from "@prisma/client";
import type { TransaksiFilter } from "@/lib/keuangan/validasi";

// Satu sumber filter untuk daftar transaksi, ekspor, dan "pilih semua sesuai filter" (bulk delete).
const AKUN_VALID = ["CASH", "DEBIT", "KOSONG"] as const;
// Nilai ?akun= dari URL -> filter; nilai lain diabaikan
export const akunDariParam = (v: string | null): TransaksiFilter["akun"] =>
  (AKUN_VALID as readonly string[]).includes(v ?? "") ? (v as TransaksiFilter["akun"]) : undefined;

/** ?tipe&kategori&akun&bulan&startDate&endDate dari URL -> filter transaksi. */
export const filterDariParams = (sp: URLSearchParams): TransaksiFilter => ({
  tipe: (sp.get("tipe") as TipeTransaksi) || undefined,
  kategori: (sp.get("kategori") as KategoriTransaksi) || undefined,
  akun: akunDariParam(sp.get("akun")),
  bulan: sp.get("bulan") || undefined,
  startDate: sp.get("startDate") || undefined,
  endDate: sp.get("endDate") || undefined,
});

/** ?bulan= yang tidak berformat YYYY-MM (mis. diketik manual) jatuh ke bulan ini, bukan error 500. */
export const bulanDariParam = (v: string | undefined) =>
  /^\d{4}-(0[1-9]|1[0-2])$/.test(v ?? "") ? v! : dayjs().format("YYYY-MM");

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
