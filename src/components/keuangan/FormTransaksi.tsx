"use client";

import React, { useEffect, useState } from "react";
import { Modal, Radio, DatePicker, Select, InputNumber, Input, Upload, Button, ConfigProvider } from "antd";
import { toast, Toaster } from "react-hot-toast";
import { UploadOutlined, LoadingOutlined } from "@ant-design/icons";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CreateTransaksiSchema, CreateTransaksiInput } from "@/lib/validations/keuangan";
import { TipeTransaksi, KategoriTransaksi } from "@prisma/client";
import dayjs from "dayjs";

const { TextArea } = Input;

interface FormTransaksiProps {
  visible: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export default function FormTransaksi({ visible, onClose, onSuccess }: FormTransaksiProps) {
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<CreateTransaksiInput>({
    resolver: zodResolver(CreateTransaksiSchema),
    defaultValues: {
      tanggal: new Date(),
      tipe: TipeTransaksi.PENGELUARAN,
      kategori: KategoriTransaksi.PUPUK,
      jumlah: undefined,
      keterangan: "",
      buktiUrl: "",
    },
  });

  const selectedTipe = watch("tipe");

  // Sesuaikan kategori default jika tipe berubah
  useEffect(() => {
    if (selectedTipe === TipeTransaksi.PEMASUKAN) {
      setValue("kategori", KategoriTransaksi.PENJUALAN_BUAH);
    } else {
      setValue("kategori", KategoriTransaksi.PUPUK);
    }
  }, [selectedTipe, setValue]);

  const handleUpload = async (file: File) => {
    const isJpgOrPng = file.type === "image/jpeg" || file.type === "image/png";
    if (!isJpgOrPng) {
      toast.error("Anda hanya dapat mengunggah file JPG/PNG!");
      return Upload.LIST_IGNORE; // Menggunakan token Antd untuk membatalkan antrean file secara resmi
    }

    setUploading(true);
    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) throw new Error("Gagal mengunggah gambar");

      const data = await res.json();
      setValue("buktiUrl", data.url);
      setPreviewUrl(data.url);
      toast.success("Foto struk berhasil diunggah");
    } catch (err) {
      toast.error("Gagal mengunggah foto struk");
    } finally {
      setUploading(false);
    }
    return false; // Mencegah upload default bawaan browser/AntD
  };

  const onSubmit = async (data: CreateTransaksiInput) => {
    setLoading(true);
    try {
      const res = await fetch("/api/keuangan/transaksi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || "Gagal menyimpan transaksi");
      }

      toast.success("Transaksi berhasil disimpan");
      reset();
      setPreviewUrl(null);
      onSuccess();
      onClose();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const getKategoriOptions = () => {
    if (selectedTipe === TipeTransaksi.PEMASUKAN) {
      return [
        { label: "Penjualan Buah", value: KategoriTransaksi.PENJUALAN_BUAH },
        { label: "Penjualan Bibit", value: KategoriTransaksi.PENJUALAN_BIBIT },
        { label: "Subsidi", value: KategoriTransaksi.SUBSIDI },
        { label: "Hibah", value: KategoriTransaksi.HIBAH },
        { label: "Lainnya", value: KategoriTransaksi.LAINNYA_MASUK },
      ];
    } else {
      return [
        { label: "Pupuk", value: KategoriTransaksi.PUPUK },
        { label: "Pestisida", value: KategoriTransaksi.PESTISIDA },
        { label: "Upah Pekerja", value: KategoriTransaksi.UPAH },
        { label: "Irigasi & Air", value: KategoriTransaksi.IRIGASI },
        { label: "Alat Kebun", value: KategoriTransaksi.ALAT },
        { label: "Transportasi", value: KategoriTransaksi.TRANSPORTASI },
        { label: "Penyusutan Aset", value: KategoriTransaksi.PENYUSUTAN },
        { label: "Lain-lain", value: KategoriTransaksi.LAINNYA_KELUAR },
      ];
    }
  };

  const isPemasukan = selectedTipe === TipeTransaksi.PEMASUKAN;

  return (
    <Modal
      title={<span className="text-gray-800 font-bold text-lg">Tambah Transaksi Keuangan</span>}
      open={visible}
      onCancel={() => {
        reset();
        setPreviewUrl(null);
        onClose();
      }}
      footer={null}
      destroyOnHidden
      centered
      zIndex={100}
    >
      <Toaster
        // position="top-center"
        containerStyle={{
          position: "absolute", // Membuat lokasi relatif terhadap kotak modal
          zIndex: 999999        // Memastikan dia di atas form modal
        }}
      />
      <ConfigProvider
        theme={{
          token: {
            colorPrimary: isPemasukan ? "#10b981" : "#f43f5e",
          },
        }}
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-2">
          {/* Tipe Transaksi */}
          <div>
            <label className="block text-xs font-bold text-gray-500 mb-1.5 uppercase">Tipe Transaksi</label>
            <Controller
              name="tipe"
              control={control}
              render={({ field }) => (
                <Radio.Group {...field} buttonStyle="solid" className="w-full flex">
                  <Radio.Button value={TipeTransaksi.PENGELUARAN} className="flex-1 text-center font-bold">
                    Pengeluaran
                  </Radio.Button>
                  <Radio.Button value={TipeTransaksi.PEMASUKAN} className="flex-1 text-center font-bold">
                    Pemasukan
                  </Radio.Button>
                </Radio.Group>
              )}
            />
          </div>

          {/* Tanggal */}
          <div>
            <label className="block text-xs font-bold text-gray-500 mb-1.5 uppercase">Tanggal</label>
            <Controller
              name="tanggal"
              control={control}
              render={({ field }) => (
                <DatePicker
                  className="w-full"
                  value={field.value ? dayjs(field.value) : null}
                  onChange={(date) => field.onChange(date ? date.toDate() : new Date())}
                  format="DD MMMM YYYY"
                />
              )}
            />
            {errors.tanggal && <span className="text-xs text-rose-500">{errors.tanggal.message}</span>}
          </div>

          {/* Kategori */}
          <div>
            <label className="block text-xs font-bold text-gray-500 mb-1.5 uppercase">Kategori</label>
            <Controller
              name="kategori"
              control={control}
              render={({ field }) => <Select {...field} className="w-full" options={getKategoriOptions()} />}
            />
            {errors.kategori && <span className="text-xs text-rose-500">{errors.kategori.message}</span>}
          </div>

          {/* Jumlah */}
          <div>
            <label className="block text-xs font-bold text-gray-500 mb-1.5 uppercase">Jumlah (Rupiah)</label>
            <Controller
              name="jumlah"
              control={control}
              render={({ field }) => (
                <InputNumber
                  {...field}
                  className="w-full font-bold text-base"
                  formatter={(value) => value ? `Rp ${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ".") : ""}
                  parser={(value) => {
                    if (!value) return 0;
                    const parsed = value.replace(/Rp\s?|(\.*)/g, "");
                    return parsed ? parseFloat(parsed) : 0;
                  }}
                  placeholder="Masukkan jumlah nominal"
                />
              )}
            />
            {errors.jumlah && <span className="text-xs text-rose-500">{errors.jumlah.message}</span>}
          </div>

          {/* Keterangan */}
          <div>
            <label className="block text-xs font-bold text-gray-500 mb-1.5 uppercase">Keterangan (Opsional)</label>
            <Controller
              name="keterangan"
              control={control}
              render={({ field }) => (
                <TextArea
                  {...field}
                  rows={3}
                  placeholder="Rincian catatan transaksi..."
                  maxLength={200}
                  showCount
                  value={field.value || ""}
                />
              )}
            />
            {errors.keterangan && <span className="text-xs text-rose-500">{errors.keterangan.message}</span>}
          </div>

          {/* Upload Bukti Struk */}
          <div>
            <label className="block text-xs font-bold text-gray-500 mb-1.5 uppercase">Foto Struk / Bukti (Opsional)</label>
            <div className="flex gap-4 items-center">
              <Upload
                beforeUpload={handleUpload}
                showUploadList={false}
                accept="image/png, image/jpeg"
              >
                <Button icon={uploading ? <LoadingOutlined /> : <UploadOutlined />} disabled={uploading}>
                  {uploading ? "Mengunggah..." : "Pilih Gambar"}
                </Button>
              </Upload>
              {previewUrl && (
                <img
                  src={previewUrl}
                  alt="Preview Bukti"
                  className="w-12 h-12 rounded object-cover border border-gray-200"
                />
              )}
            </div>
          </div>

          {/* Submit */}
          <Button
            type="primary"
            htmlType="submit"
            className="w-full font-bold h-10 mt-2"
            loading={loading}
            disabled={uploading}
          >
            {loading ? "Menyimpan..." : "Simpan Transaksi"}
          </Button>
        </form>
      </ConfigProvider>
    </Modal>
  );
}