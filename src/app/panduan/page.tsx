import Link from "next/link";
import Image from "next/image";
import { getLatestJournals, type Journal } from "@/lib/panduan/journals";
import { translateAll, type Lang } from "@/lib/panduan/translate";

export const metadata = { title: "Panduan Budidaya Buah Naga" };

const fmtDate = (d: string) => new Date(d).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });

const LIST_LABELS = {
  id: { subtitle: "Riset budidaya buah naga terbaru dari seluruh dunia, diperbarui otomatis setiap hari.", read: "Baca rangkuman →" },
  en: { subtitle: "The latest dragon fruit cultivation research worldwide, updated daily.", read: "Read summary →" },
} as const;

// Judul + cuplikan diterjemahkan dalam satu panggilan; bila gagal, tampil dalam bahasa aslinya.
async function translateJournals(journals: Journal[] | null, lang: Lang): Promise<Journal[] | null> {
  if (!journals?.length) return journals;
  const texts = journals.flatMap((j) => [j.title, j.snippet ?? ""]).filter(Boolean);
  const translated = await translateAll(texts, lang);
  if (!translated) return journals;
  const pick = (t: string | null) => (t ? translated[texts.indexOf(t)] : t);
  return journals.map((j) => ({ ...j, title: pick(j.title)!, snippet: pick(j.snippet) }));
}

function LatestJournals({ journals, lang }: { journals: Journal[] | null; lang: Lang }) {
  const label = LIST_LABELS[lang];
  return (
    <section id="jurnal-terbaru" className="anim-rise scroll-mt-6 rounded-3xl bg-stone-900 text-white p-6 sm:p-8">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-xl font-black tracking-tight m-0">Jurnal terbaru</h2>
          <p className="mt-1 mb-0 text-stone-400 text-sm">{label.subtitle}</p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <nav aria-label="Bahasa daftar jurnal" className="flex rounded-full border border-white/15 p-1 text-xs font-semibold">
            {(["id", "en"] as const).map((l) => (
              <Link key={l} href={`?bahasa=${l}#jurnal-terbaru`} replace scroll={false} aria-current={l === lang ? "true" : undefined}
                className={`rounded-full px-3 py-1 transition-colors ${l === lang ? "bg-white text-stone-900" : "text-stone-300 hover:text-white"}`}>
                {l === "id" ? "Indonesia" : "English"}
              </Link>
            ))}
          </nav>
          <span className="text-[11px] text-stone-500">Sumber: OpenAlex</span>
        </div>
      </div>

      {!journals || journals.length === 0 ? (
        <p className="mt-5 mb-0 text-sm text-stone-400">Daftar jurnal belum bisa dimuat. Coba buka lagi nanti.</p>
      ) : (
        <ul className="mt-5 mb-0 pl-0 list-none divide-y divide-white/10">
          {journals.map((j) => (
            <li key={j.url} className="py-4 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-stone-400">
                <time dateTime={j.date}>{fmtDate(j.date)}</time>
                {j.source && <span>· {j.source}</span>}
              </div>
              <Link href={`/panduan/jurnal/${j.id}?bahasa=${lang}`} className="mt-1 block font-semibold leading-snug text-white hover:underline underline-offset-2">
                {j.title}
              </Link>
              {j.snippet && <p className="mt-1 mb-0 text-sm leading-relaxed text-stone-400">{j.snippet}</p>}
              <Link href={`/panduan/jurnal/${j.id}?bahasa=${lang}`} className="mt-2 inline-flex text-xs font-semibold text-pink-300 hover:underline">
                {label.read}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default async function GuidePage({ searchParams }: { searchParams: Promise<{ bahasa?: string }> }) {
  const lang: Lang = (await searchParams).bahasa === "en" ? "en" : "id";
  const journals = await translateJournals(await getLatestJournals(), lang);
  return (
    <div className="finance-ui min-h-screen bg-[#f4f1ec] text-stone-900">
      <main className="max-w-4xl mx-auto px-4 sm:px-6 md:px-8 py-8 sm:py-12 space-y-8">
        <header className="anim-rise flex items-center gap-3">
          <Link
            href="/dashboard"
            aria-label="Ke Dashboard"
            className="w-9 h-9 rounded-full bg-white border border-stone-200 flex items-center justify-center hover:border-stone-900"
          >
            ←
          </Link>
          <Image src="/images/img-dragon.png" alt="" width={40} height={40} unoptimized className="object-contain" />
          <div>
            <h1 className="text-xl md:text-2xl font-black tracking-tight m-0">Panduan Budidaya</h1>
            <p className="text-stone-500 text-xs m-0">Rangkuman riset terbaru untuk meningkatkan panen buah naga.</p>
          </div>
        </header>

        <nav aria-label="Daftar topik" className="anim-rise flex flex-wrap gap-2">
          <a href="#jurnal-terbaru" className="rounded-full bg-stone-900 border border-stone-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white hover:text-stone-900 transition-colors">
            Jurnal terbaru
          </a>
        </nav>

        <LatestJournals journals={journals} lang={lang} />

        <p className="text-xs text-stone-500 text-center m-0">
          Panduan umum, bukan resep pasti. Hasil bisa berbeda per varietas, tanah, dan cuaca. Uji dulu di sebagian tiang sebelum diterapkan ke seluruh kebun.
        </p>
      </main>
    </div>
  );
}
