import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/authOptions";
import { bacaXlsxTransaksi, kunciTransaksi } from "@/lib/keuangan/impor/xlsxTransaksi";
import { kunciTerdaftar } from "@/lib/keuangan/impor/transaksiTerdaftar";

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

    const terdaftar = await kunciTerdaftar(baris.filter((b) => b.tanggal).map((b) => b.tanggal!));
    const pertama = new Map<string, number>(); // kunci -> nomor baris pertama di file
    return NextResponse.json({
      baris: baris.map((b) => {
        if (b.masalah) return { ...b, sudahAda: false, gandaDengan: null };
        const k = kunciTransaksi({ ...b, tanggal: b.tanggal!, tipe: b.tipe! });
        const gandaDengan = pertama.get(k) ?? null;
        if (gandaDengan === null) pertama.set(k, b.baris);
        return { ...b, sudahAda: terdaftar.has(k), gandaDengan };
      }),
    });
  } catch (error) {
    return NextResponse.json({ error: `Gagal membaca file: ${(error as Error).message}` }, { status: 400 });
  }
}
