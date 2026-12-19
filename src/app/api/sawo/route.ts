import { NextResponse } from "next/server";
import { dataSawo } from "@/lib/keuangan/server/sawo";

export const dynamic = "force-dynamic"; // jangan di-cache saat build

// GET publik (tanpa login, lihat src/lib/halamanPublik.ts): isi sama dengan halaman /sawo, dipakai untuk memperbaruinya otomatis
export async function GET() {
  try {
    return NextResponse.json(await dataSawo(), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error(error); // detail hanya di log server, jangan dikirim ke browser
    return NextResponse.json({ error: "Terjadi kesalahan di server. Coba lagi nanti." }, { status: 500 });
  }
}
