// Pemanggil /api/keuangan/* dari browser. Hook memakai fungsi di sini, komponen tidak memanggil fetch sendiri.
import { kecilkanFoto } from "@/lib/keuangan/kecilkanFoto";
import type { TipeTransaksi, KategoriTransaksi, AkunTransaksi } from "@prisma/client";
import type { CreateTransaksiInput } from "@/lib/keuangan/validasi";

/** Satu baris transaksi seperti yang dikirim API (tanggal berupa string ISO). */
export interface Transaksi {
  id: string;
  tanggal: string;
  tipe: TipeTransaksi;
  kategori: KategoriTransaksi;
  jumlahEkspektasi: number;
  jumlah: number;
  keterangan: string | null;
  buktiUrl: string | null;
  sumberAuto: boolean;
  akun?: AkunTransaksi | null;
}

export type ArusKas = { masuk: number; keluar: number };
/** Total semua transaksi sesuai filter, dihitung server (format seperti spreadsheet "Totalan"). */
export interface RingkasanSaldo {
  masuk: { ekspektasi: number; aktual: number };
  keluar: { ekspektasi: number; aktual: number };
  perAkun: Record<"CASH" | "DEBIT" | "KOSONG", ArusKas>;
}

export interface BarisPratinjau {
  baris: number;
  tanggal: string | null;
  tipe: TipeTransaksi | null;
  akun: "CASH" | "DEBIT" | null;
  kategori: KategoriTransaksi;
  jumlahEkspektasi: number;
  jumlah: number;
  keterangan: string;
  masalah: string | null;
  sudahAda: boolean;
  gandaDengan: number | null; // nomor baris pertama dengan data yang sama di file ini
}

const URL_TRANSAKSI = "/api/keuangan/transaksi";
const JSON_HEADER = { "Content-Type": "application/json" };

/** fetch + baca JSON; respons gagal dilempar sebagai Error berisi pesan dari server (atau `pesanGagal`). */
async function minta<T>(url: string, init: RequestInit | undefined, pesanGagal: string): Promise<T> {
  const res = await fetch(url, init);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || pesanGagal);
  return body as T;
}

export const ambilTransaksi = (params: URLSearchParams) =>
  minta<{ data: Transaksi[]; total: number; ringkasan: RingkasanSaldo }>(`${URL_TRANSAKSI}?${params}`, undefined, "Gagal mengambil transaksi");

/** Semua id yang bisa dihapus (bukan otomatis dari jurnal) sesuai filter, untuk "pilih semua". */
export async function ambilIdSesuaiFilter(params: URLSearchParams) {
  const q = new URLSearchParams(params);
  q.set("hanyaId", "1");
  return (await minta<{ ids: string[] }>(`${URL_TRANSAKSI}?${q}`, undefined, "Gagal memilih semua transaksi")).ids;
}

export const hapusBanyakTransaksi = (ids: string[]) =>
  minta<{ dihapus: number; dilewati: number }>(
    URL_TRANSAKSI,
    { method: "DELETE", headers: JSON_HEADER, body: JSON.stringify({ ids }) },
    "Gagal menghapus transaksi",
  );

/** Tanpa id: catat baru. Dengan id: ubah transaksi tsb. */
export const simpanTransaksi = (data: CreateTransaksiInput, id?: string) =>
  minta(
    id ? `${URL_TRANSAKSI}?id=${id}` : URL_TRANSAKSI,
    { method: id ? "PUT" : "POST", headers: JSON_HEADER, body: JSON.stringify(data) },
    "Gagal menyimpan transaksi",
  );

export async function unggahBukti(file: File) {
  const fd = new FormData();
  fd.append("file", await kecilkanFoto(file));
  return (await minta<{ url: string }>("/api/upload", { method: "POST", body: fd }, "Gagal mengunggah gambar")).url;
}

export async function pratinjauImpor(file: File) {
  const fd = new FormData();
  fd.append("file", file);
  return (await minta<{ baris: BarisPratinjau[] }>("/api/keuangan/impor/pratinjau", { method: "POST", body: fd }, "Gagal membaca file")).baris;
}

export const simpanImpor = (baris: Omit<BarisPratinjau, "baris" | "masalah" | "sudahAda" | "gandaDengan">[]) =>
  minta<{ disimpan: number; dilewati: number }>(
    "/api/keuangan/impor",
    { method: "POST", headers: JSON_HEADER, body: JSON.stringify({ baris }) },
    "Gagal menyimpan",
  );

export const imporDariJurnal = (bulan: string) =>
  minta<{ imported: number; skipped: number }>(
    "/api/keuangan/auto-import",
    { method: "POST", headers: JSON_HEADER, body: JSON.stringify({ bulan }) },
    "Gagal mengimpor data",
  );

export const urlEkspor = (params: URLSearchParams) => `/api/keuangan/ekspor?${params}`;
