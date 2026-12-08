// Tampil langsung saat pindah ke /keuangan, selagi data diambil di server.
// Bentuknya meniru tata letak dashboard (header, kartu metrik gelap, grafik, tabel) supaya tidak "melompat".
const Block = ({ className = "" }: { className?: string }) => <div className={`animate-pulse rounded-2xl bg-stone-200/80 ${className}`} />;

export default function KeuanganLoading() {
  return (
    <div className="min-h-screen bg-[#f4f1ec]" aria-busy="true" aria-label="Memuat data keuangan">
      <main className="px-3 py-4 sm:p-6 md:p-8 max-w-6xl mx-auto space-y-5 sm:space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Block className="w-8 h-8 !rounded-full" />
            <div className="space-y-2">
              <Block className="h-7 w-48" />
              <Block className="h-3 w-64" />
            </div>
          </div>
          <div className="flex gap-2">
            <Block className="h-10 w-40 !rounded-full" />
            <Block className="h-10 w-28 !rounded-full" />
          </div>
        </div>
        <div className="animate-pulse rounded-3xl bg-stone-800 h-64 sm:h-72" />
        <Block className="h-56 !rounded-3xl" />
        <div className="grid gap-5 md:grid-cols-2">
          <Block className="h-48 !rounded-3xl" />
          <Block className="h-48 !rounded-3xl" />
        </div>
        <Block className="h-72 !rounded-3xl" />
      </main>
    </div>
  );
}
