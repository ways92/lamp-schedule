import { prisma } from "@/lib/prisma";
import { z } from "zod";
import dayjs from "dayjs";
import { TipeTransaksi, KategoriTransaksi } from "@prisma/client";

// Zod validation schemas
export const CreateTransaksiSchema = z.object({
  tanggal: z.preprocess((val) => (val instanceof Date ? val : new Date(val as string)), z.date()),
  tipe: z.nativeEnum(TipeTransaksi),
  kategori: z.nativeEnum(KategoriTransaksi),
  jumlah: z.number().min(1, "Jumlah minimal harus Rp 1"),
  keterangan: z.string().max(200, "Keterangan maksimal 200 karakter").optional().nullable(),
  buktiUrl: z.string().url("Format bukti URL tidak valid").optional().nullable().or(z.literal("")),
});

export type CreateTransaksiInput = z.infer<typeof CreateTransaksiSchema>;

export async function createTransaksi(data: CreateTransaksiInput) {
  try {
    const validated = CreateTransaksiSchema.parse(data);
    const newTransaksi = await prisma.transaksi.create({
      data: {
        tanggal: validated.tanggal,
        tipe: validated.tipe,
        kategori: validated.kategori,
        jumlah: validated.jumlah,
        keterangan: validated.keterangan || null,
        buktiUrl: validated.buktiUrl || null,
      },
    });
    return newTransaksi;
  } catch (error) {
    if (error instanceof z.ZodError) {
      throw new Error(`Validasi gagal: ${error.errors.map((e) => e.message).join(", ")}`);
    }
    throw new Error(`Gagal membuat transaksi: ${(error as Error).message}`);
  }
}

export interface TransaksiFilter {
  tipe?: TipeTransaksi;
  kategori?: KategoriTransaksi;
  bulan?: string; // "YYYY-MM"
  page?: number;
  limit?: number;
}

export async function getTransaksi(filter: TransaksiFilter) {
  try {
    const { tipe, kategori, bulan, page = 1, limit = 20 } = filter;
    const offset = (page - 1) * limit;

    const where: any = {};

    if (tipe) {
      where.tipe = tipe;
    }
    if (kategori) {
      where.kategori = kategori;
    }
    if (bulan) {
      const start = dayjs(bulan).startOf("month").toDate();
      const end = dayjs(bulan).endOf("month").toDate();
      where.tanggal = {
        gte: start,
        lte: end,
      };
    }

    const [data, total] = await Promise.all([
      prisma.transaksi.findMany({
        where,
        orderBy: { tanggal: "desc" },
        take: limit,
        skip: offset,
      }),
      prisma.transaksi.count({ where }),
    ]);

    return { data, total };
  } catch (error) {
    throw new Error(`Gagal mengambil transaksi: ${(error as Error).message}`);
  }
}

export async function getSummaryKeuangan(bulan: string) {
  try {
    const start = dayjs(bulan).startOf("month").toDate();
    const end = dayjs(bulan).endOf("month").toDate();

    // 1. Ambil semua transaksi bulan itu
    const transaksi = await prisma.transaksi.findMany({
      where: {
        tanggal: {
          gte: start,
          lte: end,
        },
      },
    });

    let totalPemasukan = 0;
    let totalPengeluaran = 0;
    const categoryTotals: Record<string, number> = {};

    transaksi.forEach((t) => {
      if (t.tipe === TipeTransaksi.PEMASUKAN) {
        totalPemasukan += t.jumlah;
      } else {
        totalPengeluaran += t.jumlah;
        categoryTotals[t.kategori] = (categoryTotals[t.kategori] || 0) + t.jumlah;
      }
    });

    const labaBersih = totalPemasukan - totalPengeluaran;
    const marginPersen = totalPemasukan > 0 ? (labaBersih / totalPemasukan) * 100 : 0;

    // 2. Ambil data dari CatatanPanen untuk HPP dan BEP
    const panen = await prisma.catatanPanen.findMany({
      where: {
        tanggal: {
          gte: start,
          lte: end,
        },
      },
    });

    const totalKg = panen.reduce((acc, curr) => acc + curr.totalKg, 0);
    const totalNilaiJual = panen.reduce((acc, curr) => acc + curr.totalKg * curr.hargaPerKg, 0);
    const hargaJualRataRata = totalKg > 0 ? totalNilaiJual / totalKg : 0;

    const hppPerKg = totalKg > 0 ? totalPengeluaran / totalKg : 0;
    const bepKg = hargaJualRataRata > 0 ? totalPengeluaran / hargaJualRataRata : 0;

    const breakdown = Object.entries(categoryTotals).map(([kategori, jumlah]) => ({
      kategori,
      jumlah,
    }));

    return {
      totalPemasukan,
      totalPengeluaran,
      labaBersih,
      marginPersen,
      hppPerKg,
      bepKg,
      breakdown,
    };
  } catch (error) {
    throw new Error(`Gagal mengambil ringkasan keuangan: ${(error as Error).message}`);
  }
}

