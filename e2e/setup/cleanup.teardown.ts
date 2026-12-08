import { test as teardown } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { PREFIX } from "../support/test-data";

// Jaring pengaman: hapus sisa data uji (keterangan berawalan [E2E]) di tanggal mana pun,
// termasuk bila ada test yang gagal dan menyimpan dengan tanggal di luar Januari 2001.
teardown("hapus sisa data uji", async () => {
  const prisma = new PrismaClient();
  try {
    const { count } = await prisma.transaksi.deleteMany({ where: { keterangan: { startsWith: PREFIX }, sumberAuto: false } });
    if (count) console.log(`[cleanup] ${count} sisa data uji dihapus`);
  } finally {
    await prisma.$disconnect();
  }
});
