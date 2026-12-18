import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { z } from "zod";
import { AkunTransaksi } from "@prisma/client";
import { authOptions } from "@/lib/authOptions";
import { CreateTransaksiSchema } from "@/lib/keuangan/validasi";
import { simpanBarisImpor } from "@/lib/keuangan/server/impor";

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

  return NextResponse.json(await simpanBarisImpor(parsed.data.baris), { status: 201 });
}
