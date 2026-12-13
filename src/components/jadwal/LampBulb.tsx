// Gambar bohlam. Menyala kuning saat fase nyala; saat padam, menyala bila disentuh kursor (hover).

export default function LampBulb({ lit }: { lit: boolean }) {
  // Nama class ditulis utuh (tidak dirangkai) agar Tailwind bisa menemukannya.
  const bulbStyle = lit
    ? "drop-shadow-[0_0_28px_rgba(251,191,36,0.9)]"
    : "opacity-40 hover:opacity-100 hover:drop-shadow-[0_0_28px_rgba(251,191,36,0.9)]";
  const glassColor = lit ? "fill-amber-400" : "fill-stone-600 group-hover:fill-amber-400";
  const filamentColor = lit ? "stroke-amber-50" : "stroke-stone-400 group-hover:stroke-amber-50";

  return (
    <svg viewBox="0 0 64 96" aria-hidden className={`group w-16 sm:w-20 shrink-0 transition-all duration-300 ${bulbStyle}`}>
      {/* kaca bohlam */}
      <path
        d="M32 4C17 4 6 15 6 30c0 10 5 17 11 23 3 3 5 7 5 11v4h20v-4c0-4 2-8 5-11 6-6 11-13 11-23C58 15 47 4 32 4Z"
        className={`transition-colors duration-300 ${glassColor}`}
      />
      {/* filamen */}
      <path d="M24 46c2-8 6-12 8-12s6 4 8 12" className={`transition-colors duration-300 ${filamentColor}`} strokeWidth="3" fill="none" strokeLinecap="round" />
      {/* fitting */}
      <rect x="21" y="72" width="22" height="6" rx="3" fill="#a8a29e" />
      <rect x="23" y="81" width="18" height="6" rx="3" fill="#78716c" />
      <rect x="27" y="89" width="10" height="4" rx="2" fill="#57534e" />
    </svg>
  );
}
