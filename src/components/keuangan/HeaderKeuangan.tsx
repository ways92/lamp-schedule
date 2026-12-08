"use client";

import React, { useState } from "react";
import { DatePicker, Button, Tooltip } from "antd";
import { ArrowLeftOutlined, CloudSyncOutlined, FilePdfOutlined, LeftOutlined, RightOutlined } from "@ant-design/icons";
import { useRouter, useSearchParams } from "next/navigation";
import dayjs from "dayjs";
import Link from "next/link";
import Image from "next/image";
import { toast } from "react-hot-toast";

interface HeaderKeuanganProps {
  bulan: string;
}

export default function HeaderKeuangan({ bulan }: HeaderKeuanganProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [importing, setImporting] = useState(false);
  const aktif = dayjs(bulan, "YYYY-MM");

  const handleMonthChange = (date: dayjs.Dayjs | null) => {
    if (date) {
      const nextBulan = date.format("YYYY-MM");
      const params = new URLSearchParams(searchParams ? searchParams.toString() : "");
      params.set("bulan", nextBulan);
      router.push(`/keuangan?${params.toString()}`, { scroll: false });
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
        toast.success(`Berhasil mengimpor ${data.imported} transaksi baru dari Jurnal!`);
        router.refresh();
      } else {
        toast("Tidak ada data baru di Jurnal yang perlu diimpor.", { icon: "ℹ️" });
      }
    } catch (err) {
      toast.error("Gagal melakukan auto-import: " + (err as Error).message);
    } finally {
      setImporting(false);
    }
  };

  return (
    <header className="anim-rise flex flex-col md:flex-row md:items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <Link href="/dashboard">
          <Tooltip title="Ke Dashboard">
            <Button shape="circle" icon={<ArrowLeftOutlined />} aria-label="Ke Dashboard" />
          </Tooltip>
        </Link>
        <Image src="/images/img-dragon.png" alt="" width={40} height={40} unoptimized className="object-contain" />
        <div>
          <h1 className="text-xl md:text-2xl font-black tracking-tight m-0 text-stone-900">Keuangan Kebun</h1>
          <p className="text-stone-500 text-xs m-0">Arus kas, biaya produksi, dan catatan otomatis kebun buah naga.</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex w-full sm:w-auto items-center justify-between rounded-full border dark-pill h-10 px-1">
          <Button type="text" shape="circle" size="small" icon={<LeftOutlined />} aria-label="Bulan sebelumnya"
            onClick={() => handleMonthChange(aktif.subtract(1, "month"))} />
          <DatePicker
            picker="month"
            value={aktif}
            onChange={handleMonthChange}
            format="MMMM YYYY"
            allowClear={false}
            inputReadOnly
            variant="borderless"
            suffixIcon={null}
            className="flex-1 sm:flex-none sm:w-36 [&_input]:!text-center [&_input]:!font-semibold [&_input]:!cursor-pointer [&_input]:caret-transparent"
          />
          <Button type="text" shape="circle" size="small" icon={<RightOutlined />} aria-label="Bulan berikutnya"
            onClick={() => handleMonthChange(aktif.add(1, "month"))} />
        </div>

        <div className="dark-buttons contents">
          <Button type="primary" shape="round" className="max-sm:flex-1 !h-10 !px-5" icon={<CloudSyncOutlined />} loading={importing} onClick={handleAutoImport}>
            {importing ? "Mengimpor..." : "Impor dari Jurnal"}
          </Button>

          <Link href={`/keuangan/laporan?bulan=${bulan}`} target="_blank" className="max-sm:flex-1 [&_.ant-btn]:max-sm:w-full">
            <Button shape="round" className="!h-10 !px-5" icon={<FilePdfOutlined />}>Laporan</Button>
          </Link>
        </div>
      </div>
    </header>
  );
}
