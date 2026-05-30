// src/lib/validations/keuangan.ts
import { z } from "zod";
import { TipeTransaksi, KategoriTransaksi } from "@prisma/client";

export const CreateTransaksiSchema = z.object({
    tanggal: z.preprocess((val) => (val instanceof Date ? val : new Date(val as string)), z.date()),
    tipe: z.nativeEnum(TipeTransaksi),
    kategori: z.nativeEnum(KategoriTransaksi),
    jumlah: z.number().min(1, "Jumlah minimal harus Rp 1"),
    keterangan: z.string().max(200, "Keterangan maksimal 200 karakter").optional().nullable(),
    buktiUrl: z.string().url("Format bukti URL tidak valid").optional().nullable().or(z.literal("")),
});

export type CreateTransaksiInput = z.infer<typeof CreateTransaksiSchema>;

export interface TransaksiFilter {
    tipe?: TipeTransaksi;
    kategori?: KategoriTransaksi;
    bulan?: string;
    page?: number;
    limit?: number;
}