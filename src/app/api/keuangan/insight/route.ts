import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/authOptions";
import { generateInsight } from "@/lib/keuangan/kalkulasi/insight";

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const bulan = searchParams.get("bulan");

  if (!bulan) {
    return NextResponse.json({ error: "Parameter 'bulan' wajib diisi" }, { status: 400 });
  }

  try {
    const insights = await generateInsight(bulan);
    return NextResponse.json(insights);
  } catch (error) {
    console.error(error); // detail hanya di log server, jangan dikirim ke browser
    return NextResponse.json({ error: "Terjadi kesalahan di server. Coba lagi nanti." }, { status: 500 });
  }
}
