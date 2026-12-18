// Impor/ekspor transaksi: Excel dan Jurnal Aktivitas (khusus server). Tidak memeriksa login: pemanggil yang wajib memeriksa.
import dayjs from "dayjs";
import { TipeTransaksi, KategoriTransaksi, type AkunTransaksi } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { whereTransaksi } from "@/lib/keuangan/filterTransaksi";
import type { TransaksiFilter } from "@/lib/keuangan/validasi";
import { kunciTransaksi, tulisXlsxTransaksi, type BarisImpor } from "@/lib/keuangan/impor/xlsxTransaksi";
import { keTanggalDb, kunciTerdaftar } from "@/lib/keuangan/impor/transaksiTerdaftar";

/** Tandai tiap baris hasil baca Excel: sudah ada di database, atau kembar dengan baris sebelumnya di file. */
export async function tandaiBarisImpor(baris: BarisImpor[]) {
  const terdaftar = await kunciTerdaftar(baris.filter((b) => b.tanggal).map((b) => b.tanggal!));
  const pertama = new Map<string, number>(); // kunci -> nomor baris pertama di file
  return baris.map((b) => {
    if (b.masalah) return { ...b, sudahAda: false, gandaDengan: null };
    const k = kunciTransaksi({ ...b, tanggal: b.tanggal!, tipe: b.tipe! });
    const gandaDengan = pertama.get(k) ?? null;
    if (gandaDengan === null) pertama.set(k, b.baris);
    return { ...b, sudahAda: terdaftar.has(k), gandaDengan };
  });
}

export interface BarisImporBaru {
  tanggal: string; // YYYY-MM-DD
  tipe: TipeTransaksi;
  kategori: KategoriTransaksi;
  akun: AkunTransaksi | null;
  jumlahEkspektasi: number;
  jumlah: number;
  keterangan?: string | null;
}

/** Simpan baris terpilih dari pratinjau. Baris yang sudah ada / ganda dilewati. */
export async function simpanBarisImpor(baris: BarisImporBaru[]) {
  const terdaftar = await kunciTerdaftar(baris.map((b) => b.tanggal));
  // Lewati yang sudah ada di database dan baris kembar di dalam kiriman yang sama
  const baru = baris.filter((b) => {
    const k = kunciTransaksi({ ...b, keterangan: b.keterangan ?? "" });
    if (terdaftar.has(k)) return false;
    terdaftar.add(k);
    return true;
  });
  const { count } = await prisma.transaksi.createMany({
    data: baru.map((b) => ({
      tanggal: keTanggalDb(b.tanggal),
      tipe: b.tipe,
      kategori: b.kategori,
      akun: b.akun,
      jumlahEkspektasi: b.jumlahEkspektasi,
      jumlah: b.jumlah,
      keterangan: b.keterangan || null,
    })),
  });
  return { disimpan: count, dilewati: baris.length - count };
}

export const MAKS_BARIS_EKSPOR = 20000;

/** File .xlsx sesuai filter, berformat sama dengan impor. `file` kosong bila data melebihi MAKS_BARIS_EKSPOR. */
export async function eksporXlsx(filter: TransaksiFilter) {
  const where = whereTransaksi(filter);
  const total = await prisma.transaksi.count({ where });
  if (total > MAKS_BARIS_EKSPOR) return { total, file: null };
  const rows = await prisma.transaksi.findMany({
    where,
    orderBy: [{ tanggal: "asc" }, { createdAt: "asc" }],
    select: { tanggal: true, tipe: true, kategori: true, akun: true, jumlahEkspektasi: true, jumlah: true, keterangan: true },
  });
  return { total, file: await tulisXlsxTransaksi(rows) };
}

/** Buat transaksi dari Jurnal Aktivitas (pemupukan, hama, panen) di bulan tsb. Entri yang sudah pernah diimpor dilewati. */
export async function imporDariJurnal(bulan: string) {
  try {
    const start = dayjs(bulan).startOf("month").toDate();
    const end = dayjs(bulan).endOf("month").toDate();

    const jurnal = await prisma.jurnalAktivitas.findMany({
      where: { tanggal: { gte: start, lte: end }, tipe: { in: ["PEMUPUKAN", "HAMA", "PANEN"] } },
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

      // detailTeknis berupa JSON bebas dari form jurnal; tiap angka dicek tipenya di bawah
      const detail = (j.detailTeknis || {}) as { harga?: unknown; keterangan?: string; bobot?: unknown; hargaPerKg?: unknown };

      if (j.tipe === "PEMUPUKAN" || j.tipe === "HAMA") {
        await prisma.transaksi.create({
          data: {
            tanggal: j.tanggal,
            tipe: TipeTransaksi.PENGELUARAN,
            kategori: j.tipe === "PEMUPUKAN" ? KategoriTransaksi.PUPUK : KategoriTransaksi.PESTISIDA,
            jumlah: typeof detail.harga === "number" ? detail.harga : 0,
            keterangan: `Auto-import ${j.tipe}: ${detail.keterangan || "Tanpa rincian"}`,
            idReferensi: j.id,
            sumberAuto: true,
          },
        });
        imported++;
      } else if (j.tipe === "PANEN") {
        const bobot = typeof detail.bobot === "number" ? detail.bobot : 0;
        const hargaPerKg = typeof detail.hargaPerKg === "number" ? detail.hargaPerKg : 0;
        await prisma.transaksi.create({
          data: {
            tanggal: j.tanggal,
            tipe: TipeTransaksi.PEMASUKAN,
            kategori: KategoriTransaksi.PENJUALAN_BUAH,
            jumlah: bobot * hargaPerKg,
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
