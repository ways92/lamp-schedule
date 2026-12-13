import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/authOptions";

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file") as File;

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    // Mengembalikan URL tiruan berkualitas tinggi yang merepresentasikan struk belanja (foto nota/dokumen)
    const mockImages = [
      "https://images.unsplash.com/photo-1554415707-6e8cfc93fe23?w=500&q=80",
      "https://images.unsplash.com/photo-1507925921958-8a62f3d1a50d?w=500&q=80",
      "https://images.unsplash.com/photo-1450133064473-71024230f91b?w=500&q=80",
    ];
    const url = mockImages[Math.floor(Math.random() * mockImages.length)];

    return NextResponse.json({ url });
  } catch (error) {
    console.error(error); // detail hanya di log server, jangan dikirim ke browser
    return NextResponse.json({ error: "Terjadi kesalahan di server. Coba lagi nanti." }, { status: 500 });
  }
}
