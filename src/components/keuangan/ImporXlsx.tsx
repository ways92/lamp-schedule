"use client";

import React, { useState } from "react";
import { Modal, Upload, Button, Table, Select, Tooltip } from "antd";
import { FileExcelOutlined, InboxOutlined } from "@ant-design/icons";
import { toast } from "react-hot-toast";
import dayjs from "dayjs";
import "dayjs/locale/id";
import { KategoriTransaksi, TipeTransaksi } from "@prisma/client";
import { OPSI_KATEGORI } from "@/lib/validations/keuangan";
import { formatIDR } from "./MetrikKeuangan";

interface BarisPratinjau {
  baris: number;
  tanggal: string | null;
  tipe: TipeTransaksi | null;
  akun: "CASH" | "DEBIT" | null;
  kategori: KategoriTransaksi;
  jumlahEkspektasi: number;
  jumlah: number;
  keterangan: string;
  masalah: string | null;
  sudahAda: boolean;
  gandaDengan: number | null; // nomor baris pertama dengan data yang sama di file ini
}

// Baris bermasalah, sudah ada di database, atau ganda di file tidak boleh dipilih
const bisaDipilih = (b: BarisPratinjau) => !b.masalah && !b.sudahAda && b.gandaDengan === null;

export default function ImporXlsx({ onSuccess }: { onSuccess: () => void }) {
  const [buka, setBuka] = useState(false);
  const [membaca, setMembaca] = useState(false);
  const [menyimpan, setMenyimpan] = useState(false);
  const [namaFile, setNamaFile] = useState("");
  const [baris, setBaris] = useState<BarisPratinjau[] | null>(null);
  const [dipilih, setDipilih] = useState<number[]>([]);

  const tutup = () => {
    setBuka(false);
    setBaris(null);
    setDipilih([]);
  };

  const bacaFile = async (file: File) => {
    setMembaca(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/keuangan/impor/pratinjau", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal membaca file");
      const hasil: BarisPratinjau[] = data.baris;
      if (hasil.length === 0) throw new Error("Tidak ada baris transaksi di bawah header.");
      setNamaFile(file.name);
      setBaris(hasil);
      setDipilih(hasil.filter(bisaDipilih).map((b) => b.baris));
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setMembaca(false);
    }
    return false; // jangan biarkan antd mengunggah sendiri
  };

  const ubahKategori = (no: number, kategori: KategoriTransaksi) =>
    setBaris((prev) => prev && prev.map((b) => (b.baris === no ? { ...b, kategori } : b)));

  const simpan = async () => {
    if (!baris) return;
    setMenyimpan(true);
    try {
      const terpilih = baris
        .filter((b) => dipilih.includes(b.baris))
        .map(({ tanggal, tipe, kategori, akun, jumlahEkspektasi, jumlah, keterangan }) => ({ tanggal, tipe, kategori, akun, jumlahEkspektasi, jumlah, keterangan }));
      const res = await fetch("/api/keuangan/impor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ baris: terpilih }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan");
      toast.success(`${data.disimpan} transaksi diimpor${data.dilewati ? `, ${data.dilewati} dilewati karena sudah ada` : ""}`);
      onSuccess();
      tutup();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setMenyimpan(false);
    }
  };

  const jumlahMasalah = baris?.filter((b) => b.masalah).length ?? 0;
  const jumlahSudahAda = baris?.filter((b) => !b.masalah && b.sudahAda).length ?? 0;
  const jumlahGanda = baris?.filter((b) => !b.masalah && !b.sudahAda && b.gandaDengan !== null).length ?? 0;

  const kolom = [
    {
      title: "Baris",
      dataIndex: "baris",
      width: 64,
      render: (n: number) => <span className="tabular-nums text-stone-400">{n}</span>,
    },
    {
      title: "Tanggal",
      dataIndex: "tanggal",
      width: 110,
      render: (t: string | null) => (t ? dayjs(t).locale("id").format("DD MMM YYYY") : <span className="text-stone-300">—</span>),
    },
    {
      title: "Keterangan",
      dataIndex: "keterangan",
      ellipsis: true,
      render: (k: string, b: BarisPratinjau) => (
        <div className="min-w-0">
          <div className="truncate text-stone-800">{k || "—"}</div>
          {b.masalah ? (
            <div className="text-[11px] font-semibold text-pink-700">{b.masalah}</div>
          ) : b.sudahAda ? (
            <div className="text-[11px] font-semibold text-amber-700">Sudah ada di Buku Transaksi</div>
          ) : b.gandaDengan !== null ? (
            <div className="text-[11px] font-semibold text-amber-700">Ganda dengan baris {b.gandaDengan}</div>
          ) : null}
        </div>
      ),
    },
    {
      title: "Kategori",
      dataIndex: "kategori",
      width: 190,
      render: (k: KategoriTransaksi, b: BarisPratinjau) =>
        b.tipe ? (
          <div className="flex items-center gap-2">
            <span className={`h-2 w-2 shrink-0 rounded-full ${b.tipe === "PEMASUKAN" ? "bg-green-600" : "bg-pink-600"}`} />
            <Select
              size="small"
              value={k}
              onChange={(v) => ubahKategori(b.baris, v)}
              options={OPSI_KATEGORI[b.tipe]}
              disabled={!bisaDipilih(b)}
              className="w-full"
              aria-label={`Kategori baris ${b.baris}`}
            />
          </div>
        ) : (
          <span className="text-stone-300">—</span>
        ),
    },
    {
      title: "Akun",
      dataIndex: "akun",
      width: 70,
      render: (a: string | null) => <span className="text-xs text-stone-500">{a === "CASH" ? "Kas" : a === "DEBIT" ? "Bank" : "—"}</span>,
    },
    {
      title: "Catatan",
      dataIndex: "jumlahEkspektasi",
      width: 130,
      align: "right" as const,
      render: (n: number) => <span className="tabular-nums text-stone-500">{formatIDR(n)}</span>,
    },
    {
      title: "Aktual",
      dataIndex: "jumlah",
      width: 140,
      align: "right" as const,
      render: (n: number, b: BarisPratinjau) => (
        <span className={`font-bold tabular-nums ${b.tipe === "PEMASUKAN" ? "text-green-700" : "text-pink-700"}`}>
          {b.tipe === "PEMASUKAN" ? "+" : b.tipe ? "−" : ""}
          {formatIDR(n)}
        </span>
      ),
    },
  ];

  return (
    <>
      <Button shape="round" size="large" icon={<FileExcelOutlined />} onClick={() => setBuka(true)}>
        Impor Excel
      </Button>

      <Modal
        open={buka}
        onCancel={tutup}
        footer={null}
        destroyOnHidden
        centered
        width={baris ? 1040 : 560}
        rootClassName="keuangan-ui"
        title={null}
      >
        <div className="space-y-5">
          <div>
            <h2 className="m-0 text-xl font-black tracking-tight text-stone-900">Impor dari Excel</h2>
            <p className="m-0 mt-0.5 text-xs text-stone-500">
              {baris
                ? `${namaFile} · periksa kategori, lalu pilih baris yang mau disimpan.`
                : "Format kolom: Tanggal, Deskripsi, Kategori (IN/OUT CASH/DEBIT), Balance Expected, Balance Actual, Note."}
            </p>
          </div>

          {!baris ? (
            <Upload.Dragger
              accept=".xlsx"
              multiple={false}
              showUploadList={false}
              beforeUpload={bacaFile}
              disabled={membaca}
              className="[&_.ant-upload-drag]:!rounded-2xl [&_.ant-upload-drag]:!border-stone-300 [&_.ant-upload-drag]:!bg-stone-50 [&_.ant-upload-drag:hover]:!border-stone-900 [&_.ant-upload-drag:hover]:!bg-white"
            >
              <p className="text-3xl text-stone-400 m-0">{membaca ? "…" : <InboxOutlined />}</p>
              <p className="m-0 mt-2 font-semibold text-stone-800">{membaca ? "Membaca file…" : "Klik atau tarik file .xlsx ke sini"}</p>
              <p className="m-0 mt-1 text-xs text-stone-500">Maksimal 5 MB. Sheet pertama yang dibaca; baris ringkasan di atas header dilewati.</p>
            </Upload.Dragger>
          ) : (
            <>
              <div className="flex flex-wrap gap-2 text-xs font-semibold">
                <span className="rounded-full bg-stone-900 px-3 py-1 text-white">{dipilih.length} dipilih untuk disimpan</span>
                {jumlahSudahAda > 0 && (
                  <span className="rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-amber-800">{jumlahSudahAda} sudah ada</span>
                )}
                {jumlahGanda > 0 && (
                  <span className="rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-amber-800">{jumlahGanda} ganda di file</span>
                )}
                {jumlahMasalah > 0 && (
                  <span className="rounded-full bg-pink-50 border border-pink-200 px-3 py-1 text-pink-800">{jumlahMasalah} tidak bisa diimpor</span>
                )}
              </div>

              <Table
                dataSource={baris}
                columns={kolom}
                rowKey="baris"
                size="small"
                tableLayout="fixed"
                pagination={false}
                scroll={{ x: 900, y: "min(420px, 50vh)" }}
                rowClassName={(b: BarisPratinjau) => (b.masalah ? "opacity-50" : !bisaDipilih(b) ? "bg-amber-50/40 opacity-70" : "")}
                rowSelection={{
                  selectedRowKeys: dipilih,
                  onChange: (keys) => setDipilih(keys as number[]),
                  getCheckboxProps: (b: BarisPratinjau) => ({ disabled: !bisaDipilih(b) }),
                }}
              />


              <div className="flex justify-between gap-3">
                <Button shape="round" onClick={() => { setBaris(null); setDipilih([]); }}>
                  Ganti file
                </Button>
                <Tooltip title={dipilih.length === 0 ? "Pilih minimal satu baris" : undefined}>
                  <Button type="primary" shape="round" loading={menyimpan} disabled={dipilih.length === 0} onClick={simpan}>
                    Simpan {dipilih.length} transaksi
                  </Button>
                </Tooltip>
              </div>
            </>
          )}
        </div>
      </Modal>
    </>
  );
}
