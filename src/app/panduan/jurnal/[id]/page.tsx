import Link from "next/link";
import { notFound } from "next/navigation";
import { getJournal } from "@/lib/panduan/journals";
import { translateAll, type Lang } from "@/lib/panduan/translate";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ bahasa?: string }> };

const LABELS = {
  id: { note: "Kalimat kunci dari abstrak, diterjemahkan otomatis ke Bahasa Indonesia.", aim: "Tujuan / latar belakang", results: "Hasil penting", conclusion: "Kesimpulan", original: "Judul asli" },
  en: { note: "Key sentences taken from the abstract, in English.", aim: "Aim / background", results: "Key findings", conclusion: "Conclusion", original: "Original title" },
} as const;

export async function generateMetadata({ params }: Props) {
  const journal = await getJournal((await params).id);
  return { title: journal ? `${journal.title} · Rangkuman Jurnal` : "Rangkuman Jurnal" };
}

const fmtDate = (d: string) => new Date(d).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });

function SummaryBlock({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-stone-500 m-0">{label}</h3>
      <div className="mt-2 text-[15px] leading-relaxed text-stone-800">{children}</div>
    </div>
  );
}

export default async function JournalSummaryPage({ params, searchParams }: Props) {
  const journal = await getJournal((await params).id);
  if (!journal) notFound();

  const lang: Lang = (await searchParams).bahasa === "en" ? "en" : "id";
  const label = LABELS[lang];
  const { aim, results, conclusion } = journal.summary;
  // Judul + kalimat rangkuman diterjemahkan dalam satu panggilan; posisi di array dipakai untuk memetakan balik.
  const pieces = [journal.title, aim, ...results, conclusion].filter((t): t is string => !!t);
  const translated = await translateAll(pieces, lang);
  const pick = (original: string | null) => (original && translated ? translated[pieces.indexOf(original)] : original);
  const title = pick(journal.title)!;
  const summary = { aim: pick(aim), results: results.map((r) => pick(r)!), conclusion: pick(conclusion) };
  const authors = journal.authors.length > 3 ? `${journal.authors.slice(0, 3).join(", ")}, dkk.` : journal.authors.join(", ");
  const hasSummary = summary.aim || summary.results.length > 0 || summary.conclusion;

  return (
    <div className="finance-ui min-h-screen bg-[#f4f1ec] text-stone-900">
      <main className="max-w-3xl mx-auto px-4 sm:px-6 md:px-8 py-8 sm:py-12 space-y-6">
        <Link href={`/panduan?bahasa=${lang}#jurnal-terbaru`} className="anim-rise inline-flex items-center gap-2 text-sm font-semibold text-stone-600 hover:text-stone-900">
          ← Kembali ke Panduan
        </Link>

        {/* Identitas jurnal */}
        <header className="anim-rise space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
            <time dateTime={journal.date}>{fmtDate(journal.date)}</time>
            {journal.source && <span>· {journal.source}</span>}
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight leading-tight m-0">{title}</h1>
          {title !== journal.title && <p className="m-0 text-sm italic text-stone-500">{label.original}: {journal.title}</p>}
          {authors && <p className="m-0 text-sm text-stone-500">{authors}</p>}
          <div className="flex flex-wrap gap-2 pt-1">
            <a href={journal.url} target="_blank" rel="noopener noreferrer"
              className="rounded-full bg-stone-900 text-white border border-stone-900 px-4 py-2 text-sm font-semibold hover:bg-white hover:text-stone-900 transition-colors">
              Buka jurnal asli
            </a>
            {journal.openAccessUrl && (
              <a href={journal.openAccessUrl} target="_blank" rel="noopener noreferrer"
                className="rounded-full bg-white border border-stone-200 px-4 py-2 text-sm font-semibold hover:border-stone-900">
                Baca gratis (PDF/teks lengkap)
              </a>
            )}
          </div>
        </header>

        {/* Rangkuman */}
        <section className="anim-rise rounded-3xl bg-white border border-stone-200 p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-xl font-black tracking-tight m-0">Rangkuman</h2>
              <p className="mt-1 mb-0 text-xs text-stone-500">
                {translated ? label.note : "Terjemahan sedang tidak tersedia, ditampilkan dalam bahasa aslinya. Coba muat ulang nanti."}
              </p>
            </div>
            <nav aria-label="Bahasa rangkuman" className="flex rounded-full border border-stone-200 p-1 text-xs font-semibold">
              {(["id", "en"] as const).map((l) => (
                <Link key={l} href={`?bahasa=${l}`} replace scroll={false} aria-current={l === lang ? "true" : undefined}
                  className={`rounded-full px-3 py-1 transition-colors ${l === lang ? "bg-stone-900 text-white" : "text-stone-600 hover:text-stone-900"}`}>
                  {l === "id" ? "Indonesia" : "English"}
                </Link>
              ))}
            </nav>
          </div>

          {!hasSummary ? (
            <p className="m-0 text-sm text-stone-500">Penerbit tidak menyediakan abstrak untuk jurnal ini. Buka jurnal asli untuk membaca isinya.</p>
          ) : (
            <>
              {summary.aim && <SummaryBlock label={label.aim}><p className="m-0">{summary.aim}</p></SummaryBlock>}
              {summary.results.length > 0 && (
                <SummaryBlock label={label.results}>
                  <ul className="m-0 pl-5 list-disc marker:text-pink-500 space-y-2">
                    {summary.results.map((r) => <li key={r}>{r}</li>)}
                  </ul>
                </SummaryBlock>
              )}
              {summary.conclusion && (
                <div className="rounded-2xl bg-pink-50 border border-pink-100 p-4 sm:p-5">
                  <SummaryBlock label={label.conclusion}><p className="m-0 font-medium">{summary.conclusion}</p></SummaryBlock>
                </div>
              )}
            </>
          )}

          {journal.keywords.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {journal.keywords.map((k) => (
                <span key={k} className="rounded-full bg-stone-100 px-3 py-1 text-xs text-stone-700">{k}</span>
              ))}
            </div>
          )}

          {journal.abstract && (
            <details className="group rounded-2xl border border-stone-200 p-4">
              <summary className="cursor-pointer text-sm font-semibold text-stone-700">Lihat abstrak lengkap</summary>
              <p className="mt-3 mb-0 text-sm leading-relaxed text-stone-600">{journal.abstract}</p>
            </details>
          )}
        </section>


        <p className="text-xs text-stone-500 text-center m-0">
          Data dari OpenAlex · {journal.citedBy} kali dikutip. Rangkuman ini bukan pengganti membaca jurnal aslinya.
        </p>
      </main>
    </div>
  );
}
