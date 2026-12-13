// Jurnal terbaru tentang budidaya buah naga, diambil otomatis dari OpenAlex (katalog riset terbuka, tanpa API key).

export type Journal = {
  id: string; // OpenAlex id, mis. W7225990214
  title: string;
  date: string; // YYYY-MM-DD
  source: string | null;
  url: string;
  snippet: string | null;
};

const CROP = '"dragon fruit"|pitaya|pitahaya|Hylocereus|Selenicereus|"buah naga"';
const CULTIVATION =
  'fertilizer|fertilization|pupuk|pemupukan|pollination|penyerbukan|flowering|pembungaan|"fruit set"|"fruit drop"|budidaya|cultivation|orchard|pruning|irrigation|"growth regulator"|lighting|"off-season"|"fruit quality"|disease|pest|shade';

// OpenAlex menyimpan abstrak sebagai { kata: [posisi...] }; susun ulang jadi teks utuh.
export function fullAbstract(index: Record<string, number[]> | null | undefined): string | null {
  if (!index) return null;
  const words: string[] = [];
  for (const [word, positions] of Object.entries(index)) for (const p of positions) words[p] = word;
  const text = words.filter(Boolean).join(" ").trim();
  return text || null;
}

export function abstractSnippet(index: Record<string, number[]> | null | undefined, maxWords = 40): string | null {
  const words = fullAbstract(index)?.split(" ");
  if (!words) return null;
  return words.slice(0, maxWords).join(" ") + (words.length > maxWords ? "…" : "");
}

export type JournalSummary = { aim: string | null; results: string[]; conclusion: string | null };

const AIM = /\b(aim|objective|purpose|this (study|research|paper)|we (investigated|evaluated|examined|assessed|studied)|to (evaluate|determine|investigate|assess|identify|examine|compare)|tujuan|penelitian ini|bertujuan)/i;
const RESULT = /\b(result|show(ed|s)|reveal|increas|decreas|significant|improv|reduc|higher|lower|highest|lowest|enhanc|meningkat|menurun|nyata|menunjukkan|tertinggi)/i;
const PERCENT = /\d+(\.\d+)?\s?%/; // angka persen juga muncul di metode, jadi hanya dipakai sebagai cadangan
const CONCLUSION = /\b(conclu|suggest|recommend|these findings|our findings|first report|indicat|implication|kesimpulan|disimpulkan|disarankan|direkomendasikan)/i;

// Rangkuman ekstraktif: memilih kalimat kunci dari abstrak apa adanya (tidak mengarang isi).
export function summarizeAbstract(text: string | null): JournalSummary {
  // Pecah di akhir kalimat yang diikuti huruf kapital; singkatan seperti "et al." atau "no." tidak memotong kalimat.
  const sentences = (text ?? "").split(/(?<=[.!?])(?<!\b(?:[Nn]o|vs|Fig|al|e\.g|i\.e|cv|var|spp?)\.)\s+(?=[A-Z])/).map((s) => s.trim()).filter(Boolean);
  if (sentences.length === 0) return { aim: null, results: [], conclusion: null };
  if (sentences.length <= 2) return { aim: sentences[0], results: [], conclusion: sentences[1] ?? null };

  const aim = sentences.slice(0, -1).find((s) => AIM.test(s)) ?? sentences[0];
  const conclusion = [...sentences].reverse().find((s) => s !== aim && CONCLUSION.test(s)) ?? sentences[sentences.length - 1];
  const rest = sentences.filter((s) => s !== aim && s !== conclusion);
  const results = [...rest.filter((s) => RESULT.test(s)), ...rest.filter((s) => !RESULT.test(s) && PERCENT.test(s))].slice(0, 3);
  return { aim, results, conclusion: conclusion === aim ? null : conclusion };
}

type OpenAlexWork = {
  id: string;
  title: string | null;
  publication_date: string;
  doi: string | null;
  primary_location?: { source?: { display_name?: string } | null } | null;
  abstract_inverted_index?: Record<string, number[]> | null;
};

export async function getLatestJournals(limit = 12): Promise<Journal[] | null> {
  const params = new URLSearchParams({
    filter: `type:article,title.search:${CROP},primary_topic.field.id:11,title_and_abstract.search:${CULTIVATION}`,
    sort: "publication_date:desc",
    "per-page": String(limit + 6), // cadangan untuk entri yang dibuang di bawah
    select: "id,title,publication_date,doi,primary_location,abstract_inverted_index",
  });
  try {
    // Cek ulang tiap 5 menit: jurnal baru muncul paling lambat 5 menit setelah terindeks OpenAlex, tanpa memanggil OpenAlex di setiap kunjungan.
    const res = await fetch(`https://api.openalex.org/works?${params}`, { next: { revalidate: 300 } });
    if (!res.ok) return null;
    const { results } = (await res.json()) as { results: OpenAlexWork[] };
    return results
      .filter((w) => w.title && !/zenodo/i.test(w.primary_location?.source?.display_name ?? ""))
      .slice(0, limit)
      .map((w) => {
        const snippet = abstractSnippet(w.abstract_inverted_index);
        return {
          id: w.id.replace("https://openalex.org/", ""),
          title: w.title!,
          date: w.publication_date,
          source: w.primary_location?.source?.display_name ?? null,
          url: w.doi ?? w.id,
          snippet,
        };
      });
  } catch {
    return null; // OpenAlex tidak bisa dihubungi: halaman tetap tampil tanpa daftar ini
  }
}

export type JournalDetail = Journal & {
  authors: string[];
  keywords: string[];
  citedBy: number;
  openAccessUrl: string | null;
  abstract: string | null;
  summary: JournalSummary;
};

export async function getJournal(id: string): Promise<JournalDetail | null> {
  if (!/^W\d+$/.test(id)) return null; // id dari URL: hanya format OpenAlex yang diteruskan
  try {
    const res = await fetch(`https://api.openalex.org/works/${id}`, { next: { revalidate: 86400 } });
    if (!res.ok) return null;
    const w = (await res.json()) as OpenAlexWork & {
      authorships?: { author: { display_name: string } }[];
      keywords?: { display_name: string }[];
      cited_by_count?: number;
      open_access?: { oa_url: string | null };
    };
    if (!w.title) return null;
    const abstract = fullAbstract(w.abstract_inverted_index);
    return {
      id,
      title: w.title,
      date: w.publication_date,
      source: w.primary_location?.source?.display_name ?? null,
      url: w.doi ?? w.id,
      snippet: abstractSnippet(w.abstract_inverted_index),
      authors: (w.authorships ?? []).map((a) => a.author.display_name),
      keywords: (w.keywords ?? []).map((k) => k.display_name),
      citedBy: w.cited_by_count ?? 0,
      openAccessUrl: w.open_access?.oa_url ?? null,
      abstract,
      summary: summarizeAbstract(abstract),
    };
  } catch {
    return null;
  }
}
