"use client";

import React, { useState } from "react";
import { Table, Tag, Tooltip, Button, Popconfirm, Image, message } from "antd";
import { CameraOutlined, DeleteOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { formatIDR } from "./MetrikKeuangan";

interface Transaksi {
  id: string;
  tanggal: Date | string;
  tipe: "PEMASUKAN" | "PENGELUARAN";
  kategori: string;
  jumlah: number;
  keterangan: string | null;
  buktiUrl: string | null;
  sumberAuto: boolean;
}

interface TabelTransaksiProps {
  data: Transaksi[];
  loading?: boolean;
  total?: number;
  current?: number;
  pageSize?: number;
  onChange?: (page: number, pageSize?: number) => void;
  onDeleteSuccess?: () => void;
}

export default function TabelTransaksi({
  data,
  loading = false,
  total,
  current,
  pageSize,
  onChange,
  onDeleteSuccess,
}: TabelTransaksiProps) {
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const formatKategoriName = (cat: string) => {
    return cat.replace("_", " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
  };

  const getKategoriColor = (kategori: string) => {
    switch (kategori) {
      case "PENJUALAN_BUAH":
        return "emerald";
      case "PENJUALAN_BIBIT":
        return "teal";
      case "SUBSIDI":
        return "cyan";
      case "HIBAH":
        return "purple";
      case "PUPUK":
        return "amber";
      case "PESTISIDA":
        return "orange";
      case "UPAH":
        return "blue";
      case "IRIGASI":
        return "sky";
      case "ALAT":
        return "violet";
      case "TRANSPORTASI":
        return "indigo";
      case "PENYUSUTAN":
        return "pink";
      default:
        return "gray";
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      // Import dynamic server action
      const { deleteTransaksi } = await import("@/lib/actions/keuangan");
      const res = await deleteTransaksi(id);
      if (res.success) {
        message.success(res.message);
        if (onDeleteSuccess) onDeleteSuccess();
      } else {
        message.error(res.message);
      }
    } catch (err) {
      message.error("Gagal menghapus transaksi: " + (err as Error).message);
    } finally {
      setDeletingId(null);
    }
  };

  const columns = [
    {
      title: "Tanggal",
      dataIndex: "tanggal",
      key: "tanggal",
      render: (t: any) => dayjs(t).format("DD MMM YYYY"),
      width: 130,
    },
    {
      title: "Keterangan",
      dataIndex: "keterangan",
      key: "keterangan",
      render: (text: string, record: Transaksi) => (
        <div>
          <span className="font-semibold text-gray-800">{text || "-"}</span>
          {record.sumberAuto && (
            <Tag color="cyan" className="ml-2 text-[10px] scale-95 origin-left">
              Otomatis
            </Tag>
          )}
        </div>
      ),
    },
    {
      title: "Kategori",
      dataIndex: "kategori",
      key: "kategori",
      render: (cat: string) => {
        const color = getKategoriColor(cat);
        return <Tag color={color}>{formatKategoriName(cat)}</Tag>;
      },
      width: 160,
    },
    {
      title: "Tipe",
      dataIndex: "tipe",
      key: "tipe",
      render: (tipe: string) => (
        <span
          className={`px-2.5 py-1 rounded-full text-xs font-bold ${
            tipe === "PEMASUKAN" ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"
          }`}
        >
          {tipe === "PEMASUKAN" ? "Pemasukan" : "Pengeluaran"}
        </span>
      ),
      width: 120,
    },
    {
      title: "Jumlah",
      dataIndex: "jumlah",
      key: "jumlah",
      align: "right" as const,
      render: (val: number, record: Transaksi) => (
        <span className={`font-bold ${record.tipe === "PEMASUKAN" ? "text-emerald-600" : "text-rose-600"}`}>
          {record.tipe === "PEMASUKAN" ? "+" : "-"} {formatIDR(val)}
        </span>
      ),
      width: 150,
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
            preview={{ mask: <CameraOutlined className="text-sm" /> }}
            className="w-8 h-8 rounded object-cover cursor-pointer hover:opacity-85 transition-opacity"
            width={32}
            height={32}
          />
        ) : (
          <span className="text-gray-300">-</span>
        ),
      width: 80,
    },
    {
      title: "Aksi",
      key: "aksi",
      align: "center" as const,
      render: (_: any, record: Transaksi) => (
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
              className="hover:bg-rose-50 rounded-lg flex items-center justify-center mx-auto"
            />
          </Tooltip>
        </Popconfirm>
      ),
      width: 80,
    },
  ];

  return (
    <Table
      dataSource={data}
      columns={columns}
      rowKey="id"
      loading={loading}
      className="bg-white/60 backdrop-blur-md rounded-2xl shadow-md overflow-hidden"
      pagination={
        current && pageSize && total
          ? {
              current,
              pageSize,
              total,
              onChange,
              showSizeChanger: false,
              className: "pr-4 pb-4",
            }
          : false
      }
    />
  );
}
