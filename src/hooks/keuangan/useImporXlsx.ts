"use client";
// State & aksi modal Impor Excel: baca file -> pratinjau -> pilih baris -> simpan.
import { useState } from "react";
import { toast } from "react-hot-toast";
import type { KategoriTransaksi } from "@prisma/client";
import { pratinjauImpor, simpanImpor, type BarisPratinjau } from "@/lib/keuangan/api";

// Baris bermasalah, sudah ada di database, atau ganda di file tidak boleh dipilih
export const bisaDipilih = (b: BarisPratinjau) => !b.masalah && !b.sudahAda && b.gandaDengan === null;

export function useImporXlsx(onSuccess: () => void) {
  const [buka, setBuka] = useState(false);
  const [membaca, setMembaca] = useState(false);
  const [menyimpan, setMenyimpan] = useState(false);
  const [namaFile, setNamaFile] = useState("");
  const [baris, setBaris] = useState<BarisPratinjau[] | null>(null);
  const [dipilih, setDipilih] = useState<number[]>([]);

  const gantiFile = () => {
    setBaris(null);
    setDipilih([]);
  };

  const tutup = () => {
    setBuka(false);
    gantiFile();
  };

  const bacaFile = async (file: File) => {
    setMembaca(true);
    try {
      const hasil = await pratinjauImpor(file);
      if (hasil.length === 0) throw new Error("Tidak ada baris transaksi di bawah header.");
      setNamaFile(file.name);
      setBaris(hasil);
      setDipilih(hasil.filter(bisaDipilih).map((b) => b.baris));
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setMembaca(false);
    }
  };

  const ubahKategori = (no: number, kategori: KategoriTransaksi) =>
    setBaris((prev) => prev && prev.map((b) => (b.baris === no ? { ...b, kategori } : b)));

  const simpan = async () => {
    if (!baris) return;
    setMenyimpan(true);
    try {
      const terpilih = baris
        .filter((b) => dipilih.includes(b.baris))
        .map(({ tanggal, tipe, kategori, akun, jumlahEkspektasi, jumlah, keterangan }) => ({ tanggal, tipe, kategori, akun, jumlahEkspektasi, jumlah, keterangan }));
      const { disimpan, dilewati } = await simpanImpor(terpilih);
      toast.success(`${disimpan} transaksi diimpor${dilewati ? `, ${dilewati} dilewati karena sudah ada` : ""}`);
      onSuccess();
      tutup();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setMenyimpan(false);
    }
  };

  return {
    buka, setBuka, tutup, gantiFile, membaca, menyimpan, namaFile, baris, dipilih, setDipilih, bacaFile, ubahKategori, simpan,
    jumlahMasalah: baris?.filter((b) => b.masalah).length ?? 0,
    jumlahSudahAda: baris?.filter((b) => !b.masalah && b.sudahAda).length ?? 0,
    jumlahGanda: baris?.filter((b) => !b.masalah && !b.sudahAda && b.gandaDengan !== null).length ?? 0,
  };
}
