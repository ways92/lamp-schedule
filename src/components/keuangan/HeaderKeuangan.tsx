"use client";

import React from "react";
import { DatePicker, Button, Tooltip } from "antd";
import { ArrowLeftOutlined, CloudSyncOutlined, FilePdfOutlined, LeftOutlined, RightOutlined } from "@ant-design/icons";
import Link from "next/link";
import Image from "next/image";
import { useHeaderKeuangan } from "@/hooks/keuangan/useHeaderKeuangan";

interface HeaderKeuanganProps {
  bulan: string;
}

export default function HeaderKeuangan({ bulan }: HeaderKeuanganProps) {
  const { aktif, gantiBulan, importing, imporJurnal } = useHeaderKeuangan(bulan);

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
            onClick={() => gantiBulan(aktif.subtract(1, "month"))} />
          <DatePicker
            picker="month"
            value={aktif}
            onChange={gantiBulan}
            format="MMMM YYYY"
            allowClear={false}
            inputReadOnly
            variant="borderless"
            suffixIcon={null}
            className="flex-1 sm:flex-none sm:w-36 [&_input]:!text-center [&_input]:!font-semibold [&_input]:!cursor-pointer [&_input]:caret-transparent"
          />
          <Button type="text" shape="circle" size="small" icon={<RightOutlined />} aria-label="Bulan berikutnya"
            onClick={() => gantiBulan(aktif.add(1, "month"))} />
        </div>

        <div className="dark-buttons contents">
          <Button type="primary" shape="round" className="max-sm:flex-1 !h-10 !px-5" icon={<CloudSyncOutlined />} loading={importing} onClick={imporJurnal}>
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
