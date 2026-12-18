"use client";

import React, { useState, Suspense } from "react";
import { ConfigProvider, Button, Tooltip } from "antd";
import { ArrowLeftOutlined, DownloadOutlined, PlusOutlined } from "@ant-design/icons";
import idID from "antd/es/locale/id_ID";
import Link from "next/link";
import TabelTransaksi from "@/components/keuangan/TabelTransaksi";
import FormTransaksi from "@/components/keuangan/FormTransaksi";
import ImporXlsx from "@/components/keuangan/ImporXlsx";
import RingkasanSaldo from "@/components/keuangan/RingkasanSaldo";
import FilterTransaksi, { ChipFilterAktif } from "@/components/keuangan/FilterTransaksi";
import BilahPilihan from "@/components/keuangan/BilahPilihan";
import SkeletonLoading from "@/components/ui/SkeletonLoading";
import { temaKeuangan } from "@/components/keuangan/temaKeuangan";
import { useBukuTransaksi } from "@/hooks/keuangan/useBukuTransaksi";
import type { Transaksi } from "@/lib/keuangan/api";

function TransactionsPageContent() {
  const buku = useBukuTransaksi();
  const adaFilter = buku.filterAktif.length > 0;

  // Modal catat/edit: null = catat baru
  const [formVisible, setFormVisible] = useState(false);
  const [editingRecord, setEditingRecord] = useState<Transaksi | null>(null);
  const bukaForm = (record: Transaksi | null) => {
    setEditingRecord(record);
    setFormVisible(true);
  };
  const tutupForm = () => {
    setFormVisible(false);
    setTimeout(() => setEditingRecord(null), 300); // tunggu animasi tutup selesai
  };

  return (
    <div className="finance-ui min-h-screen bg-[#f4f1ec] text-stone-900">
      <ConfigProvider locale={idID} theme={temaKeuangan}>
        <main className="px-3 py-4 sm:p-6 md:p-8 max-w-6xl mx-auto space-y-5 sm:space-y-6">
          <header className="anim-rise flex flex-col md:flex-row md:items-center justify-between gap-4">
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
            <div className="dark-buttons grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 [&_.ant-btn]:max-sm:w-full [&_.ant-btn]:max-sm:!px-3">
              <ImporXlsx onSuccess={buku.muatUlang} />
              {/* Unduh sesuai filter aktif; format sama dengan impor */}
              <a href={buku.urlEkspor} download className="contents">
                <Button shape="round" size="large" icon={<DownloadOutlined />} disabled={buku.total === 0}>
                  Ekspor Excel
                </Button>
              </a>
              <Button type="primary" shape="round" size="large" className="max-sm:col-span-2" icon={<PlusOutlined />} onClick={() => bukaForm(null)}>
                Catat transaksi
              </Button>
            </div>
          </header>

          <RingkasanSaldo ringkasan={buku.ringkasan} total={buku.total} adaFilter={adaFilter} />

          <FilterTransaksi
            tipe={buku.tipe}
            kategori={buku.kategori}
            akun={buku.akun}
            rentang={buku.rentang}
            opsiKategori={buku.opsiKategoriFilter}
            onTipe={buku.gantiTipe}
            onKategori={buku.gantiKategori}
            onAkun={buku.gantiAkun}
            onRentang={buku.gantiRentang}
            onReset={buku.reset}
            adaFilter={adaFilter}
          />
          <ChipFilterAktif filter={buku.filterAktif} tipe={buku.tipe} total={buku.total} onReset={buku.reset} />

          <section className="anim-rise rounded-3xl bg-white border border-stone-200 p-2 md:p-4" style={{ ["--d" as string]: "200ms" }}>
            <BilahPilihan
              jumlah={buku.selectedIds.length}
              semuaSesuaiFilter={buku.semuaSesuaiFilterDipilih}
              bisaPilihSemua={buku.bisaPilihSemuaSesuaiFilter}
              memilihSemua={buku.selectingAll}
              menghapus={buku.deleting}
              onPilihSemua={buku.pilihSemuaSesuaiFilter}
              onBatal={buku.batalPilih}
              onHapus={buku.hapusTerpilih}
            />
            <TabelTransaksi
              selectedIds={buku.selectedIds}
              onSelectChange={buku.setSelectedIds}
              data={buku.data}
              loading={buku.loading}
              total={buku.total}
              current={buku.page}
              pageSize={buku.pageSize}
              onChange={buku.gantiHalaman}
              onDeleteSuccess={buku.muatUlang}
              onEdit={bukaForm}
            />
          </section>
        </main>

        <FormTransaksi visible={formVisible} onClose={tutupForm} onSuccess={buku.muatUlang} initialData={editingRecord} />
      </ConfigProvider>
    </div>
  );
}

export default function TransactionsPage() {
  return (
    <Suspense fallback={<SkeletonLoading />}>
      <TransactionsPageContent />
    </Suspense>
  );
}
