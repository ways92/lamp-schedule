import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { z } from "zod";
import { authOptions } from "@/lib/authOptions";
import { filterDariParams } from "@/lib/keuangan/filterTransaksi";
import {
  daftarTransaksi, ringkasanSaldo, idSesuaiFilter, buatTransaksi, ubahTransaksi, hapusBanyakTransaksi,
} from "@/lib/keuangan/server/transaksi";

const unauthorized = () => NextResponse.json({ error: "Unauthorized" }, { status: 401 });
// detail error hanya di log server, jangan dikirim ke browser
const galatServer = (error: unknown) => {
  console.error(error);
  return NextResponse.json({ error: "Terjadi kesalahan di server. Coba lagi nanti." }, { status: 500 });
};

// GET ?tipe&kategori&akun&bulan&startDate&endDate&page&limit -> { data, total, page, totalPages, ringkasan }
// GET ...&hanyaId=1 -> { ids } semua id yang bisa dihapus sesuai filter, untuk "pilih semua"
export async function GET(req: Request) {
  if (!(await getServerSession(authOptions))) return unauthorized();

  const { searchParams } = new URL(req.url);
  const filter = filterDariParams(searchParams);
  const page = parseInt(searchParams.get("page") || "1");
  const limit = parseInt(searchParams.get("limit") || "20");

  try {
    if (searchParams.get("hanyaId") === "1") {
      return NextResponse.json({ ids: await idSesuaiFilter(filter) });
    }
    const [{ data, total }, ringkasan] = await Promise.all([daftarTransaksi({ ...filter, page, limit }), ringkasanSaldo(filter)]);
    return NextResponse.json({ data, total, page, totalPages: Math.ceil(total / limit), ringkasan });
  } catch (error) {
    return galatServer(error);
  }
}

export async function POST(req: Request) {
  if (!(await getServerSession(authOptions))) return unauthorized();
  try {
    return NextResponse.json(await buatTransaksi(await req.json()), { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 400 });
  }
}

export async function PUT(req: Request) {
  if (!(await getServerSession(authOptions))) return unauthorized();
  try {
    const id = new URL(req.url).searchParams.get("id");
    if (!id) return NextResponse.json({ error: "ID is required" }, { status: 400 });
    return NextResponse.json(await ubahTransaksi(id, await req.json()), { status: 200 });
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 400 });
  }
}

const BulkDeleteSchema = z.object({ ids: z.array(z.string().min(1)).min(1, "Tidak ada transaksi dipilih").max(10000) });

// DELETE JSON { ids } -> hapus banyak transaksi. Transaksi otomatis dari jurnal (sumberAuto) tidak ikut dihapus.
export async function DELETE(req: Request) {
  if (!(await getServerSession(authOptions))) return unauthorized();

  const parsed = BulkDeleteSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });

  try {
    return NextResponse.json(await hapusBanyakTransaksi(parsed.data.ids));
  } catch (error) {
    return galatServer(error);
  }
}
