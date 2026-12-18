"use client";

import React from "react";
import { Popconfirm } from "antd";
import { DeleteOutlined } from "@ant-design/icons";

interface Props {
  jumlah: number;
  semuaSesuaiFilter: boolean;
  bisaPilihSemua: boolean;
  memilihSemua: boolean;
  menghapus: boolean;
  onPilihSemua: () => void;
  onBatal: () => void;
  onHapus: () => void;
}

/** Bilah di atas tabel saat ada baris dicentang: pilih semua sesuai filter, batal, dan hapus massal. */
export default function BilahPilihan({ jumlah, semuaSesuaiFilter, bisaPilihSemua, memilihSemua, menghapus, onPilihSemua, onBatal, onHapus }: Props) {
  if (jumlah === 0) return null;
  return (
    <div className="mb-2 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-stone-900 px-4 py-2.5 text-white" aria-live="polite">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <span className="font-semibold">
          {semuaSesuaiFilter ? `Semua ${jumlah} transaksi sesuai filter dipilih` : `${jumlah} transaksi dipilih`}
        </span>
        {bisaPilihSemua && (
          <button
            type="button"
            onClick={onPilihSemua}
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
          onClick={onBatal}
          className="rounded-full px-3 py-1.5 text-xs font-semibold text-stone-300 transition-colors hover:bg-stone-700 hover:text-white"
        >
          Batal pilih
        </button>
        <Popconfirm
          title={`Hapus ${jumlah} transaksi?`}
          description="Transaksi yang dihapus tidak bisa dikembalikan."
          okText="Ya, hapus"
          cancelText="Batal"
          okButtonProps={{ danger: true, loading: menghapus }}
          onConfirm={onHapus}
        >
          <button
            type="button"
            disabled={menghapus}
            className="inline-flex items-center gap-1.5 rounded-full bg-pink-600 px-3.5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-pink-500 disabled:opacity-60"
          >
            <DeleteOutlined /> Hapus {jumlah} transaksi
          </button>
        </Popconfirm>
      </div>
    </div>
  );
}
