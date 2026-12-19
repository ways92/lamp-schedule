import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/authOptions";
import { bersihkanFotoTakTerpakai, MAKS_UKURAN_FOTO, simpanFoto } from "@/lib/keuangan/server/foto";

// POST form-data `file` (JPEG, sudah dikecilkan browser lewat kecilkanFoto) -> { url } untuk Transaksi.buktiUrl
export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const file = (await req.formData()).get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Tidak ada foto yang dikirim" }, { status: 400 });
    }
    if (file.size > MAKS_UKURAN_FOTO) {
      return NextResponse.json({ error: "Foto terlalu besar" }, { status: 413 });
    }
    const data = new Uint8Array(await file.arrayBuffer());
    // Cek isi file, bukan nama/tipe yang dikirim browser: JPEG selalu diawali FF D8 FF
    if (data[0] !== 0xff || data[1] !== 0xd8 || data[2] !== 0xff) {
      return NextResponse.json({ error: "File bukan foto JPEG" }, { status: 400 });
    }

    const url = await simpanFoto(data);
    await bersihkanFotoTakTerpakai().catch(console.error); // gagal bersih-bersih tidak boleh menggagalkan upload
    return NextResponse.json({ url }, { status: 201 });
  } catch (error) {
    console.error(error); // detail hanya di log server, jangan dikirim ke browser
    return NextResponse.json({ error: "Terjadi kesalahan di server. Coba lagi nanti." }, { status: 500 });
  }
}
