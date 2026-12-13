import React from "react";
import dayjs from "dayjs";
import "dayjs/locale/id";
import Link from "next/link";
import Image from "next/image";
import { ConfigProvider, Button } from "antd";
import { ArrowLeftOutlined } from "@ant-design/icons";
import { getSummaryKeuangan, getTransaksi } from "@/actions/keuangan-actions";
import { hitungHPP, bandingkanSaluranJual } from "@/lib/keuangan/kalkulasi/hpp";
import { formatIDR } from "@/components/keuangan/MetrikKeuangan";
import { temaKeuangan } from "@/components/keuangan/temaKeuangan";
import TombolCetak from "@/components/keuangan/TombolCetak";
import { TipeTransaksi } from "@prisma/client";

interface PageProps {
  searchParams: Promise<{ bulan?: string }>;
}

const formatKategoriName = (cat: string) =>
  cat.replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());

// Baris transaksi + saldo kumulatif per tipe
const denganKumulatif = <T extends { jumlah: number }>(rows: T[]) => {
  let jalan = 0;
  return rows.map((r) => ({ ...r, kumulatif: (jalan += r.jumlah) }));
};

function Bagian({ no, judul, children }: { no: string; judul: string; children: React.ReactNode }) {
  return (
    <section className="break-inside-avoid-page">
      <div className="flex items-baseline gap-3 border-b border-stone-900 pb-2 mb-3">
        <span className="text-xs font-bold tabular-nums text-stone-400">{no}</span>
        <h3 className="m-0 text-sm font-bold uppercase tracking-[0.12em] text-stone-900">{judul}</h3>
      </div>
      {children}
    </section>
  );
}

const Kosong = ({ teks }: { teks: string }) => <p className="m-0 py-3 text-sm italic text-stone-400">{teks}</p>;

