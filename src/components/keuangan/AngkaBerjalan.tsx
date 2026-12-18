"use client";

import { useEffect, useState } from "react";
import { formatIDR } from "@/lib/keuangan/format";

// Angka yang "berjalan" dari 0 ke nilai akhir saat halaman dibuka (default: format rupiah).
export default function AngkaBerjalan({ nilai, format = formatIDR }: { nilai: number; format?: (n: number) => string }) {
  const [tampil, setTampil] = useState(nilai);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setTampil(nilai);
    const mulai = performance.now();
    let frame = 0;
    const langkah = (t: number) => {
      const p = Math.min((t - mulai) / 900, 1);
      setTampil(nilai * (1 - Math.pow(1 - p, 3)));
      if (p < 1) frame = requestAnimationFrame(langkah);
    };
    frame = requestAnimationFrame(langkah);
    return () => cancelAnimationFrame(frame);
  }, [nilai]);

  return <>{format(Math.round(tampil))}</>;
}
