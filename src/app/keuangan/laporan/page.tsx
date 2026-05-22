import React from "react";
import dayjs from "dayjs";
import { getSummaryKeuangan, getTransaksi } from "@/lib/actions/keuangan";
import { hitungHPP, bandingkanSaluranJual, hitungBEP } from "@/lib/kalkulasi/hpp";
import { formatIDR } from "@/components/keuangan/MetrikKeuangan";
import { TipeTransaksi } from "@prisma/client";
import { PrinterOutlined } from "@ant-design/icons";

interface PageProps {
  searchParams: Promise<{ bulan?: string }>;
}

export default async function LaporanCetakPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const activeBulan = params.bulan || dayjs().format("YYYY-MM");

  // Fetch all detailed report data directly on server
  const [summary, hppRes, saluranRes, transaksiRes] = await Promise.all([
    getSummaryKeuangan(activeBulan),
    hitungHPP(activeBulan),
    bandingkanSaluranJual(activeBulan),
    getTransaksi({ bulan: activeBulan, limit: 1000 }),
  ]);

  const pemasukanList = transaksiRes.data.filter((t) => t.tipe === TipeTransaksi.PEMASUKAN);
  const pengeluaranList = transaksiRes.data.filter((t) => t.tipe === TipeTransaksi.PENGELUARAN);

  // Subtotal accumulators for table rendering
  let subtotalPemasukan = 0;
  let subtotalPengeluaran = 0;

  const formatKategoriName = (cat: string) => {
    return cat.replace("_", " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
  };

  return (
    <div className="min-h-screen bg-white p-8 md:p-12 text-black font-serif printable-report">
      {/* CSS overrides for print */}
      <style dangerouslySetInnerHTML={{ __html: `
        @media print {
          body {
            background: white !important;
            color: black !important;
            font-family: Georgia, serif !important;
            font-size: 12pt !important;
          }
          .no-print {
            display: none !important;
          }
          .printable-report {
            padding: 0 !important;
            margin: 0 !important;
          }
          table {
            border-collapse: collapse !important;
            width: 100% !important;
          }
          th, td {
            border: 1px solid #000000 !important;
            padding: 6px 10px !important;
            font-size: 10pt !important;
          }
          .page-break {
            page-break-before: always !important;
          }
          @page {
            size: A4;
            margin: 2cm;
          }
        }
        table {
          width: 100%;
          border-collapse: collapse;
          margin-top: 10px;
          margin-bottom: 20px;
        }
        th, td {
          border: 1px solid #d1d5db;
          padding: 8px 12px;
          text-align: left;
        }
        th {
          background-color: #f9fafb;
          font-weight: bold;
        }
      ` }} />

      {/* Action Bar (Screen Only) */}
      <div className="no-print flex justify-between items-center bg-gray-50 border border-gray-200 p-4 rounded-xl mb-8 font-sans">
        <div>
          <h2 className="text-gray-800 font-bold text-base m-0">Pratinjau Laporan Cetak</h2>
          <p className="text-gray-500 text-xs m-0">Laporan disiapkan dalam standar format cetak kertas A4.</p>
        </div>
        <button
          onClick={() => typeof window !== "undefined" && window.print()}
          className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-4 py-2 rounded-lg cursor-pointer transition-colors"
        >
          <PrinterOutlined /> Cetak / Simpan PDF
        </button>
      </div>

      {/* LAPORAN KONTEN UTAMA */}
      <div className="space-y-8">
        {/* Header Laporan */}
        <div className="flex justify-between items-start border-b-2 border-black pb-4">
          <div>
            <h1 className="text-2xl font-black uppercase tracking-wide m-0">Laporan Keuangan & Analitik</h1>
            <p className="text-gray-600 text-sm font-sans mt-1">Kebun Buah Naga - Lamp Schedule Inc.</p>
            <p className="text-gray-500 text-xs font-sans m-0">Jl. Raya Naga Hijau Blok B9, Banyuwangi</p>
          </div>
          <div className="text-right font-sans text-xs text-gray-500">
            <p className="m-0">Periode Laporan:</p>
            <p className="font-bold text-gray-800 text-sm">{dayjs(activeBulan).format("MMMM YYYY")}</p>
          </div>
        </div>

        {/* Ringkasan Eksekutif */}
        <div>
          <h3 className="text-lg font-bold uppercase tracking-wider mb-2">I. Ringkasan Eksekutif</h3>
          <table className="min-w-full">
            <tbody>
              <tr>
                <td className="font-bold bg-gray-50 w-1/2">Total Pemasukan</td>
                <td className="font-bold text-emerald-600">{formatIDR(summary.totalPemasukan)}</td>
              </tr>
              <tr>
                <td className="font-bold bg-gray-50">Total Pengeluaran</td>
                <td className="font-bold text-rose-600">{formatIDR(summary.totalPengeluaran)}</td>
              </tr>
              <tr>
                <td className="font-bold bg-gray-50">Laba Bersih</td>
                <td className="font-bold text-blue-600">{formatIDR(summary.labaBersih)}</td>
              </tr>
              <tr>
                <td className="font-bold bg-gray-50">Margin Keuntungan Bersih (%)</td>
                <td className="font-bold">{summary.marginPersen.toFixed(1)}%</td>
              </tr>
              <tr>
                <td className="font-bold bg-gray-50">Harga Pokok Produksi (HPP per kg)</td>
                <td className="font-bold">{formatIDR(hppRes.hppPerKg)}</td>
              </tr>
              <tr>
                <td className="font-bold bg-gray-50">Break Even Point (BEP dalam kg)</td>
                <td className="font-bold">{summary.bepKg.toFixed(0)} kg</td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Rincian Pemasukan */}
        <div>
          <h3 className="text-lg font-bold uppercase tracking-wider mb-2">II. Rincian Pemasukan</h3>
          {pemasukanList.length === 0 ? (
            <p className="text-gray-400 italic text-sm">Tidak ada transaksi pemasukan di periode ini.</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Tanggal</th>
                  <th>Keterangan</th>
                  <th>Kategori</th>
                  <th className="text-right">Jumlah</th>
                  <th className="text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody>
                {pemasukanList.map((t) => {
                  subtotalPemasukan += t.jumlah;
                  return (
                    <tr key={t.id}>
                      <td>{dayjs(t.tanggal).format("DD/MM/YYYY")}</td>
                      <td>{t.keterangan || "Penjualan Buah Naga"}</td>
                      <td>{formatKategoriName(t.kategori)}</td>
                      <td className="text-right">{formatIDR(t.jumlah)}</td>
                      <td className="text-right font-bold">{formatIDR(subtotalPemasukan)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        <div className="page-break" />

        {/* Rincian Pengeluaran */}
        <div>
          <h3 className="text-lg font-bold uppercase tracking-wider mb-2">III. Rincian Pengeluaran</h3>
          {pengeluaranList.length === 0 ? (
            <p className="text-gray-400 italic text-sm">Tidak ada transaksi pengeluaran di periode ini.</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Tanggal</th>
                  <th>Keterangan</th>
                  <th>Kategori</th>
                  <th className="text-right">Jumlah</th>
                  <th className="text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody>
                {pengeluaranList.map((t) => {
                  subtotalPengeluaran += t.jumlah;
                  return (
                    <tr key={t.id}>
                      <td>{dayjs(t.tanggal).format("DD/MM/YYYY")}</td>
                      <td>{t.keterangan || "-"}</td>
                      <td>{formatKategoriName(t.kategori)}</td>
                      <td className="text-right">{formatIDR(t.jumlah)}</td>
                      <td className="text-right font-bold">{formatIDR(subtotalPengeluaran)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Analisis HPP */}
        <div>
          <h3 className="text-lg font-bold uppercase tracking-wider mb-2">IV. Analisis Harga Pokok Produksi (HPP)</h3>
          <table>
            <thead>
              <tr>
                <th>Komponen Pengeluaran</th>
                <th className="text-right">Total Biaya</th>
                <th className="text-right">Persentase</th>
              </tr>
            </thead>
            <tbody>
              {hppRes.breakdown.map((item, idx) => (
                <tr key={idx}>
                  <td>{formatKategoriName(item.label)}</td>
                  <td className="text-right">{formatIDR(item.jumlah)}</td>
                  <td className="text-right">{item.persenDariTotal.toFixed(1)}%</td>
                </tr>
              ))}
              <tr>
                <td className="font-bold">Penyusutan Aset Kebun (Tiang/Irigasi/Alat)</td>
                <td className="text-right font-bold">{formatIDR(hppRes.penyusutanBulanan)}</td>
                <td className="text-right">-</td>
              </tr>
              <tr className="bg-gray-50 font-extrabold">
                <td>Total Beban Produksi Bulanan</td>
                <td className="text-right">{formatIDR(hppRes.totalPengeluaran + hppRes.penyusutanBulanan)}</td>
                <td className="text-right">100%</td>
              </tr>
            </tbody>
          </table>
          <p className="text-xs italic text-gray-500 mt-1">
            * HPP per kg dihitung dari (Total Beban Produksi Bulanan / Total Kg Panen bulan ini).
          </p>
        </div>

        {/* Perbandingan Saluran Jual */}
        <div>
          <h3 className="text-lg font-bold uppercase tracking-wider mb-2">V. Analisis Saluran Penjualan</h3>
          {saluranRes.length === 0 ? (
            <p className="text-gray-400 italic text-sm">Tidak ada data catatan panen/penjualan di periode ini.</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Saluran / Pembeli</th>
                  <th className="text-right">Total Bobot (kg)</th>
                  <th className="text-right">Rata-Rata Harga Jual</th>
                  <th className="text-right">Total Pendapatan</th>
                </tr>
              </thead>
              <tbody>
                {saluranRes.map((s, idx) => (
                  <tr key={idx}>
                    <td className="font-bold">{formatKategoriName(s.saluran)}</td>
                    <td className="text-right">{s.totalKg.toLocaleString("id-ID")} kg</td>
                    <td className="text-right">{formatIDR(s.rataHarga)} / kg</td>
                    <td className="text-right font-bold">{formatIDR(s.totalPendapatan)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="page-break" />

        {/* Catatan & Rekomendasi */}
        <div className="pt-4">
          <h3 className="text-lg font-bold uppercase tracking-wider mb-2">VI. Catatan & Rekomendasi</h3>
          <div className="space-y-4 pt-2">
            <div className="border-b border-gray-400 h-6"></div>
            <div className="border-b border-gray-400 h-6"></div>
            <div className="border-b border-gray-400 h-6"></div>
            <div className="border-b border-gray-400 h-6"></div>
            <div className="border-b border-gray-400 h-6"></div>
          </div>
        </div>

        {/* Footer Cetak */}
        <div className="text-center text-xs text-gray-400 font-sans border-t border-gray-200 pt-8 mt-12">
          <p className="m-0">Dicetak pada {dayjs().format("DD MMMM YYYY HH:mm")} WIB</p>
          <p className="m-0">Sistem Informasi Manajemen Kebun Buah Naga - Lamp Schedule Inc.</p>
        </div>
      </div>
    </div>
  );
}
