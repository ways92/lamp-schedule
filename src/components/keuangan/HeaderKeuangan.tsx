"use client";

import React, { useState } from "react";
import { DatePicker, Button, Tooltip, message } from "antd";
import { ArrowLeftOutlined, CloudSyncOutlined, FilePdfOutlined } from "@ant-design/icons";
import { useRouter, useSearchParams } from "next/navigation";
import dayjs from "dayjs";
import Link from "next/link";

interface HeaderKeuanganProps {
  bulan: string;
}

export default function HeaderKeuangan({ bulan }: HeaderKeuanganProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [importing, setImporting] = useState(false);

  const handleMonthChange = (date: dayjs.Dayjs | null) => {
    if (date) {
      const nextBulan = date.format("YYYY-MM");
      const params = new URLSearchParams(searchParams ? searchParams.toString() : "");
      params.set("bulan", nextBulan);
      router.push(`/keuangan?${params.toString()}`);
    }
  };

  const handleAutoImport = async () => {
    setImporting(true);
    try {
      const res = await fetch("/api/keuangan/auto-import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bulan }),
      });

      if (!res.ok) throw new Error("Gagal mengimpor data");

      const data = await res.json();
      if (data.imported > 0) {
        message.success(`Berhasil mengimpor ${data.imported} transaksi baru dari Jurnal!`);
        router.refresh();
      } else {
        message.info("Tidak ada data baru di Jurnal yang perlu diimpor.");
      }
    } catch (err) {
      message.error("Gagal melakukan auto-import: " + (err as Error).message);
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
      {/* Kiri: Back button & Title */}
      <div className="flex items-center gap-3">
        <Link href="/dashboard">
          <Tooltip title="Ke Dashboard" color="yellow">
            <Button icon={<ArrowLeftOutlined />} />
          </Tooltip>
        </Link>
        <div>
          <h1 className="text-xl font-bold m-0 text-gray-800">Keuangan & Analitik Kebun</h1>
          <p className="text-gray-500 text-xs m-0">Kelola arus kas, HPP, dan wawasan otomatis kebun buah naga Anda.</p>
        </div>
      </div>

      {/* Kanan: Controls */}
      <div className="flex flex-wrap items-center gap-2">
        <DatePicker
          picker="month"
          value={dayjs(bulan, "YYYY-MM")}
          onChange={handleMonthChange}
          format="MMMM YYYY"
          allowClear={false}
          className="w-48"
        />

        <Button
          type="primary"
          icon={<CloudSyncOutlined />}
          loading={importing}
          onClick={handleAutoImport}
          className="bg-indigo-600 hover:bg-indigo-700"
        >
          {importing ? "Mengimpor..." : "Auto-Import"}
        </Button>

        <Link href={`/keuangan/laporan?bulan=${bulan}`} target="_blank">
          <Button type="default" icon={<FilePdfOutlined />} className="border-gray-300">
            Laporan PDF
          </Button>
        </Link>
      </div>
    </div>
  );
}
