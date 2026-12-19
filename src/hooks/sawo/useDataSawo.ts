"use client";
// Data /sawo yang memperbarui diri: diperiksa tiap 5 detik selama halaman terlihat, dan langsung saat dibuka kembali.
import { useEffect, useState } from "react";
import type { DataSawo } from "@/lib/keuangan/server/sawo";

const JEDA_MS = 5_000;

export function useDataSawo(awal: DataSawo): DataSawo {
  const [data, setData] = useState(awal);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let berhenti = new AbortController();

    const periksa = async () => {
      const { signal } = berhenti;
      try {
        const res = await fetch("/api/sawo", { cache: "no-store", signal });
        if (res.ok) {
          const baru: DataSawo = await res.json();
          if (!signal.aborted) setData(baru);
        }
      } catch {
        // sinyal putus: data terakhir tetap tampil, dicoba lagi pada pemeriksaan berikutnya
      }
      if (!signal.aborted) timer = setTimeout(periksa, JEDA_MS); // dijadwalkan setelah selesai, jadi tidak menumpuk
    };

    const hentikan = () => {
      clearTimeout(timer);
      berhenti.abort();
    };

    // Tab di latar belakang tidak memeriksa: hemat kuota HP dan database
    const sesuaikan = () => {
      hentikan();
      berhenti = new AbortController();
      if (document.visibilityState === "visible") periksa();
    };

    if (document.visibilityState === "visible") timer = setTimeout(periksa, JEDA_MS);
    document.addEventListener("visibilitychange", sesuaikan);
    return () => {
      hentikan();
      document.removeEventListener("visibilitychange", sesuaikan);
    };
  }, []);

  return data;
}
