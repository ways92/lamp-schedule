import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { z } from "zod";
import { AkunTransaksi } from "@prisma/client";
import { authOptions } from "@/lib/authOptions";
import { prisma } from "@/lib/prisma";
import { CreateTransaksiSchema } from "@/lib/keuangan/validasi";
import { kunciTransaksi } from "@/lib/keuangan/impor/xlsxTransaksi";
import { keTanggalDb, kunciTerdaftar } from "@/lib/keuangan/impor/transaksiTerdaftar";

const BarisSchema = CreateTransaksiSchema.omit({ tanggal: true, buktiUrl: true, akun: true }).extend({
  akun: z.nativeEnum(AkunTransaksi).nullable(), // dari kolom Kategori Excel (IN CASH / OUT DEBIT); boleh kosong
  tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD"),
});
const BodySchema = z.object({ baris: z.array(BarisSchema).min(1, "Tidak ada baris yang dipilih").max(2000) });

// POST JSON { baris } -> simpan transaksi terpilih dari pratinjau. Baris yang sudah ada / ganda dilewati.
export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = BodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    const e = parsed.error.errors[0];
    return NextResponse.json({ error: `Validasi gagal${e.path.length > 1 ? ` (item ke-${Number(e.path[1]) + 1})` : ""}: ${e.message}` }, { status: 400 });
  }

  const terdaftar = await kunciTerdaftar(parsed.data.baris.map((b) => b.tanggal));
  // Lewati yang sudah ada di database dan baris kembar di dalam kiriman yang sama
  const baru = parsed.data.baris.filter((b) => {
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

  return NextResponse.json({ disimpan: count, dilewati: parsed.data.baris.length - count }, { status: 201 });
}
