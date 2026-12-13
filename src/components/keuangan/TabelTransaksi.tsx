"use client";

import React, { useState } from "react";
import { Table, Tooltip, Button, Popconfirm, Image } from "antd";
import { toast } from "react-hot-toast";
import { CameraOutlined, DeleteOutlined, EditOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { formatIDR } from "./MetrikKeuangan";

// 🌟 1. IMPORT SERVER ACTION DI SINI SECARA STATIS
import { deleteTransaksi } from "@/actions/keuangan-actions";
import { TipeTransaksi, KategoriTransaksi, AkunTransaksi } from "@prisma/client";
import { kodeTransaksi } from "@/lib/keuangan/validasi";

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

// Warna label seperti dropdown di spreadsheet "Totalan"
const GAYA_KODE: Record<string, string> = {
  "IN CASH": "bg-sky-100 text-sky-800",
  "OUT CASH": "bg-amber-900 text-amber-50",
  "IN DEBIT": "bg-green-100 text-green-800",
  "OUT DEBIT": "bg-pink-100 text-pink-800",
};

export function LabelAkun({ tipe, akun }: { tipe: TipeTransaksi; akun?: AkunTransaksi | null }) {
  const kode = kodeTransaksi(tipe, akun ?? null);
  return (
    <span
      title={akun ? undefined : "Akun belum diisi: edit transaksi untuk memilih Kas atau Bank"}
      className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wide ${GAYA_KODE[kode] ?? "bg-stone-100 text-stone-500 ring-1 ring-dashed ring-stone-300"}`}
    >
      {kode}
      {!akun && " · ?"}
    </span>
  );
}

interface TabelTransaksiProps {
  data: Transaksi[];
  loading?: boolean;
  total?: number;
  current?: number;
  pageSize?: number;
  onChange?: (page: number, pageSize?: number) => void;
  onDeleteSuccess?: () => void;
  onEdit?: (record: Transaksi) => void;
  // Bila diberikan, baris bisa dicentang (bulk delete). Transaksi otomatis tidak bisa dicentang.
  selectedIds?: string[];
  onSelectChange?: (ids: string[]) => void;
}

// Keterangan selalu sebelum Aksi: kolom terakhir di dashboard (tanpa Aksi), kedua dari akhir di Buku Transaksi
const URUTAN_KOLOM = ["tanggal", "kategori", "buktiUrl", "jumlah", "selisih", "keterangan", "aksi"];

export default function TabelTransaksi({
  data,
  loading = false,
  total,
  current,
  pageSize,
  onChange,
  onDeleteSuccess,
  onEdit,
  selectedIds,
  onSelectChange,
}: TabelTransaksiProps) {
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const formatKategoriName = (cat: string) =>
    cat.replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      // 🌟 2. PANGGIL FUNGSINYA LANGSUNG
      const res = await deleteTransaksi(id);

      if (res.success) {
        toast.success(res.message);
        if (onDeleteSuccess) onDeleteSuccess();
      } else {
        toast.error(res.message);
      }
    } catch (err) {
      toast.error("Gagal menghapus transaksi: " + (err as Error).message);
    } finally {
      setDeletingId(null);
    }
  };

  const columns = [
    {
      title: "Tanggal",
      dataIndex: "tanggal",
      key: "tanggal",
      render: (t: string) => (
        <div className="leading-none">
          <div className="text-lg font-black text-stone-900 tabular-nums">{dayjs(t).format("DD")}</div>
          <div className="text-[11px] text-stone-500 mt-1">{dayjs(t).format("MMM YYYY")}</div>
        </div>
      ),
      width: 100,
    },
    {
      title: "Kategori",
      dataIndex: "kategori",
      key: "kategori",
      render: (cat: string, record: Transaksi) => {
        const masuk = record.tipe === "PEMASUKAN";
        return (
          <div className="flex items-start gap-2.5">
            <span className={`mt-1.5 w-2 h-2 shrink-0 rounded-full ${masuk ? "bg-green-600" : "bg-pink-600"}`} />
            <div>
              <div className="font-semibold text-stone-900">{formatKategoriName(cat)}</div>
              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-stone-500">
                <LabelAkun tipe={record.tipe} akun={record.akun} />
                {record.sumberAuto && <span className="rounded bg-stone-100 px-1.5 py-0.5 font-semibold text-stone-600">Otomatis</span>}
              </div>
            </div>
          </div>
        );
      },
      width: 190,
    },
    {
      title: "Aktual (bank/kas)",
      dataIndex: "jumlah",
      key: "jumlah",
      align: "right" as const,
      render: (val: number, record: Transaksi) => {
        const masuk = record.tipe === "PEMASUKAN";
        return (
          <div>
            <div className={`font-bold tabular-nums ${masuk ? "text-green-700" : "text-pink-700"}`}>
              {masuk ? "+" : "−"}{formatIDR(val || 0)}
            </div>
            <div className="text-[11px] text-stone-500 tabular-nums">catatan {formatIDR(record.jumlahEkspektasi || 0)}</div>
          </div>
        );
      },
      width: 170,
    },
    {
      title: "Selisih",
      key: "selisih",
      align: "right" as const,
      render: (_: any, record: Transaksi) => {
        const selisih = Math.abs(record.jumlah - (record.jumlahEkspektasi || 0));
        return selisih === 0 ? (
          <span className="text-xs font-semibold text-stone-400">pas</span>
        ) : (
          <span className="rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-xs font-bold text-amber-700 tabular-nums">
            {formatIDR(selisih)}
          </span>
        );
      },
      width: 140,
    },
    {
      title: "Bukti",
      dataIndex: "buktiUrl",
      key: "buktiUrl",
      align: "center" as const,
      render: (url: string | null) =>
        url ? (
          <Image
            src={url}
            alt="Bukti Struk"
            preview={{ cover: <CameraOutlined className="text-sm" /> }}
            className="w-8 h-8 rounded object-cover cursor-pointer hover:opacity-85 transition-opacity"
            width={32}
            height={32}
          />
        ) : (
          <span className="text-stone-300">—</span>
        ),
      width: 68,
    },
    {
      title: "Keterangan",
      dataIndex: "keterangan",
      key: "keterangan",
      render: (text: string) =>
        text ? (
          <Tooltip title={text} placement="topLeft">
            <span className="text-stone-700 truncate block">{text}</span>
          </Tooltip>
        ) : (
          <span className="text-stone-300">—</span>
        ),
    },
    {
      title: "Aksi",
      key: "aksi",
      align: "center" as const,
      render: (_: any, record: Transaksi) => (
        <div className="flex justify-center items-center gap-1">
          {onEdit && (
            <Tooltip title={record.sumberAuto ? "Dibuat otomatis (tidak bisa diedit)" : "Edit Transaksi"}>
              <Button
                type="text"
                icon={<EditOutlined />}
                disabled={record.sumberAuto}
                onClick={() => onEdit(record)}
                className="rounded-full flex items-center justify-center"
              />
            </Tooltip>
          )}
          <Popconfirm
            title="Apakah Anda yakin ingin menghapus transaksi ini?"
            description={record.sumberAuto ? "Transaksi ini di-generate otomatis dari jurnal. Anda disarankan menghapusnya dari modul Jurnal." : undefined}
            onConfirm={() => handleDelete(record.id)}
            okText="Ya"
            cancelText="Tidak"
            disabled={record.sumberAuto}
          >
            <Tooltip title={record.sumberAuto ? "Dibuat otomatis (tidak bisa dihapus)" : "Hapus Transaksi"}>
              <Button
                type="text"
                danger
                icon={<DeleteOutlined />}
                loading={deletingId === record.id}
                disabled={record.sumberAuto}
                className="rounded-full flex items-center justify-center"
              />
            </Tooltip>
          </Popconfirm>
        </div>
      ),
      width: 100,
    },
  ]
    .filter((c) => onEdit || c.key !== "aksi") // tanpa onEdit (mis. dashboard) tabel hanya untuk dibaca
    .sort((a, b) => URUTAN_KOLOM.indexOf(a.key) - URUTAN_KOLOM.indexOf(b.key));

  return (
    <Table
        // saat ukuran halaman diperkecil, data lama (mis. 20 baris) masih terpasang sampai fetch baru selesai
        dataSource={pageSize ? data.slice(0, pageSize) : data}
        columns={columns}
        rowKey="id"
        loading={loading}
        tableLayout="fixed"
        // isi lebar kartu; gulir ke samping hanya bila kartu lebih sempit (Keterangan tetap dapat ~160px)
        scroll={{ x: (onEdit ? 940 : 840) + (onSelectChange ? 44 : 0) }}
        size="middle"
        className="[&_.ant-table-thead>tr>th]:!bg-transparent [&_.ant-table-thead>tr>th]:!text-[11px] [&_.ant-table-thead>tr>th]:!uppercase [&_.ant-table-thead>tr>th]:!tracking-wider [&_.ant-table-thead>tr>th]:!text-stone-500 [&_.ant-table-thead>tr>th]:!font-semibold [&_.ant-table-thead>tr>th]:!whitespace-nowrap [&_.ant-table-thead>tr>th::before]:!hidden"
        rowClassName={(r: Transaksi) => (r.sumberAuto ? "bg-stone-50/60" : "")}
        rowSelection={
          onSelectChange
            ? {
              selectedRowKeys: selectedIds,
              preserveSelectedRowKeys: true, // centangan di halaman lain tidak hilang saat pindah halaman
              onChange: (keys) => onSelectChange(keys as string[]),
              getCheckboxProps: (r: Transaksi) => ({
                disabled: r.sumberAuto,
                title: r.sumberAuto ? "Transaksi otomatis tidak bisa dihapus" : undefined,
              }),
              columnWidth: 44,
            }
            : undefined
        }
        locale={{ emptyText: <div className="py-10 text-stone-500">Belum ada transaksi untuk filter ini.</div> }}
        pagination={
          current && pageSize && total
            ? {
              current,
              pageSize,
              total,
              onChange,
              showSizeChanger: { showSearch: false }, // antd 6 default bisa diketik; cukup pilih dari dropdown
              pageSizeOptions: ["5", "10", "20", "50", "100"],
              showTotal: (tot: number, range: [number, number]) =>
                `${range[0]}–${range[1]} dari ${tot} transaksi`,
              className: "!px-2 !flex-wrap !gap-y-2",
              showLessItems: true,
            }
            : false
        }
      />
  );
}