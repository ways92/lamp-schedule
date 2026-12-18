// Query transaksi (khusus server). Tidak memeriksa login: pemanggil (route API / server action) yang wajib memeriksa.
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { whereTransaksi } from "@/lib/keuangan/filterTransaksi";
import { CreateTransaksiSchema, type CreateTransaksiInput, type TransaksiFilter } from "@/lib/keuangan/validasi";

const dataTersimpan = (input: CreateTransaksiInput) => {
  const v = CreateTransaksiSchema.parse(input);
  return {
    tanggal: v.tanggal,
    tipe: v.tipe,
    kategori: v.kategori,
    jumlahEkspektasi: v.jumlahEkspektasi || 0,
    jumlah: v.jumlah,
    akun: v.akun,
    keterangan: v.keterangan || null,
    buktiUrl: v.buktiUrl || null,
  };
};

// Pesan error zod digabung agar bisa langsung ditampilkan ke pengguna
const pesanGagal = (aksi: string, error: unknown) =>
  error instanceof z.ZodError
    ? new Error(`Validasi gagal: ${error.errors.map((e) => e.message).join(", ")}`)
    : new Error(`${aksi}: ${(error as Error).message}`);

export async function buatTransaksi(input: CreateTransaksiInput) {
  try {
    return await prisma.transaksi.create({ data: dataTersimpan(input) });
  } catch (error) {
    throw pesanGagal("Gagal membuat transaksi", error);
  }
}

export async function ubahTransaksi(id: string, input: CreateTransaksiInput) {
  try {
    return await prisma.transaksi.update({ where: { id }, data: dataTersimpan(input) });
  } catch (error) {
    throw pesanGagal("Gagal memperbarui transaksi", error);
  }
}

export async function daftarTransaksi(filter: TransaksiFilter) {
  try {
    const { page = 1, limit = 20 } = filter;
    const where = whereTransaksi(filter);
    const [data, total] = await Promise.all([
      prisma.transaksi.findMany({ where, orderBy: { tanggal: "desc" }, take: limit, skip: (page - 1) * limit }),
      prisma.transaksi.count({ where }),
    ]);
    return { data, total };
  } catch (error) {
    throw new Error(`Gagal mengambil transaksi: ${(error as Error).message}`);
  }
}

/** Ringkasan SEMUA transaksi sesuai filter (bukan hanya satu halaman), per tipe x akun. */
export async function ringkasanSaldo(filter: TransaksiFilter) {
  const grup = await prisma.transaksi.groupBy({
    by: ["tipe", "akun"],
    where: whereTransaksi(filter),
    _sum: { jumlah: true, jumlahEkspektasi: true },
  });
  const jumlahkan = (cocok: (g: (typeof grup)[number]) => boolean, kunci: "jumlah" | "jumlahEkspektasi") =>
    grup.filter(cocok).reduce((a, g) => a + (g._sum[kunci] ?? 0), 0);
  const perAkun = (akun: "CASH" | "DEBIT" | null) => ({
    masuk: jumlahkan((g) => g.akun === akun && g.tipe === "PEMASUKAN", "jumlah"),
    keluar: jumlahkan((g) => g.akun === akun && g.tipe === "PENGELUARAN", "jumlah"),
  });
  return {
    masuk: { ekspektasi: jumlahkan((g) => g.tipe === "PEMASUKAN", "jumlahEkspektasi"), aktual: jumlahkan((g) => g.tipe === "PEMASUKAN", "jumlah") },
    keluar: { ekspektasi: jumlahkan((g) => g.tipe === "PENGELUARAN", "jumlahEkspektasi"), aktual: jumlahkan((g) => g.tipe === "PENGELUARAN", "jumlah") },
    // saldo aktual per akun, seperti tabel Tunai/Debit/Gabungan di spreadsheet
    perAkun: { CASH: perAkun("CASH"), DEBIT: perAkun("DEBIT"), KOSONG: perAkun(null) },
  };
}

/** Semua id yang bisa dihapus (bukan sumberAuto) sesuai filter, untuk "pilih semua". */
export async function idSesuaiFilter(filter: TransaksiFilter) {
  const rows = await prisma.transaksi.findMany({
    where: { ...whereTransaksi(filter), sumberAuto: false },
    select: { id: true },
    orderBy: { tanggal: "desc" },
  });
  return rows.map((r) => r.id);
}

/** Hapus satu transaksi. Transaksi otomatis dari jurnal ditolak. */
export async function hapusTransaksi(id: string) {
  try {
    const tx = await prisma.transaksi.findUnique({ where: { id } });
    if (!tx) return { success: false, message: "Transaksi tidak ditemukan" };
    if (tx.sumberAuto) {
      return {
        success: false,
        message: "Transaksi ini di-generate otomatis dari jurnal. Hapus entri jurnal terkait untuk menghapus transaksi ini.",
      };
    }
    await prisma.transaksi.delete({ where: { id } });
    return { success: true, message: "Transaksi berhasil dihapus" };
  } catch (error) {
    return { success: false, message: (error as Error).message };
  }
}

/** Hapus banyak transaksi. Transaksi otomatis dari jurnal (sumberAuto) dilewati. */
export async function hapusBanyakTransaksi(ids: string[]) {
  const { count } = await prisma.transaksi.deleteMany({ where: { id: { in: ids }, sumberAuto: false } });
  return { dihapus: count, dilewati: ids.length - count };
}
