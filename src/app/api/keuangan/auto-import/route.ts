import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/utils/authOptions";
import { autoImportDariJurnal } from "@/lib/actions/keuangan";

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

    const result = await autoImportDariJurnal(bulan);
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 500 });
  }
}
