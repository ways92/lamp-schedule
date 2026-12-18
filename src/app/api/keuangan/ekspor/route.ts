import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import dayjs from "dayjs";
import { authOptions } from "@/lib/authOptions";
import { filterDariParams } from "@/lib/keuangan/filterTransaksi";
import { eksporXlsx, MAKS_BARIS_EKSPOR } from "@/lib/keuangan/server/impor";

// GET ?tipe&kategori&akun&bulan&startDate&endDate -> file .xlsx berformat sama dengan impor (bisa diimpor kembali)
export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { total, file } = await eksporXlsx(filterDariParams(new URL(req.url).searchParams));
    if (!file) {
      return NextResponse.json({ error: `Terlalu banyak data (${total}). Persempit filter, maksimal ${MAKS_BARIS_EKSPOR} baris.` }, { status: 400 });
    }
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
