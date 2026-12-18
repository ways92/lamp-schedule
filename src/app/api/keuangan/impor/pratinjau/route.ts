import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/authOptions";
import { bacaXlsxTransaksi } from "@/lib/keuangan/impor/xlsxTransaksi";
import { tandaiBarisImpor } from "@/lib/keuangan/server/impor";

const MAKS_UKURAN = 5 * 1024 * 1024;
const MAKS_BARIS = 2000;

// POST multipart (file .xlsx) -> baris hasil baca + tanda "sudah ada". Tidak menyimpan apa pun.
export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const file = (await req.formData()).get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "File tidak ditemukan" }, { status: 400 });
    if (!file.name.toLowerCase().endsWith(".xlsx")) return NextResponse.json({ error: "Hanya file .xlsx yang didukung" }, { status: 400 });
    if (file.size > MAKS_UKURAN) return NextResponse.json({ error: "Ukuran file maksimal 5 MB" }, { status: 400 });

    const baris = await bacaXlsxTransaksi(await file.arrayBuffer());
    if (baris.length > MAKS_BARIS) return NextResponse.json({ error: `Maksimal ${MAKS_BARIS} baris per impor` }, { status: 400 });

    return NextResponse.json({ baris: await tandaiBarisImpor(baris) });
  } catch (error) {
    return NextResponse.json({ error: `Gagal membaca file: ${(error as Error).message}` }, { status: 400 });
  }
}
