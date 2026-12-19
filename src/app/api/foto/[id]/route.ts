import { getServerSession } from "next-auth/next";
import { authOptions } from "@/utils/authOptions";
import { ambilFoto, fotoPublik } from "@/lib/keuangan/server/foto";

// GET foto bukti. Dilewatkan middleware, jadi izinnya diperiksa di sini:
// user login boleh melihat semua; tanpa login hanya foto transaksi yang tampil di /sawo.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const boleh = (await getServerSession(authOptions)) !== null || (await fotoPublik(id));
  const foto = boleh ? await ambilFoto(id) : null;
  // 404 juga untuk yang tidak berizin, supaya tidak ketahuan fotonya ada
  if (!foto) return new Response("Foto tidak ditemukan", { status: 404 });
  return new Response(foto.data, { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=3600" } });
}
