import { expect, type APIRequestContext, type Page } from "@playwright/test";

/**
 * Data uji & pengaman data asli (lewat API, bukan lewat UI).
 *
 * Aturan aman data:
 * - Semua data uji ada di Januari 2001 dan keterangannya diawali PREFIX.
 * - Sebelum test, jendela itu harus kosong dari data asli (assertTestWindowSafe), kalau tidak test berhenti.
 * - Penghapusan massal dicegat (guardBulkDelete): ID yang bukan data uji membuat request dibatalkan.
 * - Setiap test membersihkan data ujinya sendiri; teardown menyapu sisanya.
 */
export const PREFIX = "[E2E]";
export const TEST_MONTH = "2001-01";
export const START_DATE = "2001-01-01";
export const END_DATE = "2001-01-31";

const TRANSACTION_API = "/api/keuangan/transaksi";

// nama field mengikuti payload API /api/keuangan/transaksi
export interface TestTransaction {
  keterangan: string;
  tipe?: "PEMASUKAN" | "PENGELUARAN";
  kategori?: string;
  akun?: "CASH" | "DEBIT";
  jumlah?: number;
  jumlahEkspektasi?: number;
  tanggal?: string;
  buktiUrl?: string;
}

/** Tanggal di Januari 2001, jam 12:00 WIB (tetap di hari yang sama untuk zona waktu sekitar Indonesia). */
export const testDate = (day: number) => `2001-01-${String(day).padStart(2, "0")}T05:00:00.000Z`;

/** Foto PNG 1x1 untuk menguji upload. */
export const TEST_PHOTO = {
  name: "nota.png",
  mimeType: "image/png",
  buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64"),
};

/** Unggah foto JPEG minimal lewat API, kembalikan alamatnya untuk `buktiUrl`. */
export async function uploadPhoto(request: APIRequestContext): Promise<string> {
  const file = { name: "foto.jpg", mimeType: "image/jpeg", buffer: Buffer.from([0xff, 0xd8, 0xff, 0xd9]) };
  const res = await request.post("/api/upload", { multipart: { file } });
  expect(res.status(), await res.text()).toBe(201);
  return (await res.json()).url;
}

/** Pola teks rupiah, mis. rupiah("1.500.000") cocok dengan "Rp 1.500.000". */
export const rupiah = (amount: string) => new RegExp(`Rp\\s?${amount.replace(/\./g, "\\.")}`);

/** Buat satu transaksi uji lewat API. Default: uang keluar Rp 100.000, Kas, kategori Pupuk, 10 Jan 2001. */
export async function createTransaction(request: APIRequestContext, d: TestTransaction): Promise<string> {
  const res = await request.post(TRANSACTION_API, {
    data: {
      tanggal: d.tanggal ?? testDate(10),
      tipe: d.tipe ?? "PENGELUARAN",
      kategori: d.kategori ?? (d.tipe === "PEMASUKAN" ? "PENJUALAN_BUAH" : "PUPUK"),
      akun: d.akun ?? "CASH",
      jumlah: d.jumlah ?? 100_000,
      jumlahEkspektasi: d.jumlahEkspektasi ?? d.jumlah ?? 100_000,
      keterangan: `${PREFIX} ${d.keterangan}`,
      buktiUrl: d.buktiUrl,
    },
  });
  expect(res.status(), await res.text()).toBe(201);
  return (await res.json()).id;
}

async function fetchTestWindow(request: APIRequestContext) {
  const res = await request.get(`${TRANSACTION_API}?startDate=${START_DATE}&endDate=${END_DATE}&limit=10000`);
  expect(res.ok(), "gagal membaca transaksi; sudah login & sudah `prisma db push`?").toBeTruthy();
  return (await res.json()).data as { id: string; keterangan: string | null; sumberAuto: boolean }[];
}

export const getTestDataIds = async (request: APIRequestContext) =>
  (await fetchTestWindow(request)).filter((t) => t.keterangan?.startsWith(PREFIX) && !t.sumberAuto).map((t) => t.id);

/** Hentikan test bila Januari 2001 berisi data asli. */
export async function assertTestWindowSafe(request: APIRequestContext) {
  const realRows = (await fetchTestWindow(request)).filter((t) => !t.keterangan?.startsWith(PREFIX));
  if (realRows.length) {
    throw new Error(`Januari 2001 berisi ${realRows.length} transaksi asli. Test dihentikan agar data asli tidak tersentuh.`);
  }
}

/** Hapus semua data uji di Januari 2001. */
export async function cleanupTestData(request: APIRequestContext) {
  const ids = await getTestDataIds(request);
  if (!ids.length) return;
  const res = await request.delete(TRANSACTION_API, { data: { ids } });
  expect(res.ok(), await res.text()).toBeTruthy();
}

/** Tolak DELETE massal dari UI yang berisi ID selain data uji. */
export async function guardBulkDelete(page: Page) {
  await page.route(`**${TRANSACTION_API}`, async (route) => {
    if (route.request().method() !== "DELETE") return route.fallback();
    const { ids } = route.request().postDataJSON() as { ids: string[] };
    const allowed = new Set(await getTestDataIds(page.request));
    const foreign = ids.filter((id) => !allowed.has(id));
    if (foreign.length) {
      console.error(`[guardBulkDelete] ${foreign.length} ID bukan data uji, request dibatalkan`);
      return route.abort("blockedbyclient");
    }
    return route.continue();
  });
}
