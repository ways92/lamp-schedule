"use client";

import React from "react";
import { Modal, DatePicker, InputNumber, Input, Upload, Button, ConfigProvider } from "antd";
import { DeleteOutlined, UploadOutlined, LoadingOutlined } from "@ant-design/icons";
import { Controller } from "react-hook-form";
import { TipeTransaksi, AkunTransaksi } from "@prisma/client";
import dayjs from "dayjs";
import { useFormTransaksi } from "@/hooks/keuangan/useFormTransaksi";
import { formatRibuan, parseRibuan } from "@/lib/keuangan/format";
import type { Transaksi } from "@/lib/keuangan/api";
import "@/config/dateConfig"; // dayjs berbahasa Indonesia: tanggal yang diketik ("10 Januari 2001") bisa dibaca

const { TextArea } = Input;

interface FormTransaksiProps {
  visible: boolean;
  onClose: () => void;
  onSuccess: () => void;
  initialData?: Transaksi | null;
}

const Label = ({ children }: { children: React.ReactNode }) => (
  <span className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-500 mb-2">{children}</span>
);

const Galat = ({ pesan }: { pesan?: string }) =>
  pesan ? <span role="alert" className="block mt-1.5 text-xs text-pink-700">{pesan}</span> : null;

export default function FormTransaksi({ visible, onClose, onSuccess, initialData }: FormTransaksiProps) {
  const {
    form: { control, formState: { errors } },
    simpan, tutup, loading, unggah, hapusFoto, uploading, previewUrl,
    gantiTipe, isPemasukan, opsiKategori, selisih, isEdit,
  } = useFormTransaksi({ visible, initialData, onSuccess, onClose });
  const aksen = isPemasukan ? "#15803d" : "#be185d";

  return (
    <ConfigProvider
      theme={{
        components: {
          // lebih gelap dari warna tipe saat hover, menimpa hover abu dari temaKeuangan
          Button: { colorPrimaryHover: isPemasukan ? "#14532d" : "#831843", colorPrimaryActive: isPemasukan ? "#052e16" : "#500724" },
        },
        token: {
          colorPrimary: aksen,
          colorBorder: "#e7e5e4",
          borderRadius: 12,
        },
      }}
    >
      <Modal
        title={null}
        open={visible}
        onCancel={tutup}
        footer={null}
        destroyOnHidden
        centered
        zIndex={100}
        rootClassName="finance-ui"
        width={520}
        styles={{ container: { padding: 0, overflow: "hidden" } }}
      >
        <div>
          <form
            onSubmit={simpan}
            // Enter di kolom tanggal hanya mengonfirmasi tanggal (DatePicker sudah memprosesnya), jangan ikut menyimpan form
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.target as HTMLElement).closest(".ant-picker")) e.preventDefault();
            }}
            className="p-4 sm:p-6 space-y-5 text-stone-900"
          >
            <div>
              <h2 className="m-0 text-xl font-black tracking-tight text-stone-900">
                {isEdit ? "Edit transaksi" : "Catat transaksi"}
              </h2>
              <p className="m-0 mt-0.5 text-xs text-stone-500">
                {isEdit ? "Perbarui data transaksi ini." : "Tambahkan uang masuk atau keluar kebun."}
              </p>
            </div>

            {/* Tipe */}
            <Controller
              name="tipe"
              control={control}
              render={({ field }) => (
                <div role="radiogroup" aria-label="Tipe transaksi" className="grid grid-cols-2 gap-1 rounded-2xl bg-stone-100 p-1">
                  {[
                    { v: TipeTransaksi.PENGELUARAN, label: "Uang keluar", warna: "#be185d" },
                    { v: TipeTransaksi.PEMASUKAN, label: "Uang masuk", warna: "#15803d" },
                  ].map((o) => {
                    const aktif = field.value === o.v;
                    return (
                      <button
                        key={o.v}
                        type="button"
                        role="radio"
                        aria-checked={aktif}
                        onClick={() => {
                          field.onChange(o.v);
                          gantiTipe(o.v);
                        }}
                        className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold transition-all duration-200 ${
                          aktif ? "bg-white text-stone-900 shadow-sm" : "text-stone-500 hover:bg-stone-200 hover:text-stone-900"
                        }`}
                      >
                        <span className="h-2 w-2 rounded-full" style={{ background: o.warna }} />
                        {o.label}
                      </button>
                    );
                  })}
                </div>
              )}
            />

            {/* Akun: dari mana uangnya (seperti IN/OUT CASH/DEBIT di spreadsheet) */}
            <div>
              <Label>Akun</Label>
              <Controller
                name="akun"
                control={control}
                render={({ field }) => (
                  <div role="radiogroup" aria-label="Akun" className="grid grid-cols-2 gap-2">
                    {[
                      { v: AkunTransaksi.CASH, label: "Kas", sub: "tunai / cash" },
                      { v: AkunTransaksi.DEBIT, label: "Bank", sub: "debit / transfer" },
                    ].map((o) => {
                      const aktif = field.value === o.v;
                      return (
                        <button
                          key={o.v}
                          type="button"
                          role="radio"
                          aria-checked={aktif}
                          onClick={() => field.onChange(o.v)}
                          className={`rounded-xl px-3 py-2 text-left ring-1 transition-all duration-200 ${
                            aktif ? "bg-stone-900 text-white ring-stone-900" : "bg-white text-stone-800 ring-stone-200 hover:ring-stone-900 hover:bg-stone-50"
                          }`}
                        >
                          <span className="block text-sm font-bold">{o.label}</span>
                          <span className={`block text-[11px] ${aktif ? "text-stone-300" : "text-stone-500"}`}>{o.sub}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              />
              <Galat pesan={errors.akun?.message} />
            </div>

            {/* Nominal aktual sebagai angka utama */}
            <div className={`rounded-2xl px-4 pt-4 pb-3 text-center transition-colors duration-300 ${isPemasukan ? "bg-green-50" : "bg-pink-50"}`}>
              <Label>Jumlah aktual · bank/kas</Label>
              <div className="flex items-baseline justify-center gap-2">
                <span className="text-xl font-bold transition-colors duration-300" style={{ color: aksen }}>Rp</span>
                <Controller
                  name="jumlah"
                  control={control}
                  render={({ field }) => (
                    <InputNumber
                      {...field}
                      aria-label="Jumlah aktual"
                      variant="borderless"
                      controls={false}
                      min={0}
                      formatter={formatRibuan}
                      parser={parseRibuan}
                      placeholder="0"
                      className="!w-full max-w-[300px] [&_input]:!text-center [&_input]:!text-4xl [&_input]:!font-black [&_input]:!tracking-tight [&_input]:!tabular-nums [&_input]:!text-stone-900"
                    />
                  )}
                />
              </div>
              <Galat pesan={errors.jumlah?.message} />
            </div>

            {/* Catatan + tanggal */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label>Jumlah di catatan</Label>
                <Controller
                  name="jumlahEkspektasi"
                  control={control}
                  render={({ field }) => (
                    <InputNumber
                      {...field}
                      aria-label="Jumlah di catatan"
                      size="large"
                      controls={false}
                      min={0}
                      prefix={<span className="text-stone-500">Rp</span>}
                      formatter={formatRibuan}
                      parser={parseRibuan}
                      placeholder="0"
                      className="!w-full [&_input]:!font-semibold [&_input]:!tabular-nums"
                    />
                  )}
                />
                <Galat pesan={errors.jumlahEkspektasi?.message} />
              </div>
              <div>
                <Label>Tanggal</Label>
                <Controller
                  name="tanggal"
                  control={control}
                  render={({ field }) => (
                    <DatePicker
                      aria-label="Tanggal"
                      size="large"
                      className="w-full"
                      value={field.value ? dayjs(field.value) : null}
                      onChange={(date) => field.onChange(date ? date.toDate() : new Date())}
                      format="DD MMMM YYYY"
                    />
                  )}
                />
                <Galat pesan={errors.tanggal?.message} />
              </div>
            </div>

            {/* Selisih langsung */}
            <div className="flex items-center justify-between rounded-xl bg-stone-50 border border-stone-200 px-4 py-2.5 text-sm">
              <span className="text-stone-500">Selisih aktual vs catatan</span>
              <span className={`font-bold tabular-nums ${selisih === 0 ? "text-stone-400" : "text-amber-700"}`}>
                {selisih === 0 ? "pas" : `${selisih > 0 ? "+" : "−"}Rp ${formatRibuan(Math.abs(selisih))}`}
              </span>
            </div>

            {/* Kategori sebagai chip */}
            <div>
              <Label>Kategori</Label>
              <Controller
                name="kategori"
                control={control}
                render={({ field }) => (
                  <div role="radiogroup" aria-label="Kategori" className="flex flex-wrap gap-2">
                    {opsiKategori.map((o) => {
                      const aktif = field.value === o.value;
                      return (
                        <button
                          key={o.value}
                          type="button"
                          role="radio"
                          aria-checked={aktif}
                          onClick={() => field.onChange(o.value)}
                          className={`rounded-full px-3 py-1.5 text-xs font-semibold ring-1 transition-all duration-200 ${
                            aktif ? "text-white ring-transparent" : "bg-white text-stone-700 ring-stone-200 hover:bg-stone-900 hover:text-white hover:ring-stone-900"
                          }`}
                          style={aktif ? { background: aksen } : undefined}
                        >
                          {o.label}
                        </button>
                      );
                    })}
                  </div>
                )}
              />
              <Galat pesan={errors.kategori?.message} />
            </div>

            {/* Keterangan */}
            <div>
              <Label>Keterangan · opsional</Label>
              <Controller
                name="keterangan"
                control={control}
                render={({ field }) => (
                  <TextArea
                    {...field}
                    aria-label="Keterangan"
                    rows={2}
                    placeholder="Misal: pupuk NPK 2 karung untuk blok A"
                    maxLength={200}
                    showCount
                    value={field.value || ""}
                  />
                )}
              />
              <Galat pesan={errors.keterangan?.message} />
            </div>

            {/* Bukti struk */}
            <div>
              <Label>Foto struk · opsional</Label>
              <div className="relative">
                <Upload beforeUpload={async (file) => ((await unggah(file)) ? false : Upload.LIST_IGNORE)} showUploadList={false} accept="image/png, image/jpeg" className="block [&_.ant-upload]:!block">
                  <div className="flex items-center gap-4 rounded-2xl border border-dashed border-stone-300 bg-stone-50 p-3 cursor-pointer transition-colors hover:border-stone-900 hover:bg-white hover:shadow-md">
                    {previewUrl ? (
                      <img src={previewUrl} alt="Pratinjau bukti" className="h-14 w-14 rounded-xl object-cover ring-1 ring-stone-200" />
                    ) : (
                      <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-white border border-stone-200 text-lg text-stone-500">
                        {uploading ? <LoadingOutlined /> : <UploadOutlined />}
                      </div>
                    )}
                    <div className="text-sm">
                      <div className="font-semibold text-stone-800">
                        {uploading ? "Mengunggah..." : previewUrl ? "Ganti foto" : "Pilih foto struk"}
                      </div>
                      <div className="text-xs text-stone-500">JPG atau PNG</div>
                    </div>
                  </div>
                </Upload>
                {/* di luar <Upload> supaya klik hapus tidak ikut membuka pemilih file */}
                {previewUrl && !uploading && (
                  <Button danger type="text" icon={<DeleteOutlined />} onClick={hapusFoto} className="!absolute inset-y-0 right-3 my-auto">
                    Hapus foto
                  </Button>
                )}
              </div>
            </div>

            {/* Aksi */}
            <div className="flex gap-3 pt-1">
              <Button size="large" onClick={tutup} className="!rounded-full">
                Batal
              </Button>
              <Button
                type="primary"
                htmlType="submit"
                size="large"
                loading={loading}
                disabled={uploading}
                className="flex-1 !rounded-full !font-bold"
              >
                {loading ? "Menyimpan..." : isEdit ? "Simpan perubahan" : "Simpan transaksi"}
              </Button>
            </div>
          </form>
        </div>
      </Modal>
    </ConfigProvider>
  );
}
