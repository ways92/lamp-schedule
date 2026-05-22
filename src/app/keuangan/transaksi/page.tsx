"use client";

import React, { useEffect, useState, useTransition, Suspense } from "react";
import { ConfigProvider, Button, Tooltip, DatePicker, Select } from "antd";
import { ArrowLeftOutlined, PlusOutlined, ReloadOutlined } from "@ant-design/icons";
import idID from "antd/es/locale/id_ID";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import dayjs from "dayjs";
import TabelTransaksi from "@/components/keuangan/TabelTransaksi";
import FormTransaksi from "@/components/keuangan/FormTransaksi";
import { formatIDR } from "@/components/keuangan/MetrikKeuangan";
import { TipeTransaksi, KategoriTransaksi } from "@prisma/client";
import SkeletonLoading from "@/components/SkeletonLoading";

const { RangePicker } = DatePicker;

interface Transaksi {
  id: string;
  tanggal: string;
  tipe: TipeTransaksi;
  kategori: KategoriTransaksi;
  jumlah: number;
  keterangan: string | null;
  buktiUrl: string | null;
  sumberAuto: boolean;
}

function TransaksiPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [data, setData] = useState<Transaksi[]>([]);
  const [total, setTotal] = useState(0);
  const [summary, setSummary] = useState({ pemasukan: 0, pengeluaran: 0, selisih: 0 });
  const [loading, setLoading] = useState(false);
  const [formVisible, setFormVisible] = useState(false);

  // States for filter inputs
  const [tipe, setTipe] = useState<string | undefined>(searchParams ? (searchParams.get("tipe") || undefined) : undefined);
  const [kategori, setKategori] = useState<string | undefined>(searchParams ? (searchParams.get("kategori") || undefined) : undefined);
  const [dateRange, setDateRange] = useState<[dayjs.Dayjs, dayjs.Dayjs] | null>(null);
  const [page, setPage] = useState(parseInt((searchParams ? searchParams.get("page") : "1") || "1"));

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

  const fetchData = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (tipe) params.set("tipe", tipe);
      if (kategori) params.set("kategori", kategori);
      if (dateRange) {
        params.set("startDate", dateRange[0].format("YYYY-MM-DD"));
        params.set("endDate", dateRange[1].format("YYYY-MM-DD"));
      }
      params.set("page", page.toString());
      params.set("limit", "20");

      const res = await fetch(`/api/keuangan/transaksi?${params.toString()}`);
      if (!res.ok) throw new Error("Gagal mengambil transaksi");
      const result = await res.json();

      setData(result.data);
      setTotal(result.total);

      // Hitung pemasukan vs pengeluaran dari data yang tampil
      let pem = 0;
      let pen = 0;
      result.data.forEach((tx: Transaksi) => {
        if (tx.tipe === TipeTransaksi.PEMASUKAN) {
          pem += tx.jumlah;
        } else {
          pen += tx.jumlah;
        }
      });
      setSummary({ pemasukan: pem, pengeluaran: pen, selisih: pem - pen });
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [tipe, kategori, dateRange, page]);

  const handleReset = () => {
    setTipe(undefined);
    setKategori(undefined);
    setDateRange(null);
    setPage(1);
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

  return (
    <div className="relative min-h-screen bg-gradient-to-br from-gray-200 via-gray-300 to-gray-100 text-black">
      {/* Background decorations */}
      <div className="absolute top-[-100px] right-[-100px] w-[250px] h-[250px] bg-gray-400 rounded-full shadow-[10px_10px_30px_rgba(0,0,0,0.3)]"></div>
      <div className="absolute bottom-1/4 left-1/4 w-96 h-96 bg-white opacity-30 blur-3xl rounded-full"></div>

      <ConfigProvider locale={idID}>
        <div className="relative z-10 p-4 max-w-7xl mx-auto pt-6 space-y-6">
          {/* Header */}
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Link href="/keuangan">
                <Tooltip title="Kembali ke Dashboard Keuangan" color="yellow">
                  <Button icon={<ArrowLeftOutlined />} />
                </Tooltip>
              </Link>
              <div>
                <h1 className="text-xl font-bold m-0 text-gray-800">Daftar Transaksi Keuangan</h1>
                <p className="text-gray-500 text-xs m-0">Tampilkan, cari, filter, dan kelola seluruh transaksi kebun Anda.</p>
              </div>
            </div>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => setFormVisible(true)}
              className="bg-indigo-600 hover:bg-indigo-700"
            >
              Tambah Transaksi
            </Button>
          </div>

          {/* Filter Bar */}
          <div className="bg-white/50 backdrop-blur-md border border-white/70 p-4 rounded-2xl shadow-sm flex flex-wrap items-center gap-3">
            {/* Tipe Dropdown */}
            <Select
              className="w-40"
              placeholder="Tipe Transaksi"
              value={tipe}
              onChange={(val) => {
                setTipe(val);
                setKategori(undefined);
                setPage(1);
              }}
              allowClear
              options={[
                { label: "Semua Tipe", value: "" },
                { label: "Pemasukan", value: TipeTransaksi.PEMASUKAN },
                { label: "Pengeluaran", value: TipeTransaksi.PENGELUARAN },
              ]}
            />

            {/* Kategori Dropdown */}
            <Select
              className="w-48"
              placeholder="Kategori"
              value={kategori}
              onChange={(val) => {
                setKategori(val);
                setPage(1);
              }}
              allowClear
              options={getKategoriOptions() as any}
            />

            {/* Range Picker */}
            <RangePicker
              value={dateRange}
              onChange={(dates) => {
                setDateRange(dates as any);
                setPage(1);
              }}
              className="w-64"
            />

            {/* Reset */}
            <Button icon={<ReloadOutlined />} onClick={handleReset}>
              Reset Filter
            </Button>
          </div>

          {/* Table */}
          <TabelTransaksi
            data={data}
            loading={loading}
            total={total}
            current={page}
            pageSize={20}
            onChange={(p) => setPage(p)}
            onDeleteSuccess={fetchData}
          />

          {/* Summary Bar */}
          <div className="bg-white/70 backdrop-blur-md border border-white/95 p-4 rounded-xl shadow-md flex justify-between items-center text-xs font-bold text-gray-700">
            <span>Menampilkan {data.length} dari {total} transaksi</span>
            <div className="flex items-center gap-6">
              <span>Pemasukan: <span className="text-emerald-600">{formatIDR(summary.pemasukan)}</span></span>
              <span>Pengeluaran: <span className="text-rose-600">{formatIDR(summary.pengeluaran)}</span></span>
              <div className="w-[1px] h-4 bg-gray-300" />
              <span>Selisih: <span className={summary.selisih >= 0 ? "text-emerald-700" : "text-rose-700"}>{formatIDR(summary.selisih)}</span></span>
            </div>
          </div>
        </div>

        {/* Modal FormTransaksi */}
        <FormTransaksi
          visible={formVisible}
          onClose={() => setFormVisible(false)}
          onSuccess={fetchData}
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
