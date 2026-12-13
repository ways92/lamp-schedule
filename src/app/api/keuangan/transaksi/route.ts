import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/authOptions";
import { getTransaksi, createTransaksi, updateTransaksi } from "@/actions/keuangan-actions";
import { TipeTransaksi, KategoriTransaksi } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { whereTransaksi, akunDariParam } from "@/lib/keuangan/filterTransaksi";

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const tipe = (searchParams.get("tipe") as TipeTransaksi) || undefined;
  const kategori = (searchParams.get("kategori") as KategoriTransaksi) || undefined;
  const akun = akunDariParam(searchParams.get("akun"));
  const bulan = searchParams.get("bulan") || undefined;
  const startDate = searchParams.get("startDate") || undefined;
  const endDate = searchParams.get("endDate") || undefined;
  const page = parseInt(searchParams.get("page") || "1");
  const limit = parseInt(searchParams.get("limit") || "20");

  try {
    // ?hanyaId=1 -> semua id yang bisa dihapus (bukan sumberAuto) sesuai filter, untuk "pilih semua"
    if (searchParams.get("hanyaId") === "1") {
      const rows = await prisma.transaksi.findMany({
        where: { ...whereTransaksi({ tipe, kategori, akun, bulan, startDate, endDate }), sumberAuto: false },
        select: { id: true },
        orderBy: { tanggal: "desc" },
      });
      return NextResponse.json({ ids: rows.map((r) => r.id) });
    }

    const filter = { tipe, kategori, akun, bulan, startDate, endDate };
    const [{ data, total }, grup] = await Promise.all([
      getTransaksi({ ...filter, page, limit }),
      // Ringkasan untuk SEMUA transaksi sesuai filter (bukan hanya halaman ini), per tipe x akun
      prisma.transaksi.groupBy({ by: ["tipe", "akun"], where: whereTransaksi(filter), _sum: { jumlah: true, jumlahEkspektasi: true } }),
    ]);
    const jumlahkan = (cocok: (g: (typeof grup)[number]) => boolean, kunci: "jumlah" | "jumlahEkspektasi") =>
      grup.filter(cocok).reduce((a, g) => a + (g._sum[kunci] ?? 0), 0);
    const perAkun = (akunGrup: "CASH" | "DEBIT" | null) => ({
      masuk: jumlahkan((g) => g.akun === akunGrup && g.tipe === "PEMASUKAN", "jumlah"),
      keluar: jumlahkan((g) => g.akun === akunGrup && g.tipe === "PENGELUARAN", "jumlah"),
    });
    const ringkasan = {
      masuk: { ekspektasi: jumlahkan((g) => g.tipe === "PEMASUKAN", "jumlahEkspektasi"), aktual: jumlahkan((g) => g.tipe === "PEMASUKAN", "jumlah") },
      keluar: { ekspektasi: jumlahkan((g) => g.tipe === "PENGELUARAN", "jumlahEkspektasi"), aktual: jumlahkan((g) => g.tipe === "PENGELUARAN", "jumlah") },
      // saldo aktual per akun, seperti tabel Tunai/Debit/Gabungan di spreadsheet
      perAkun: { CASH: perAkun("CASH"), DEBIT: perAkun("DEBIT"), KOSONG: perAkun(null) },
    };
    const totalPages = Math.ceil(total / limit);
    return NextResponse.json({ data, total, page, totalPages, ringkasan });
  } catch (error) {
    console.error(error); // detail hanya di log server, jangan dikirim ke browser
    return NextResponse.json({ error: "Terjadi kesalahan di server. Coba lagi nanti." }, { status: 500 });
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

export async function PUT(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "ID is required" }, { status: 400 });
    }

    const body = await req.json();
    const updatedTx = await updateTransaksi(id, body);
    return NextResponse.json(updatedTx, { status: 200 });
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 400 });
  }
}

const BulkDeleteSchema = z.object({ ids: z.array(z.string().min(1)).min(1, "Tidak ada transaksi dipilih").max(10000) });

// DELETE JSON { ids } -> hapus banyak transaksi. Transaksi otomatis dari jurnal (sumberAuto) tidak ikut dihapus.
export async function DELETE(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = BulkDeleteSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
  }

  try {
    const { count } = await prisma.transaksi.deleteMany({
      where: { id: { in: parsed.data.ids }, sumberAuto: false },
    });
    return NextResponse.json({ dihapus: count, dilewati: parsed.data.ids.length - count });
  } catch (error) {
    console.error(error); // detail hanya di log server, jangan dikirim ke browser
    return NextResponse.json({ error: "Terjadi kesalahan di server. Coba lagi nanti." }, { status: 500 });
  }
}
