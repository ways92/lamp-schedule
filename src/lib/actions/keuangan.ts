"use server";
// Semua fungsi di file ini bisa dipanggil langsung dari browser (server action),
// jadi setiap fungsi yang diekspor WAJIB memanggil wajibLogin() lebih dulu.

import { prisma } from "@/lib/prisma";
import dayjs from "dayjs";
import { TipeTransaksi, KategoriTransaksi } from "@prisma/client";
import { z } from "zod";
import { cache } from "react";
import { getServerSession } from "next-auth";
import { authOptions } from "@/utils/authOptions";

// 🌟 IMPORT SKEMA DARI FILE VALIDASI YANG BARU
import { whereTransaksi } from "@/lib/keuangan/filterTransaksi";
import { CreateTransaksiSchema, CreateTransaksiInput, TransaksiFilter } from "@/lib/validations/keuangan";

// Satu halaman bisa memanggil beberapa fungsi di sini; sesi cukup dibaca sekali per request
const sesiRequest = cache(() => getServerSession(authOptions));

async function wajibLogin() {
  const session = await sesiRequest();
  if (!session?.user) throw new Error("Unauthorized: silakan login ulang");
}

export async function createTransaksi(data: CreateTransaksiInput) {
  await wajibLogin();
  try {
    const validated = CreateTransaksiSchema.parse(data);
    const newTransaksi = await prisma.transaksi.create({
      data: {
        tanggal: validated.tanggal,
        tipe: validated.tipe,
        kategori: validated.kategori,
        jumlahEkspektasi: validated.jumlahEkspektasi || 0,
        jumlah: validated.jumlah,
        akun: validated.akun,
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

export async function updateTransaksi(id: string, data: CreateTransaksiInput) {
  await wajibLogin();
  try {
    const validated = CreateTransaksiSchema.parse(data);
    const updated = await prisma.transaksi.update({
      where: { id },
      data: {
        tanggal: validated.tanggal,
        tipe: validated.tipe,
        kategori: validated.kategori,
        jumlahEkspektasi: validated.jumlahEkspektasi || 0,
        jumlah: validated.jumlah,
        akun: validated.akun,
        keterangan: validated.keterangan || null,
        buktiUrl: validated.buktiUrl || null,
      },
    });
    return updated;
  } catch (error) {
    if (error instanceof z.ZodError) {
      throw new Error(`Validasi gagal: ${error.errors.map((e) => e.message).join(", ")}`);
    }
    throw new Error(`Gagal memperbarui transaksi: ${(error as Error).message}`);
  }
}

export async function getTransaksi(filter: TransaksiFilter) {
  await wajibLogin();
  try {
    const { page = 1, limit = 20 } = filter;
    const offset = (page - 1) * limit;
    const where = whereTransaksi(filter);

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
  await wajibLogin();
  try {
    const start = dayjs(bulan).startOf("month").toDate();
    const end = dayjs(bulan).endOf("month").toDate();

    // dua query sekaligus: tiap query ke DB ~150 ms, jadi jangan menunggu satu per satu
    const [transaksi, panen] = await Promise.all([
      prisma.transaksi.findMany({
        where: { tanggal: { gte: start, lte: end } },
        select: { tipe: true, kategori: true, jumlah: true },
      }),
      prisma.catatanPanen.findMany({
        where: { tanggal: { gte: start, lte: end } },
        select: { totalKg: true, hargaPerKg: true },
      }),
    ]);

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

/** Total masuk, keluar, dan laba per bulan untuk `jumlahBulan` bulan yang berakhir di `bulanAkhir` (YYYY-MM), dengan satu query. */
export async function getTrenLaba(bulanAkhir: string, jumlahBulan = 12) {
  await wajibLogin();
  const bulanList = Array.from({ length: jumlahBulan }, (_, i) =>
    dayjs(bulanAkhir).subtract(jumlahBulan - 1 - i, "month").format("YYYY-MM")
  );
  const transaksi = await prisma.transaksi.findMany({
    where: {
      tanggal: { gte: dayjs(bulanList[0]).startOf("month").toDate(), lte: dayjs(bulanAkhir).endOf("month").toDate() },
    },
    select: { tanggal: true, tipe: true, jumlah: true },
  });

  // dikelompokkan dengan dayjs (zona waktu server), sama seperti batas bulan di getSummaryKeuangan
  const perBulan = new Map(bulanList.map((b) => [b, { pemasukan: 0, pengeluaran: 0 }]));
  for (const t of transaksi) {
    const total = perBulan.get(dayjs(t.tanggal).format("YYYY-MM"));
    if (!total) continue;
    if (t.tipe === TipeTransaksi.PEMASUKAN) total.pemasukan += t.jumlah;
    else total.pengeluaran += t.jumlah;
  }
  return bulanList.map((bulan) => {
    const { pemasukan, pengeluaran } = perBulan.get(bulan)!;
    return { bulan, pemasukan, pengeluaran, laba: pemasukan - pengeluaran };
  });
}

export async function autoImportDariJurnal(bulan: string) {
  await wajibLogin();
  try {
    const start = dayjs(bulan).startOf("month").toDate();
    const end = dayjs(bulan).endOf("month").toDate();

    const jurnal = await prisma.jurnalAktivitas.findMany({
      where: {
        tanggal: { gte: start, lte: end },
        tipe: { in: ["PEMUPUKAN", "HAMA", "PANEN"] },
      },
    });

    const importedIds = await prisma.transaksi.findMany({
      where: { sumberAuto: true, idReferensi: { not: null } },
      select: { idReferensi: true },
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
  await wajibLogin();
  try {
    const tx = await prisma.transaksi.findUnique({
      where: { id },
    });

    if (!tx) {
      return { success: false, message: "Transaksi tidak ditemukan" };
    }

    if (tx.sumberAuto) {
      return {
        success: false,
        message: "Transaksi ini di-generate otomatis dari jurnal. Hapus entri jurnal terkait untuk menghapus transaksi ini."
      };
    }

    await prisma.transaksi.delete({
      where: { id },
    });

    return { success: true, message: "Transaksi berhasil dihapus" };
  } catch (error) {
    return { success: false, message: (error as Error).message };
  }
}