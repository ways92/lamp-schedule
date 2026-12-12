// Terjemahan gratis tanpa API key: Google Translate (endpoint publik "gtx"), cadangan MyMemory.
// Hasil di-cache permanen oleh Next.js per URL, jadi teks yang sama hanya diterjemahkan sekali.
// shortcut: kedua layanan tidak resmi/berkuota (MyMemory ±5.000 karakter/hari per IP), ganti ke API berbayar bila sering gagal.

export type Lang = "id" | "en";

async function viaGoogle(texts: string[], to: Lang): Promise<string[] | null> {
  const params = new URLSearchParams({ client: "gtx", sl: "auto", tl: to, dt: "t", q: texts.join("\n") });
  const res = await fetch(`https://translate.googleapis.com/translate_a/single?${params}`, { cache: "force-cache" });
  if (!res.ok) return null;
  const data = (await res.json()) as [[string, ...unknown[]][]];
  const lines = data[0].map((segment) => segment[0]).join("").split("\n").map((l) => l.trim());
  return lines.length === texts.length ? lines : null; // jumlah baris berubah: jangan tebak pasangan kalimatnya
}

async function viaMyMemory(texts: string[], to: Lang): Promise<string[] | null> {
  const from = to === "id" ? "en" : "id";
  const out: string[] = [];
  for (const q of texts) {
    const params = new URLSearchParams({ q, langpair: `${from}|${to}` });
    const res = await fetch(`https://api.mymemory.translated.net/get?${params}`, { cache: "force-cache" });
    if (!res.ok) return null;
    const data = (await res.json()) as { responseStatus: number; responseData: { translatedText: string } };
    if (data.responseStatus !== 200) return null; // termasuk kuota habis
    out.push(data.responseData.translatedText);
  }
  return out;
}

/** Terjemahkan beberapa teks sekaligus (urutan dipertahankan). null bila semua layanan gagal. */
export async function translateAll(texts: string[], to: Lang): Promise<string[] | null> {
  if (texts.length === 0) return [];
  const clean = texts.map((t) => t.replace(/\s*\n\s*/g, " ")); // baris baru dipakai sebagai pemisah antar teks
  for (const service of [viaGoogle, viaMyMemory]) {
    try {
      const result = await service(clean, to);
      if (result) return result;
    } catch {
      // coba layanan berikutnya
    }
  }
  return null;
}
