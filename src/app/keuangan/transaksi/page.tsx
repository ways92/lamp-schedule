"use client";

import React, { useEffect, useState, useTransition, Suspense } from "react";
import { ConfigProvider, Button, Tooltip, DatePicker, Select, Segmented, Popconfirm } from "antd";
import { toast } from "react-hot-toast";
import { ArrowLeftOutlined, CloseOutlined, DeleteOutlined, DownloadOutlined, PlusOutlined, ReloadOutlined } from "@ant-design/icons";
import idID from "antd/es/locale/id_ID";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import dayjs from "dayjs";
import TabelTransaksi from "@/components/keuangan/TabelTransaksi";
import FormTransaksi from "@/components/keuangan/FormTransaksi";
import ImporXlsx from "@/components/keuangan/ImporXlsx";
import { formatIDR } from "@/components/keuangan/MetrikKeuangan";
import { TipeTransaksi, KategoriTransaksi, AkunTransaksi } from "@prisma/client";
import SkeletonLoading from "@/components/SkeletonLoading";
import { temaKeuangan } from "@/components/keuangan/temaKeuangan";

const { RangePicker } = DatePicker;

interface Transaksi {
  id: string;
  tanggal: string;
  tipe: TipeTransaksi;
  kategori: KategoriTransaksi;
  jumlahEkspektasi: number;
  jumlah: number;
  keterangan: string | null;
  buktiUrl: string | null;
  sumberAuto: boolean;
  akun?: AkunTransaksi | null;
}

type Arus = { masuk: number; keluar: number };
const KOSONG_ARUS: Arus = { masuk: 0, keluar: 0 };
const OPSI_AKUN = [
  { label: "Kas (tunai)", value: "CASH" },
  { label: "Bank (debit)", value: "DEBIT" },
  { label: "Akun belum diisi", value: "KOSONG" },
];

const Rp = ({ n, kelas = "" }: { n: number; kelas?: string }) => (
  <span className={`tabular-nums ${kelas}`}>{n < 0 ? "−" : ""}{formatIDR(Math.abs(n))}</span>
);

function TransaksiPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [data, setData] = useState<Transaksi[]>([]);
  const [total, setTotal] = useState(0);
  // Total semua transaksi sesuai filter, dihitung server (format seperti spreadsheet "Totalan")
  const [ringkasan, setRingkasan] = useState({
    masuk: { ekspektasi: 0, aktual: 0 },
    keluar: { ekspektasi: 0, aktual: 0 },
    perAkun: { CASH: KOSONG_ARUS, DEBIT: KOSONG_ARUS, KOSONG: KOSONG_ARUS } as Record<"CASH" | "DEBIT" | "KOSONG", Arus>,
  });
  const [loading, setLoading] = useState(false);
  const [formVisible, setFormVisible] = useState(false);
  const [editingRecord, setEditingRecord] = useState<Transaksi | null>(null);
  const [dipilih, setDipilih] = useState<string[]>([]);
  const [menghapus, setMenghapus] = useState(false);
  const [memilihSemua, setMemilihSemua] = useState(false);
  const [jumlahBisaDipilih, setJumlahBisaDipilih] = useState<number | null>(null); // hasil "pilih semua sesuai filter"

  const handleEdit = (record: Transaksi) => {
    setEditingRecord(record);
    setFormVisible(true);
  };

  const handleCloseForm = () => {
    setFormVisible(false);
    setTimeout(() => setEditingRecord(null), 300);
  };

  // States for filter inputs
  const [tipe, setTipe] = useState<string | undefined>(searchParams ? (searchParams.get("tipe") || undefined) : undefined);
  const [kategori, setKategori] = useState<string | undefined>(searchParams ? (searchParams.get("kategori") || undefined) : undefined);
  const [akun, setAkun] = useState<string | undefined>(searchParams ? (searchParams.get("akun") || undefined) : undefined);
  const [dateRange, setDateRange] = useState<[dayjs.Dayjs, dayjs.Dayjs] | null>(null);
  const [page, setPage] = useState(parseInt((searchParams ? searchParams.get("page") : "1") || "1"));
  const [pageSize, setPageSize] = useState(10);

  // Parse initial date params if present
  useEffect(() => {
    if (!searchParams) return;
    const start = searchParams.get("startDate");
    const end = searchParams.get("endDate");
    if (start && end) {
      setDateRange([dayjs(start), dayjs(end)]);
    } else {
      setDateRange(null);
    }
  }, [searchParams]);

  const paramsFilter = () => {
    const params = new URLSearchParams();
    if (tipe) params.set("tipe", tipe);
    if (kategori) params.set("kategori", kategori);
    if (akun) params.set("akun", akun);
    if (dateRange) {
      params.set("startDate", dateRange[0].format("YYYY-MM-DD"));
      params.set("endDate", dateRange[1].format("YYYY-MM-DD"));
    }
    return params;
  };

  // Centangan bertahan saat pindah halaman, tapi dikosongkan saat filter berubah
  // supaya transaksi di luar filter tidak ikut terhapus tanpa terlihat.
  useEffect(() => {
    setDipilih([]);
    setJumlahBisaDipilih(null);
  }, [tipe, kategori, akun, dateRange]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const params = paramsFilter();
      params.set("page", page.toString());
      params.set("limit", pageSize.toString());

      const res = await fetch(`/api/keuangan/transaksi?${params.toString()}`);
      if (!res.ok) throw new Error("Gagal mengambil transaksi");
      const result = await res.json();

      setData(result.data);
      setTotal(result.total);

      setRingkasan(result.ringkasan);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [tipe, kategori, akun, dateRange, page, pageSize]);

  const handleReset = () => {
    setTipe(undefined);
    setKategori(undefined);
    setAkun(undefined);
    setDateRange(null);
    setPage(1);
    setPageSize(20);
    router.push("/keuangan/transaksi");
  };

  const getKategoriOptions = () => {
    if (tipe === TipeTransaksi.PEMASUKAN) {
      return [
        { label: "Penjualan Buah", value: KategoriTransaksi.PENJUALAN_BUAH },
        { label: "Penjualan Bibit", value: KategoriTransaksi.PENJUALAN_BIBIT },
        { label: "Subsidi", value: KategoriTransaksi.SUBSIDI },
        { label: "Hibah", value: KategoriTransaksi.HIBAH },
        { label: "Lainnya", value: KategoriTransaksi.LAINNYA_MASUK },
      ];
    } else if (tipe === TipeTransaksi.PENGELUARAN) {
      return [
        { label: "Pupuk", value: KategoriTransaksi.PUPUK },
        { label: "Pestisida", value: KategoriTransaksi.PESTISIDA },
        { label: "Upah Pekerja", value: KategoriTransaksi.UPAH },
        { label: "Irigasi & Air", value: KategoriTransaksi.IRIGASI },
        { label: "Alat Kebun", value: KategoriTransaksi.ALAT },
        { label: "Transportasi", value: KategoriTransaksi.TRANSPORTASI },
        { label: "Penyusutan Aset", value: KategoriTransaksi.PENYUSUTAN },
        { label: "Lain-lain", value: KategoriTransaksi.LAINNYA_KELUAR },
      ];
    } else {
      return [
        { label: "Penjualan Buah", value: KategoriTransaksi.PENJUALAN_BUAH },
        { label: "Penjualan Bibit", value: KategoriTransaksi.PENJUALAN_BIBIT },
        { label: "Subsidi", value: KategoriTransaksi.SUBSIDI },
        { label: "Hibah", value: KategoriTransaksi.HIBAH },
        { label: "Pupuk", value: KategoriTransaksi.PUPUK },
        { label: "Pestisida", value: KategoriTransaksi.PESTISIDA },
        { label: "Upah Pekerja", value: KategoriTransaksi.UPAH },
        { label: "Irigasi & Air", value: KategoriTransaksi.IRIGASI },
        { label: "Alat Kebun", value: KategoriTransaksi.ALAT },
        { label: "Transportasi", value: KategoriTransaksi.TRANSPORTASI },
        { label: "Penyusutan Aset", value: KategoriTransaksi.PENYUSUTAN },
      ];
    }
  };

  const namaKategori = (k: string) =>
    (getKategoriOptions() as { label: string; value: string }[]).find((o) => o.value === k)?.label ??
    k.replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());

  const filterAktif = [
    tipe && {
      key: "tipe",
      jenis: "Tipe",
      label: tipe === TipeTransaksi.PEMASUKAN ? "Uang masuk" : "Uang keluar",
      titik: tipe === TipeTransaksi.PEMASUKAN ? "bg-green-500" : "bg-pink-500",
      hapus: () => { setTipe(undefined); setKategori(undefined); setPage(1); },
    },
    kategori && {
      key: "kategori",
      jenis: "Kategori",
      label: namaKategori(kategori),
      hapus: () => { setKategori(undefined); setPage(1); },
    },
    akun && {
      key: "akun",
      jenis: "Akun",
      label: OPSI_AKUN.find((o) => o.value === akun)?.label ?? akun,
      hapus: () => { setAkun(undefined); setPage(1); },
    },
    dateRange && {
      key: "tanggal",
      jenis: "Tanggal",
      label: `${dateRange[0].format("D MMM YYYY")} – ${dateRange[1].format("D MMM YYYY")}`,
      hapus: () => { setDateRange(null); setPage(1); },
    },
  ].filter(Boolean) as { key: string; jenis: string; label: string; titik?: string; hapus: () => void }[];

  const hapusTerpilih = async () => {
    setMenghapus(true);
    try {
      const res = await fetch("/api/keuangan/transaksi", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: dipilih }),
      });
      const hasil = await res.json();
      if (!res.ok) throw new Error(hasil.error || "Gagal menghapus transaksi");
      toast.success(`${hasil.dihapus} transaksi dihapus${hasil.dilewati ? `, ${hasil.dilewati} dilewati` : ""}`);
      setDipilih([]);
      setJumlahBisaDipilih(null);
      // halaman aktif bisa hilang setelah penghapusan lintas halaman -> pindah ke halaman terakhir yang ada
      const halamanTerakhir = Math.max(1, Math.ceil((total - hasil.dihapus) / pageSize));
      if (page > halamanTerakhir) setPage(halamanTerakhir);
      else fetchData();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setMenghapus(false);
    }
  };

  const pilihSemuaSesuaiFilter = async () => {
    setMemilihSemua(true);
    try {
      const params = paramsFilter();
      params.set("hanyaId", "1");
      const res = await fetch(`/api/keuangan/transaksi?${params.toString()}`);
      const hasil = await res.json();
      if (!res.ok) throw new Error(hasil.error || "Gagal memilih semua transaksi");
      setDipilih(hasil.ids);
      setJumlahBisaDipilih(hasil.ids.length);
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setMemilihSemua(false);
    }
  };

  const idHalamanIni = data.filter((t) => !t.sumberAuto).map((t) => t.id);
  const halamanIniTerpilihSemua = idHalamanIni.length > 0 && idHalamanIni.every((id) => dipilih.includes(id));
  const semuaSesuaiFilterTerpilih = jumlahBisaDipilih !== null && dipilih.length >= jumlahBisaDipilih;

  const { masuk, keluar } = ringkasan;
  const barisRingkasan = [
    { label: "Total catatan", sub: "expected", masuk: masuk.ekspektasi, keluar: keluar.ekspektasi },
    { label: "Total aktual", sub: "bank/kas", masuk: masuk.aktual, keluar: keluar.aktual },
  ].map((r) => ({ ...r, sisa: r.masuk - r.keluar }));
  // Selisih = catatan − aktual (positif: uang yang dicatat belum masuk/keluar di bank/kas)
  const selisih = {
    masuk: masuk.ekspektasi - masuk.aktual,
    keluar: keluar.ekspektasi - keluar.aktual,
    sisa: barisRingkasan[0].sisa - barisRingkasan[1].sisa,
  };
  // Saldo per akun seperti tabel "Tunai / Debit / Gabungan" di spreadsheet (nilai aktual)
  const { perAkun } = ringkasan;
  const barisAkun = [
    { key: "CASH", label: "Tunai (Cash)", ...perAkun.CASH },
    { key: "DEBIT", label: "Debit (Bank)", ...perAkun.DEBIT },
    ...(perAkun.KOSONG.masuk || perAkun.KOSONG.keluar ? [{ key: "KOSONG", label: "Belum ada akun", ...perAkun.KOSONG }] : []),
    { key: "GABUNGAN", label: "Gabungan", masuk: masuk.aktual, keluar: keluar.aktual },
  ].map((r) => ({ ...r, sisa: r.masuk - r.keluar }));
  const warnaSelisih = (n: number) => (n === 0 ? "text-stone-500" : "text-amber-400");

  return (
    <div className="keuangan-ui min-h-screen bg-[#f4f1ec] text-stone-900">
      <ConfigProvider
        locale={idID}
        theme={temaKeuangan}
      >
        <main className="px-3 py-4 sm:p-6 md:p-8 max-w-6xl mx-auto space-y-5 sm:space-y-6">
          {/* Header */}
          <header className="anim-naik flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Link href="/keuangan">
                <Tooltip title="Kembali ke Keuangan">
                  <Button shape="circle" icon={<ArrowLeftOutlined />} aria-label="Kembali ke Keuangan" />
                </Tooltip>
              </Link>
              <div>
                <h1 className="text-xl md:text-2xl font-black tracking-tight m-0 text-stone-900">Buku Transaksi</h1>
                <p className="text-stone-500 text-xs m-0">Semua uang masuk dan keluar kebun, dibandingkan dengan catatannya.</p>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 [&_.ant-btn]:max-sm:w-full [&_.ant-btn]:max-sm:!px-3">
              <ImporXlsx onSuccess={fetchData} />
              {/* Unduh sesuai filter aktif; format sama dengan impor */}
              <a href={`/api/keuangan/ekspor?${paramsFilter().toString()}`} download className="contents">
                <Button shape="round" size="large" icon={<DownloadOutlined />} disabled={total === 0}>
                  Ekspor Excel
                </Button>
              </a>
              <Button
                type="primary"
                shape="round"
                size="large"
                className="max-sm:col-span-2"
                icon={<PlusOutlined />}
                onClick={() => {
                  setEditingRecord(null);
                  setFormVisible(true);
                }}
              >
                Catat transaksi
              </Button>
            </div>
          </header>

          {/* Ringkasan: total semua transaksi sesuai filter */}
          <section className="anim-naik rounded-3xl bg-stone-900 text-stone-100 p-4 sm:p-5 md:p-6" style={{ ["--d" as string]: "80ms" }}>
            <div className="flex flex-wrap items-baseline justify-between gap-3 mb-4">
              <h2 className="m-0 text-sm font-semibold text-stone-300">Ringkasan saldo</h2>
              <span className="text-xs text-stone-500 tabular-nums">
                {filterAktif.length > 0 ? `${total} transaksi sesuai filter` : `Semua ${total} transaksi`}
              </span>
            </div>
            {/* Ponsel: kartu bertumpuk, tanpa gulir ke samping */}
            <div className="grid gap-2 sm:hidden">
              {[
                ...barisRingkasan.map((r) => ({ ...r, selisihBaris: false })),
                { label: "Selisih", sub: "catatan − aktual", masuk: selisih.masuk, keluar: selisih.keluar, sisa: selisih.sisa, selisihBaris: true },
              ].map((r) => (
                <div key={r.label} className={`rounded-2xl p-3 ${r.selisihBaris ? "bg-stone-800/60 ring-1 ring-stone-700" : "bg-stone-800/40"}`}>
                  <p className="m-0 mb-2 text-sm">
                    <span className={`font-semibold ${r.selisihBaris ? "text-amber-300" : "text-white"}`}>{r.label}</span>
                    <span className="ml-1.5 text-xs text-stone-500">{r.sub}</span>
                  </p>
                  <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
                    <dt className="text-stone-400">Masuk</dt>
                    <dd className="m-0 text-right font-semibold"><Rp n={r.masuk} kelas={r.selisihBaris ? warnaSelisih(r.masuk) : "text-green-400"} /></dd>
                    <dt className="text-stone-400">Keluar</dt>
                    <dd className="m-0 text-right font-semibold"><Rp n={r.keluar} kelas={r.selisihBaris ? warnaSelisih(r.keluar) : "text-pink-400"} /></dd>
                    <dt className="text-stone-300 font-semibold">Sisa saldo</dt>
                    <dd className="m-0 text-right font-black"><Rp n={r.sisa} kelas={r.selisihBaris ? warnaSelisih(r.sisa) : r.sisa < 0 ? "text-pink-400" : "text-white"} /></dd>
                  </dl>
                </div>
              ))}
            </div>

            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full min-w-[560px] border-collapse text-sm">
                <thead>
                  <tr className="text-[11px] uppercase tracking-wider text-stone-500">
                    <th className="py-2 pr-4 text-left font-semibold">Tipe</th>
                    <th className="py-2 px-4 text-right font-semibold"><span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-green-500" />Masuk</span></th>
                    <th className="py-2 px-4 text-right font-semibold"><span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-pink-500" />Keluar</span></th>
                    <th className="py-2 pl-4 text-right font-semibold text-stone-300">Sisa saldo</th>
                  </tr>
                </thead>
                <tbody>
                  {barisRingkasan.map((r) => (
                    <tr key={r.label} className="border-t border-stone-800">
                      <td className="py-3 pr-4">
                        <span className="font-semibold text-white">{r.label}</span>
                        <span className="ml-1.5 text-xs text-stone-500">{r.sub}</span>
                      </td>
                      <td className="py-3 px-4 text-right"><Rp n={r.masuk} kelas="text-green-400" /></td>
                      <td className="py-3 px-4 text-right"><Rp n={r.keluar} kelas="text-pink-400" /></td>
                      <td className="py-3 pl-4 text-right"><Rp n={r.sisa} kelas={`text-lg font-black ${r.sisa < 0 ? "text-pink-400" : "text-white"}`} /></td>
                    </tr>
                  ))}
                  <tr className="border-t-2 border-stone-600">
                    <td className="py-3 pr-4">
                      <span className="font-semibold text-amber-300">Selisih</span>
                      <span className="ml-1.5 text-xs text-stone-500">catatan − aktual</span>
                    </td>
                    <td className="py-3 px-4 text-right font-bold"><Rp n={selisih.masuk} kelas={warnaSelisih(selisih.masuk)} /></td>
                    <td className="py-3 px-4 text-right font-bold"><Rp n={selisih.keluar} kelas={warnaSelisih(selisih.keluar)} /></td>
                    <td className="py-3 pl-4 text-right font-bold"><Rp n={selisih.sisa} kelas={warnaSelisih(selisih.sisa)} /></td>
                  </tr>
                </tbody>
              </table>
            </div>

            <h3 className="m-0 mt-5 mb-2 text-xs font-semibold uppercase tracking-wider text-stone-500">Sisa saldo yang dipegang · per akun</h3>
            <div className={`grid gap-2 sm:grid-cols-2 ${barisAkun.length > 3 ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
              {barisAkun.map((r) => (
                <div
                  key={r.key}
                  className={`rounded-2xl p-3 ${r.key === "GABUNGAN" ? "bg-stone-100 text-stone-900" : r.key === "KOSONG" ? "ring-1 ring-dashed ring-stone-600" : "bg-stone-800/50"}`}
                >
                  <p className={`m-0 mb-1.5 text-sm font-semibold ${r.key === "GABUNGAN" ? "" : r.key === "KOSONG" ? "text-amber-300" : "text-white"}`}>{r.label}</p>
                  <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs">
                    <dt className={r.key === "GABUNGAN" ? "text-stone-500" : "text-stone-400"}>Masuk</dt>
                    <dd className="m-0 text-right font-semibold"><Rp n={r.masuk} kelas={r.key === "GABUNGAN" ? "text-green-700" : "text-green-400"} /></dd>
                    <dt className={r.key === "GABUNGAN" ? "text-stone-500" : "text-stone-400"}>Keluar</dt>
                    <dd className="m-0 text-right font-semibold"><Rp n={r.keluar} kelas={r.key === "GABUNGAN" ? "text-pink-700" : "text-pink-400"} /></dd>
                  </dl>
                  <p className="m-0 mt-1.5 text-right text-lg font-black">
                    <Rp n={r.sisa} kelas={r.sisa < 0 ? (r.key === "GABUNGAN" ? "text-pink-700" : "text-pink-400") : ""} />
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Filter */}
          <section className="anim-naik flex flex-col md:flex-row md:items-center gap-3" style={{ ["--d" as string]: "140ms" }}>
            <Segmented
              value={tipe ?? ""}
              onChange={(val) => {
                setTipe((val as string) || undefined);
                setKategori(undefined);
                setPage(1);
              }}
              options={[
                { label: "Semua", value: "" },
                { label: <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-green-600" />Masuk</span>, value: TipeTransaksi.PEMASUKAN },
                { label: <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-pink-600" />Keluar</span>, value: TipeTransaksi.PENGELUARAN },
              ]}
              className="self-start !bg-stone-200/70 !p-1"
            />
            <Select
              className="w-full md:w-52"
              placeholder="Semua kategori"
              value={kategori}
              onChange={(val) => {
                setKategori(val);
                setPage(1);
              }}
              allowClear
              options={getKategoriOptions() as any}
            />
            <Select
              className="w-full md:w-44"
              placeholder="Semua akun"
              value={akun}
              onChange={(val) => {
                setAkun(val);
                setPage(1);
              }}
              allowClear
              options={OPSI_AKUN}
            />
            <RangePicker
              value={dateRange}
              onChange={(dates) => {
                setDateRange(dates as any);
                setPage(1);
              }}
              className="w-full md:w-72"
              classNames={{ popup: "rentang-popup" }}
            />
            {filterAktif.length > 0 && (
              <Button type="text" icon={<ReloadOutlined />} onClick={handleReset} className="md:ml-auto self-start md:self-auto bg-black hover:bg-black/10 text-stone-100 hover:text-stone-900 rounded-full">
                Reset
              </Button>
            )}
          </section>

          {/* Indikator filter aktif */}
          {filterAktif.length > 0 && (
            <div className="anim-naik flex flex-wrap items-center gap-2 -mt-2" aria-live="polite">
              <span className="text-xs font-semibold text-stone-500">
                Filter aktif · {total} hasil
              </span>
              {filterAktif.map((f) => (
                <span
                  key={f.key}
                  className="inline-flex items-center gap-1.5 rounded-full bg-stone-900 pl-3 pr-1 py-1 text-xs font-semibold text-white"
                >
                  {f.titik && <span className={`h-2 w-2 rounded-full ${f.titik}`} />}
                  <span className="text-stone-400 font-normal">{f.jenis}:</span>
                  {f.label}
                  <button
                    type="button"
                    onClick={f.hapus}
                    aria-label={`Hapus filter ${f.jenis} ${f.label}`}
                    className="ml-0.5 flex h-5 w-5 items-center justify-center rounded-full text-stone-400 transition-colors hover:bg-pink-600 hover:text-white"
                  >
                    <CloseOutlined className="text-[10px]" />
                  </button>
                </span>
              ))}
              {filterAktif.length > 1 && (
                <button type="button" onClick={handleReset} className="rounded-full px-2.5 py-1 text-xs font-semibold text-pink-700 transition-colors hover:bg-pink-700 hover:text-white">
                  Hapus semua
                </button>
              )}
            </div>
          )}

          {/* Tabel */}
          <section className="anim-naik rounded-3xl bg-white border border-stone-200 p-2 md:p-4" style={{ ["--d" as string]: "200ms" }}>
            {dipilih.length > 0 && (
              <div className="mb-2 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-stone-900 px-4 py-2.5 text-white" aria-live="polite">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                  <span className="font-semibold">
                    {semuaSesuaiFilterTerpilih ? `Semua ${dipilih.length} transaksi sesuai filter dipilih` : `${dipilih.length} transaksi dipilih`}
                  </span>
                  {halamanIniTerpilihSemua && !semuaSesuaiFilterTerpilih && total > idHalamanIni.length && (
                    <button
                      type="button"
                      onClick={pilihSemuaSesuaiFilter}
                      disabled={memilihSemua}
                      className="rounded-full px-2.5 py-1 text-xs font-semibold text-pink-300 underline-offset-2 transition-colors hover:bg-pink-600 hover:text-white disabled:opacity-60"
                    >
                      {memilihSemua ? "Memilih…" : "Pilih semua transaksi sesuai filter"}
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => { setDipilih([]); setJumlahBisaDipilih(null); }}
                    className="rounded-full px-3 py-1.5 text-xs font-semibold text-stone-300 transition-colors hover:bg-stone-700 hover:text-white"
                  >
                    Batal pilih
                  </button>
                  <Popconfirm
                    title={`Hapus ${dipilih.length} transaksi?`}
                    description="Transaksi yang dihapus tidak bisa dikembalikan."
                    okText="Ya, hapus"
                    cancelText="Batal"
                    okButtonProps={{ danger: true, loading: menghapus }}
                    onConfirm={hapusTerpilih}
                  >
                    <button
                      type="button"
                      disabled={menghapus}
                      className="inline-flex items-center gap-1.5 rounded-full bg-pink-600 px-3.5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-pink-500 disabled:opacity-60"
                    >
                      <DeleteOutlined /> Hapus {dipilih.length} transaksi
                    </button>
                  </Popconfirm>
                </div>
              </div>
            )}
            <TabelTransaksi
              selectedIds={dipilih}
              onSelectChange={setDipilih}
              data={data}
              loading={loading}
              total={total}
              current={page}
              pageSize={pageSize}
              onChange={(p, ps) => {
                setPage(p);
                if (ps && ps !== pageSize) {
                  setPageSize(ps);
                  setPage(1);
                }
              }}
              onDeleteSuccess={fetchData}
              onEdit={handleEdit}
            />
          </section>
        </main>

        {/* Modal FormTransaksi */}
        <FormTransaksi
          visible={formVisible}
          onClose={handleCloseForm}
          onSuccess={fetchData}
          initialData={editingRecord}
        />
      </ConfigProvider>
    </div>
  );
}

export default function TransaksiPage() {
  return (
    <Suspense fallback={<SkeletonLoading />}>
      <TransaksiPageContent />
    </Suspense>
  );
}
