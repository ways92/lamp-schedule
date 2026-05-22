import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/utils/authOptions";
import { getTransaksi, createTransaksi } from "@/lib/actions/keuangan";
import { TipeTransaksi, KategoriTransaksi } from "@prisma/client";

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const tipe = (searchParams.get("tipe") as TipeTransaksi) || undefined;
  const kategori = (searchParams.get("kategori") as KategoriTransaksi) || undefined;
  const bulan = searchParams.get("bulan") || undefined;
  const page = parseInt(searchParams.get("page") || "1");
  const limit = parseInt(searchParams.get("limit") || "20");

  try {
    const { data, total } = await getTransaksi({ tipe, kategori, bulan, page, limit });
    const totalPages = Math.ceil(total / limit);
    return NextResponse.json({ data, total, page, totalPages });
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const newTx = await createTransaksi(body);
    return NextResponse.json(newTx, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 400 });
  }
}