export async function autoImportDariJurnal(bulan: string) {
  try {
    const start = dayjs(bulan).startOf("month").toDate();
    const end = dayjs(bulan).endOf("month").toDate();

    // 1. Ambil jurnal aktivitas bulan ini
    const jurnal = await prisma.jurnalAktivitas.findMany({
      where: {
        tanggal: {
          gte: start,
          lte: end,
        },
        tipe: {
          in: ["PEMUPUKAN", "HAMA", "PANEN"],
        },
      },
    });

    // 2. Ambil transaksi yang sudah di-import untuk menghindari duplikasi
    const importedIds = await prisma.transaksi.findMany({
      where: {
        sumberAuto: true,
        idReferensi: {
          not: null,
        },
      },
      select: {
        idReferensi: true,
      },
    });

    const importedSet = new Set(importedIds.map((t) => t.idReferensi));
    let imported = 0;
    let skipped = 0;

    for (const j of jurnal) {
      if (importedSet.has(j.id)) {
        skipped++;
        continue;
      }

      const detail: any = j.detailTeknis || {};

      if (j.tipe === "PEMUPUKAN" || j.tipe === "HAMA") {
        const kategori = j.tipe === "PEMUPUKAN" ? KategoriTransaksi.PUPUK : KategoriTransaksi.PESTISIDA;
        const jumlah = typeof detail.harga === "number" ? detail.harga : 0;

        await prisma.transaksi.create({
          data: {
            tanggal: j.tanggal,
            tipe: TipeTransaksi.PENGELUARAN,
            kategori,
            jumlah,
            keterangan: `Auto-import ${j.tipe}: ${detail.keterangan || "Tanpa rincian"}`,
            idReferensi: j.id,
            sumberAuto: true,
          },
        });
        imported++;
      } else if (j.tipe === "PANEN") {
        const bobot = typeof detail.bobot === "number" ? detail.bobot : 0;
        const hargaPerKg = typeof detail.hargaPerKg === "number" ? detail.hargaPerKg : 0;
        const jumlah = bobot * hargaPerKg;

        await prisma.transaksi.create({
          data: {
            tanggal: j.tanggal,
            tipe: TipeTransaksi.PEMASUKAN,
            kategori: KategoriTransaksi.PENJUALAN_BUAH,
            jumlah,
            keterangan: `Auto-import PANEN: ${bobot} kg @ Rp ${hargaPerKg}/kg`,
            idReferensi: j.id,
            sumberAuto: true,
          },
        });
        imported++;
      }
    }

    return { imported, skipped };
  } catch (error) {
    throw new Error(`Gagal melakukan auto-import: ${(error as Error).message}`);
  }
}

export async function deleteTransaksi(id: string) {
  try {
    const tx = await prisma.transaksi.findUnique({
      where: { id },
    });

    if (!tx) {
      return { success: false, message: "Transaksi tidak ditemukan" };
    }

    if (tx.sumberAuto) {
      throw new Error(
        "Transaksi ini di-generate otomatis dari jurnal. Hapus entri jurnal terkait untuk menghapus transaksi ini."
      );
    }

    await prisma.transaksi.delete({
      where: { id },
    });

    return { success: true, message: "Transaksi berhasil dihapus" };
  } catch (error) {
    return { success: false, message: (error as Error).message };
  }
}
