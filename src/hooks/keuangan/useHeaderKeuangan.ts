"use client";
// Aksi di header Keuangan Kebun: pindah bulan (lewat ?bulan=) dan Impor dari Jurnal.
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "react-hot-toast";
import dayjs, { type Dayjs } from "dayjs";
import { imporDariJurnal } from "@/lib/keuangan/api";

export function useHeaderKeuangan(bulan: string) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [importing, setImporting] = useState(false);

  const gantiBulan = (date: Dayjs | null) => {
    if (!date) return;
    const params = new URLSearchParams(searchParams?.toString() ?? "");
    params.set("bulan", date.format("YYYY-MM"));
    router.push(`/keuangan?${params}`, { scroll: false });
  };

  const imporJurnal = async () => {
    setImporting(true);
    try {
      const { imported } = await imporDariJurnal(bulan);
      if (imported > 0) {
        toast.success(`Berhasil mengimpor ${imported} transaksi baru dari Jurnal!`);
        router.refresh();
      } else {
        toast("Tidak ada data baru di Jurnal yang perlu diimpor.", { icon: "ℹ️" });
      }
    } catch (err) {
      toast.error("Gagal melakukan auto-import: " + (err as Error).message);
    } finally {
      setImporting(false);
    }
  };

  return { aktif: dayjs(bulan, "YYYY-MM"), gantiBulan, importing, imporJurnal };
}
