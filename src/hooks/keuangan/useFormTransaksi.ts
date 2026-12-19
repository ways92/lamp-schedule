"use client";
// State & aksi form Catat/Edit transaksi: isi awal, unggah foto struk, dan simpan.
import { useEffect, useState } from "react";
import { useForm, type DefaultValues } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "react-hot-toast";
import { TipeTransaksi, KategoriTransaksi } from "@prisma/client";
import { CreateTransaksiSchema, opsiKategori, type CreateTransaksiInput } from "@/lib/keuangan/validasi";
import { simpanTransaksi, unggahBukti, type Transaksi } from "@/lib/keuangan/api";

// Fungsi (bukan objek tetap) supaya tanggal default selalu hari ini saat form dibuka
const nilaiAwal = (): DefaultValues<CreateTransaksiInput> => ({
  tanggal: new Date(),
  tipe: TipeTransaksi.PENGELUARAN,
  kategori: KategoriTransaksi.PUPUK,
  akun: undefined, // wajib dipilih, sengaja tanpa default
  jumlahEkspektasi: undefined,
  jumlah: undefined,
  keterangan: "",
  buktiUrl: "",
});

const nilaiDariTransaksi = (t: Transaksi): DefaultValues<CreateTransaksiInput> => ({
  tanggal: new Date(t.tanggal),
  tipe: t.tipe,
  kategori: t.kategori,
  akun: t.akun ?? undefined, // transaksi lama tanpa akun harus dipilih saat diedit
  jumlahEkspektasi: t.jumlahEkspektasi,
  jumlah: t.jumlah,
  keterangan: t.keterangan || "",
  buktiUrl: t.buktiUrl || "",
});

interface Opsi {
  visible: boolean;
  initialData?: Transaksi | null; // ada = mode edit
  onSuccess: () => void;
  onClose: () => void;
}

export function useFormTransaksi({ visible, initialData, onSuccess, onClose }: Opsi) {
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const form = useForm<CreateTransaksiInput>({ resolver: zodResolver(CreateTransaksiSchema), defaultValues: nilaiAwal() });
  const { handleSubmit, watch, setValue, reset } = form;

  // Isi ulang setiap kali form dibuka: data transaksi (edit) atau kosong (catat baru)
  useEffect(() => {
    if (!visible) return;
    reset(initialData ? nilaiDariTransaksi(initialData) : nilaiAwal());
    setPreviewUrl(initialData?.buktiUrl || null);
  }, [visible, initialData, reset]);

  /** Unggah foto struk. Mengembalikan false bila jenis file ditolak (bukan JPG/PNG). */
  const unggah = async (file: File) => {
    if (file.type !== "image/jpeg" && file.type !== "image/png") {
      toast.error("Anda hanya dapat mengunggah file JPG/PNG!");
      return false;
    }
    setUploading(true);
    try {
      const url = await unggahBukti(file);
      setValue("buktiUrl", url);
      setPreviewUrl(url);
      toast.success("Foto struk berhasil diunggah");
    } catch {
      toast.error("Gagal mengunggah foto struk");
    } finally {
      setUploading(false);
    }
    return true;
  };

  /** Kosongkan foto di form. Baru berlaku di database setelah transaksi disimpan. */
  const hapusFoto = () => {
    setValue("buktiUrl", "");
    setPreviewUrl(null);
  };

  const tutup = () => {
    reset();
    setPreviewUrl(null);
    onClose();
  };

  const simpan = handleSubmit(async (data) => {
    setLoading(true);
    try {
      await simpanTransaksi(data, initialData?.id);
      toast.success("Transaksi berhasil disimpan");
      reset();
      setPreviewUrl(null);
      onSuccess();
      onClose();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setLoading(false);
    }
  });

  // Ganti tipe juga mengganti kategori ke yang pertama cocok
  const gantiTipe = (tipe: TipeTransaksi) =>
    setValue("kategori", tipe === TipeTransaksi.PEMASUKAN ? KategoriTransaksi.PENJUALAN_BUAH : KategoriTransaksi.PUPUK);

  const tipe = watch("tipe");
  const selisih = (watch("jumlah") || 0) - (watch("jumlahEkspektasi") || 0);

  return {
    form, simpan, tutup, loading,
    unggah, hapusFoto, uploading, previewUrl,
    gantiTipe, isPemasukan: tipe === TipeTransaksi.PEMASUKAN, opsiKategori: opsiKategori(tipe), selisih,
    isEdit: !!initialData,
  };
}
