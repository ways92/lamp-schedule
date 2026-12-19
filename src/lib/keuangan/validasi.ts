// src/lib/keuangan/validasi.ts
import { z } from "zod";
import { TipeTransaksi, KategoriTransaksi, AkunTransaksi } from "@prisma/client";

/** Alamat foto bukti. Sengaja tanpa domain supaya sama di localhost dan production. */
export const urlFoto = (id: string) => `/api/foto/${id}`;

export const CreateTransaksiSchema = z.object({
    tanggal: z.preprocess((val) => (val instanceof Date ? val : new Date(val as string)), z.date()),
    tipe: z.nativeEnum(TipeTransaksi),
    kategori: z.nativeEnum(KategoriTransaksi),
    akun: z.nativeEnum(AkunTransaksi, { errorMap: () => ({ message: "Pilih akun: Kas (tunai) atau Bank (debit)" }) }),
    jumlah: z.number().min(0, "Jumlah minimal harus Rp 0"),
    jumlahEkspektasi: z.number().min(1, "Jumlah minimal harus Rp 1"),
    keterangan: z.string().max(200, "Keterangan maksimal 200 karakter").optional().nullable(),
    buktiUrl: z.string().regex(/^\/api\/foto\/[a-z0-9]+$/, "Foto bukti tidak valid, unggah ulang fotonya").optional().nullable().or(z.literal("")),
});

export type CreateTransaksiInput = z.infer<typeof CreateTransaksiSchema>;

export interface TransaksiFilter {
    tipe?: TipeTransaksi;
    kategori?: KategoriTransaksi;
    akun?: AkunTransaksi | "KOSONG"; // KOSONG = transaksi lama yang belum punya akun
    bulan?: string;
    startDate?: string; // YYYY-MM-DD, dipakai bersama endDate
    endDate?: string;
    page?: number;
    limit?: number;
}
export const OPSI_KATEGORI: Record<TipeTransaksi, { label: string; value: KategoriTransaksi }[]> = {
    PEMASUKAN: [
        { label: "Penjualan Buah", value: KategoriTransaksi.PENJUALAN_BUAH },
        { label: "Penjualan Bibit", value: KategoriTransaksi.PENJUALAN_BIBIT },
        { label: "Subsidi", value: KategoriTransaksi.SUBSIDI },
        { label: "Hibah", value: KategoriTransaksi.HIBAH },
        { label: "Lainnya", value: KategoriTransaksi.LAINNYA_MASUK },
    ],
    PENGELUARAN: [
        { label: "Pupuk", value: KategoriTransaksi.PUPUK },
        { label: "Pestisida", value: KategoriTransaksi.PESTISIDA },
        { label: "Upah Pekerja", value: KategoriTransaksi.UPAH },
        { label: "Irigasi & Air", value: KategoriTransaksi.IRIGASI },
        { label: "Alat Kebun", value: KategoriTransaksi.ALAT },
        { label: "Transportasi", value: KategoriTransaksi.TRANSPORTASI },
        { label: "Penyusutan Aset", value: KategoriTransaksi.PENYUSUTAN },
        { label: "Lain-lain", value: KategoriTransaksi.LAINNYA_KELUAR },
    ],
};

/** Pilihan filter akun di Buku Transaksi (KOSONG = transaksi lama tanpa akun). */
export const OPSI_AKUN = [
    { label: "Kas (tunai)", value: "CASH" },
    { label: "Bank (debit)", value: "DEBIT" },
    { label: "Akun belum diisi", value: "KOSONG" },
];

/** Pilihan kategori untuk tipe tsb; tanpa tipe: semua kategori. */
export const opsiKategori = (tipe?: TipeTransaksi | null) =>
    tipe ? OPSI_KATEGORI[tipe] : [...OPSI_KATEGORI.PEMASUKAN, ...OPSI_KATEGORI.PENGELUARAN];

// Label akun seperti di spreadsheet "Totalan": IN/OUT + CASH/DEBIT
export const LABEL_AKUN: Record<AkunTransaksi, string> = { CASH: "Tunai (Cash)", DEBIT: "Debit (Bank)" };
export const kodeTransaksi = (tipe: TipeTransaksi, akun: AkunTransaksi | null) =>
    `${tipe === "PEMASUKAN" ? "IN" : "OUT"}${akun ? ` ${akun}` : ""}`;
