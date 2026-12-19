import type { Metadata } from "next";
import DaftarSawo from "@/components/sawo/DaftarSawo";
import { dataSawo } from "@/lib/keuangan/server/sawo";

// Halaman publik: dikecualikan dari login di src/lib/halamanPublik.ts
export const metadata: Metadata = { title: "Data Sawo & Pelem", description: "Data pembayaran sawo dan pelem", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic"; // selalu baca data terbaru, jangan di-cache saat build

export default async function SawoPage() {
  const data = await dataSawo();
  return (
    <div className="min-h-screen bg-[#f4f1ec] text-stone-900">
      <main className="mx-auto max-w-xl px-4 py-6 sm:py-10">
        <h1 className="m-0 text-2xl font-black tracking-tight">Data Sawo &amp; Pelem</h1>
        <DaftarSawo awal={data} />
      </main>
    </div>
  );
}
