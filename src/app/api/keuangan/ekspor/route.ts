import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import dayjs from "dayjs";
import { TipeTransaksi, KategoriTransaksi } from "@prisma/client";
import { authOptions } from "@/lib/authOptions";
import { prisma } from "@/lib/prisma";
import { whereTransaksi, akunDariParam } from "@/lib/keuangan/filterTransaksi";
import { tulisXlsxTransaksi } from "@/lib/keuangan/impor/xlsxTransaksi";

const MAKS_BARIS = 20000;

// GET ?tipe&kategori&bulan&startDate&endDate -> file .xlsx berformat sama dengan impor (bisa diimpor kembali)
export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const sp = new URL(req.url).searchParams;
  const where = whereTransaksi({
    tipe: (sp.get("tipe") as TipeTransaksi) || undefined,
    kategori: (sp.get("kategori") as KategoriTransaksi) || undefined,
    akun: akunDariParam(sp.get("akun")),
    bulan: sp.get("bulan") || undefined,
    startDate: sp.get("startDate") || undefined,
    endDate: sp.get("endDate") || undefined,
  });

  try {
    const total = await prisma.transaksi.count({ where });
    if (total > MAKS_BARIS) {
      return NextResponse.json({ error: `Terlalu banyak data (${total}). Persempit filter, maksimal ${MAKS_BARIS} baris.` }, { status: 400 });
    }
    const rows = await prisma.transaksi.findMany({
      where,
      orderBy: [{ tanggal: "asc" }, { createdAt: "asc" }],
      select: { tanggal: true, tipe: true, kategori: true, akun: true, jumlahEkspektasi: true, jumlah: true, keterangan: true },
    });
    const file = await tulisXlsxTransaksi(rows);
    return new Response(file, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="buku-transaksi-${dayjs().format("YYYY-MM-DD")}.xlsx"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error(error); // detail hanya di log server, jangan dikirim ke browser
    return NextResponse.json({ error: "Terjadi kesalahan di server. Coba lagi nanti." }, { status: 500 });
  }
}
