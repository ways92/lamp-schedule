"use client";
// Hapus satu transaksi dari kolom Aksi tabel.
import { useState } from "react";
import { toast } from "react-hot-toast";
import { deleteTransaksi } from "@/actions/keuangan-actions";

export function useHapusTransaksi(onSuccess?: () => void) {
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const hapus = async (id: string) => {
    setDeletingId(id);
    try {
      const res = await deleteTransaksi(id);
      if (res.success) {
        toast.success(res.message);
        onSuccess?.();
      } else {
        toast.error(res.message);
      }
    } catch (err) {
      toast.error("Gagal menghapus transaksi: " + (err as Error).message);
    } finally {
      setDeletingId(null);
    }
  };

  return { hapus, deletingId };
}
