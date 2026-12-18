import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/authOptions";
import { imporDariJurnal } from "@/lib/keuangan/server/impor";

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { bulan } = body;

    if (!bulan) {
      return NextResponse.json({ error: "Parameter 'bulan' wajib diisi" }, { status: 400 });
    }

    const result = await imporDariJurnal(bulan);
    return NextResponse.json(result);
  } catch (error) {
    console.error(error); // detail hanya di log server, jangan dikirim ke browser
    return NextResponse.json({ error: "Terjadi kesalahan di server. Coba lagi nanti." }, { status: 500 });
  }
}