function TabelTransaksiLaporan({
  rows,
  fallbackKeterangan,
  warnaTotal,
}: {
  rows: ReturnType<typeof denganKumulatif<{ id: string; tanggal: Date; keterangan: string | null; kategori: string; jumlah: number }>>;
  fallbackKeterangan: string;
  warnaTotal: string;
}) {
  const total = rows.length ? rows[rows.length - 1].kumulatif : 0;
  return (
    <table className="laporan-tabel">
      <thead>
        <tr>
          <th className="w-24">Tanggal</th>
          <th>Keterangan</th>
          <th className="w-36">Kategori</th>
          <th className="w-32 text-right">Jumlah</th>
          <th className="w-32 text-right">Kumulatif</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((t) => (
          <tr key={t.id}>
            <td className="tabular-nums text-stone-500">{dayjs(t.tanggal).format("DD/MM/YY")}</td>
            <td>{t.keterangan || fallbackKeterangan}</td>
            <td className="text-stone-600">{formatKategoriName(t.kategori)}</td>
            <td className="text-right tabular-nums">{formatIDR(t.jumlah)}</td>
            <td className="text-right tabular-nums text-stone-500">{formatIDR(t.kumulatif)}</td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <td colSpan={3}>Total ({rows.length} transaksi)</td>
          <td colSpan={2} className={`text-right tabular-nums ${warnaTotal}`}>{formatIDR(total)}</td>
        </tr>
      </tfoot>
    </table>
  );
}

export default async function LaporanCetakPage({ searchParams }: PageProps) {
  const params = await searchParams;
  // ?bulan= yang tidak berformat YYYY-MM (mis. diketik manual) jatuh ke bulan ini, bukan error 500
  const activeBulan = /^\d{4}-(0[1-9]|1[0-2])$/.test(params.bulan ?? "") ? params.bulan! : dayjs().format("YYYY-MM");
  const namaBulan = dayjs(activeBulan).locale("id").format("MMMM YYYY");

  const [summary, hppRes, saluranRes, transaksiRes] = await Promise.all([
    getSummaryKeuangan(activeBulan),
    hitungHPP(activeBulan),
    bandingkanSaluranJual(activeBulan),
    getTransaksi({ bulan: activeBulan, limit: 1000 }),
  ]);

  // getTransaksi mengurutkan terbaru dulu; laporan dibaca kronologis
  const kronologis = [...transaksiRes.data].reverse();
  const pemasukanList = denganKumulatif(kronologis.filter((t) => t.tipe === TipeTransaksi.PEMASUKAN));
  const pengeluaranList = denganKumulatif(kronologis.filter((t) => t.tipe === TipeTransaksi.PENGELUARAN));

  const rugi = summary.labaBersih < 0;
  const porsiKeluar =
    summary.totalPemasukan > 0 ? Math.min((summary.totalPengeluaran / summary.totalPemasukan) * 100, 100) : summary.totalPengeluaran > 0 ? 100 : 0;
  const totalBeban = hppRes.totalPengeluaran + hppRes.penyusutanBulanan;

  return (
    <ConfigProvider theme={temaKeuangan}>
      <div className="finance-ui laporan-root min-h-screen bg-[#f4f1ec] text-stone-900">
        <style>{`
          .laporan-tabel { width: 100%; border-collapse: collapse; font-size: 13px; }
          .laporan-tabel th { text-align: left; font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: .1em; color: #78716c; padding: 8px 10px; border-bottom: 1px solid #d6d3d1; }
          .laporan-tabel td { padding: 8px 10px; border-bottom: 1px solid #f0eeeb; vertical-align: top; }
          .laporan-tabel tfoot td { border-top: 2px solid #1c1917; border-bottom: 0; font-weight: 800; padding-top: 10px; }
          .laporan-tabel tr { break-inside: avoid; }
          @media print {
            @page { size: A4; margin: 2cm; }
            .no-print { display: none !important; }
            .laporan-root { background: white !important; min-height: 0 !important; }
            .laporan-lembar { box-shadow: none !important; border: 0 !important; padding: 0 !important; margin: 0 !important; max-width: none !important; border-radius: 0 !important; }
            .laporan-root * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
            .laporan-tabel { font-size: 10pt; }
          }
        `}</style>

        {/* Toolbar (layar saja) */}
        <div className="no-print sticky top-0 z-10 border-b border-stone-200 bg-[#f4f1ec]/90 backdrop-blur">
          <div className="mx-auto flex max-w-[860px] items-center justify-between gap-3 px-4 py-3">
            <div className="flex items-center gap-3">
              <Link href={`/keuangan?bulan=${activeBulan}`}>
                <Button shape="circle" icon={<ArrowLeftOutlined />} aria-label="Kembali ke Keuangan" />
              </Link>
              <div>
                <p className="m-0 text-sm font-bold text-stone-900">Pratinjau laporan · {namaBulan}</p>
                <p className="m-0 text-xs text-stone-500">Format A4, siap dicetak atau disimpan sebagai PDF.</p>
              </div>
            </div>
            <TombolCetak />
          </div>
        </div>

        {/* Lembar laporan */}
        <main className="laporan-lembar mx-auto my-8 max-w-[860px] rounded-sm bg-white px-8 py-10 md:px-14 md:py-14 shadow-[0_1px_2px_rgba(0,0,0,.06),0_12px_40px_-12px_rgba(28,25,23,.25)] space-y-10">
          {/* Kop */}
          <header className="flex items-start justify-between gap-6 border-b-[3px] border-stone-900 pb-5">
            <div className="flex items-center gap-4">
              <Image src="/images/img-dragon.png" alt="" width={52} height={52} unoptimized className="object-contain" />
              <div>
                <p className="m-0 text-[10px] font-bold uppercase tracking-[0.2em] text-pink-700">Laporan keuangan</p>
                <h1 className="m-0 text-2xl font-black tracking-tight text-stone-900">Kebun Buah Naga</h1>
                <p className="m-0 text-xs text-stone-500">Lamp Schedule Inc. · Jl. Raya Naga Hijau Blok B9, Banyuwangi</p>
              </div>
            </div>
            <div className="text-right shrink-0">
              <p className="m-0 text-[10px] font-bold uppercase tracking-[0.2em] text-stone-400">Periode</p>
              <p className="m-0 text-lg font-black text-stone-900">{namaBulan}</p>
            </div>
          </header>

          {/* I. Ringkasan */}
          <Bagian no="01" judul="Ringkasan">
            <div className="grid grid-cols-3 border border-stone-200 rounded-lg overflow-hidden">
              {[
                { label: "Pemasukan", nilai: summary.totalPemasukan, warna: "text-green-700" },
                { label: "Pengeluaran", nilai: summary.totalPengeluaran, warna: "text-pink-700" },
                { label: "Laba bersih", nilai: summary.labaBersih, warna: rugi ? "text-pink-700" : "text-stone-900" },
              ].map((k, i) => (
                <div key={k.label} className={`p-4 ${i > 0 ? "border-l border-stone-200" : ""} ${i === 2 ? "bg-stone-50" : ""}`}>
                  <p className="m-0 text-[10px] font-bold uppercase tracking-[0.12em] text-stone-500">{k.label}</p>
                  <p className={`m-0 mt-1 text-xl font-black tabular-nums tracking-tight ${k.warna}`}>{formatIDR(k.nilai)}</p>
                </div>
              ))}
            </div>

            <div className="mt-4">
              <div className="flex h-2 overflow-hidden rounded-full bg-green-600">
                <div className="h-full bg-pink-600" style={{ width: `${porsiKeluar}%` }} />
              </div>
              <p className="m-0 mt-1.5 text-xs text-stone-500">
                {summary.totalPemasukan === 0 && summary.totalPengeluaran === 0
                  ? "Belum ada transaksi di periode ini."
                  : summary.totalPemasukan === 0 || summary.totalPengeluaran > summary.totalPemasukan
                    ? "Pengeluaran melebihi pemasukan pada periode ini."
                    : `${porsiKeluar.toFixed(0)}% pemasukan terpakai untuk biaya kebun.`}
              </p>
            </div>

            <dl className="mt-5 grid grid-cols-3 gap-4 text-sm">
              {[
                { label: "Margin bersih", nilai: `${summary.marginPersen.toFixed(1)}%` },
                { label: "HPP per kg", nilai: hppRes.hppPerKg > 0 ? formatIDR(hppRes.hppPerKg) : "—" },
                { label: "Titik impas (BEP)", nilai: summary.bepKg > 0 ? `${summary.bepKg.toLocaleString("id-ID", { maximumFractionDigits: 0 })} kg` : "—" },
              ].map((m) => (
                <div key={m.label}>
                  <dt className="text-xs text-stone-500">{m.label}</dt>
                  <dd className="m-0 font-bold tabular-nums text-stone-900">{m.nilai}</dd>
                </div>
              ))}
            </dl>
          </Bagian>

          {/* II. Pemasukan */}
          <Bagian no="02" judul="Rincian pemasukan">
            {pemasukanList.length === 0 ? (
              <Kosong teks="Tidak ada transaksi pemasukan di periode ini." />
            ) : (
              <TabelTransaksiLaporan rows={pemasukanList} fallbackKeterangan="Penjualan buah naga" warnaTotal="text-green-700" />
            )}
          </Bagian>

          {/* III. Pengeluaran */}
          <Bagian no="03" judul="Rincian pengeluaran">
            {pengeluaranList.length === 0 ? (
              <Kosong teks="Tidak ada transaksi pengeluaran di periode ini." />
            ) : (
              <TabelTransaksiLaporan rows={pengeluaranList} fallbackKeterangan="—" warnaTotal="text-pink-700" />
            )}
          </Bagian>

          {/* IV. HPP */}
          <Bagian no="04" judul="Harga pokok produksi">
            <table className="laporan-tabel">
              <thead>
                <tr>
                  <th>Komponen biaya</th>
                  <th className="w-40">Porsi</th>
                  <th className="w-32 text-right">Biaya</th>
                </tr>
              </thead>
              <tbody>
                {[...hppRes.breakdown].sort((a, b) => b.jumlah - a.jumlah).map((item) => (
                  <tr key={item.label}>
                    <td>{formatKategoriName(item.label)}</td>
                    <td>
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 flex-1 rounded-full bg-stone-100 overflow-hidden">
                          <div className="h-full rounded-full bg-pink-600" style={{ width: `${item.persenDariTotal}%` }} />
                        </div>
                        <span className="w-10 text-right text-xs tabular-nums text-stone-500">{item.persenDariTotal.toFixed(0)}%</span>
                      </div>
                    </td>
                    <td className="text-right tabular-nums">{formatIDR(item.jumlah)}</td>
                  </tr>
                ))}
                <tr>
                  <td>Penyusutan aset kebun <span className="text-stone-400">(tiang, irigasi, alat)</span></td>
                  <td className="text-xs text-stone-400">dihitung terpisah</td>
                  <td className="text-right tabular-nums">{formatIDR(hppRes.penyusutanBulanan)}</td>
                </tr>
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={2}>Total beban produksi</td>
                  <td className="text-right tabular-nums">{formatIDR(totalBeban)}</td>
                </tr>
              </tfoot>
            </table>
            <div className="mt-4 flex items-baseline justify-between rounded-lg bg-stone-50 px-4 py-3 text-sm">
              <span className="text-stone-600">
                HPP per kg = {formatIDR(totalBeban)} ÷ {hppRes.totalPanenKg.toLocaleString("id-ID")} kg panen
              </span>
              <span className="font-black tabular-nums text-stone-900">{hppRes.hppPerKg > 0 ? formatIDR(hppRes.hppPerKg) : "—"}</span>
            </div>
          </Bagian>

          {/* V. Saluran jual */}
          <Bagian no="05" judul="Saluran penjualan">
            {saluranRes.length === 0 ? (
              <Kosong teks="Tidak ada catatan panen atau penjualan di periode ini." />
            ) : (
              <table className="laporan-tabel">
                <thead>
                  <tr>
                    <th>Saluran / pembeli</th>
                    <th className="text-right">Bobot</th>
                    <th className="text-right">Harga rata-rata</th>
                    <th className="text-right">Pendapatan</th>
                  </tr>
                </thead>
                <tbody>
                  {saluranRes.map((s) => (
                    <tr key={s.saluran}>
                      <td className="font-semibold">{formatKategoriName(s.saluran)}</td>
                      <td className="text-right tabular-nums">{s.totalKg.toLocaleString("id-ID")} kg</td>
                      <td className="text-right tabular-nums">{formatIDR(s.rataHarga)}/kg</td>
                      <td className="text-right tabular-nums font-semibold">{formatIDR(s.totalPendapatan)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Bagian>

          {/* VI. Catatan */}
          <Bagian no="06" judul="Catatan & rekomendasi">
            <div className="space-y-6 pt-3">
              {Array.from({ length: 5 }, (_, i) => (
                <div key={i} className="border-b border-dotted border-stone-400" />
              ))}
            </div>
          </Bagian>

          <footer className="flex justify-between border-t border-stone-200 pt-4 text-[11px] text-stone-400">
            <span>Sistem Informasi Manajemen Kebun Buah Naga</span>
            <span>Dicetak {dayjs().locale("id").format("DD MMMM YYYY, HH:mm")}</span>
          </footer>
        </main>
      </div>
    </ConfigProvider>
  );
}
