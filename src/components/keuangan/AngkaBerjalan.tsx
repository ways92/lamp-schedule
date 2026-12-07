"use client";

import { useEffect, useState } from "react";
import { formatIDR } from "./MetrikKeuangan";

// Angka rupiah yang "berjalan" dari 0 ke nilai akhir saat halaman dibuka.
export default function AngkaBerjalan({ nilai }: { nilai: number }) {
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

  return <>{formatIDR(Math.round(tampil))}</>;
}
