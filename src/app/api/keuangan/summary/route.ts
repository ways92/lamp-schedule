import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/utils/authOptions";
import { getSummaryKeuangan } from "@/lib/actions/keuangan";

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
    const summary = await getSummaryKeuangan(bulan);
    return NextResponse.json(summary);
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 500 });
  }
}
