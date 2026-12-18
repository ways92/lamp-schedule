"use client";

import React from "react";
import { Button, DatePicker, Select, Segmented } from "antd";
import { CloseOutlined, ReloadOutlined } from "@ant-design/icons";
import { TipeTransaksi } from "@prisma/client";
import { OPSI_AKUN } from "@/lib/keuangan/validasi";
import type { FilterAktif, RentangTanggal } from "@/hooks/keuangan/useBukuTransaksi";

const { RangePicker } = DatePicker;

interface Props {
  tipe?: string;
  kategori?: string;
  akun?: string;
  rentang: RentangTanggal;
  opsiKategori: { label: string; value: string }[];
  onTipe: (v: string | undefined) => void;
  onKategori: (v: string | undefined) => void;
  onAkun: (v: string | undefined) => void;
  onRentang: (v: RentangTanggal) => void;
  onReset: () => void;
  adaFilter: boolean;
}

/** Baris filter: tipe, kategori, akun, rentang tanggal, dan Reset. */
export default function FilterTransaksi({ tipe, kategori, akun, rentang, opsiKategori, onTipe, onKategori, onAkun, onRentang, onReset, adaFilter }: Props) {
  return (
    <section className="anim-rise flex flex-col md:flex-row md:items-center gap-3" style={{ ["--d" as string]: "140ms" }}>
      <Segmented
        value={tipe ?? ""}
        onChange={(val) => onTipe((val as string) || undefined)}
        options={[
          { label: "Semua", value: "" },
          { label: <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-green-600" />Masuk</span>, value: TipeTransaksi.PEMASUKAN },
          { label: <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-pink-600" />Keluar</span>, value: TipeTransaksi.PENGELUARAN },
        ]}
        className="self-start !bg-stone-200/70 !p-1"
      />
      <Select className="w-full md:w-52" placeholder="Semua kategori" value={kategori} onChange={onKategori} allowClear options={opsiKategori} />
      <Select className="w-full md:w-44" placeholder="Semua akun" value={akun} onChange={onAkun} allowClear options={OPSI_AKUN} />
      <RangePicker
        value={rentang}
        onChange={(dates) => onRentang(dates as RentangTanggal)}
        className="w-full md:w-72"
        classNames={{ popup: "range-picker-popup" }}
      />
      {adaFilter && (
        <Button type="text" icon={<ReloadOutlined />} onClick={onReset} className="md:ml-auto self-start md:self-auto bg-black hover:bg-black/10 text-stone-100 hover:text-stone-900 rounded-full">
          Reset
        </Button>
      )}
    </section>
  );
}

/** Chip filter aktif di bawah baris filter, masing-masing bisa dihapus. */
export function ChipFilterAktif({ filter, tipe, total, onReset }: { filter: FilterAktif[]; tipe?: string; total: number; onReset: () => void }) {
  if (filter.length === 0) return null;
  return (
    <div className="anim-rise flex flex-wrap items-center gap-2 -mt-2" aria-live="polite">
      <span className="text-xs font-semibold text-stone-500">Filter aktif · {total} hasil</span>
      {filter.map((f) => (
        <span key={f.key} className="inline-flex items-center gap-1.5 rounded-full bg-stone-900 pl-3 pr-1 py-1 text-xs font-semibold text-white">
          {f.key === "tipe" && <span className={`h-2 w-2 rounded-full ${tipe === TipeTransaksi.PEMASUKAN ? "bg-green-500" : "bg-pink-500"}`} />}
          <span className="text-stone-400 font-normal">{f.kind}:</span>
          {f.label}
          <button
            type="button"
            onClick={f.hapus}
            aria-label={`Hapus filter ${f.kind} ${f.label}`}
            className="ml-0.5 flex h-5 w-5 items-center justify-center rounded-full text-stone-400 transition-colors hover:bg-pink-600 hover:text-white"
          >
            <CloseOutlined className="text-[10px]" />
          </button>
        </span>
      ))}
      {filter.length > 1 && (
        <button type="button" onClick={onReset} className="rounded-full px-2.5 py-1 text-xs font-semibold text-pink-700 transition-colors hover:bg-pink-700 hover:text-white">
          Hapus semua
        </button>
      )}
    </div>
  );
}
