"use client";
// State & aksi halaman Buku Transaksi: filter (dari/ke URL), halaman, data, centang, dan hapus massal.
import { useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "react-hot-toast";
import dayjs, { type Dayjs } from "dayjs";
import { TipeTransaksi } from "@prisma/client";
import { opsiKategori, OPSI_AKUN } from "@/lib/keuangan/validasi";
import { namaKategori } from "@/lib/keuangan/format";
import {
  ambilTransaksi, ambilIdSesuaiFilter, hapusBanyakTransaksi, urlEkspor,
  type Transaksi, type RingkasanSaldo,
} from "@/lib/keuangan/api";

const ARUS_KOSONG = { masuk: 0, keluar: 0 };
const RINGKASAN_KOSONG: RingkasanSaldo = {
  masuk: { ekspektasi: 0, aktual: 0 },
  keluar: { ekspektasi: 0, aktual: 0 },
  perAkun: { CASH: ARUS_KOSONG, DEBIT: ARUS_KOSONG, KOSONG: ARUS_KOSONG },
};

export type RentangTanggal = [Dayjs, Dayjs] | null;
export interface FilterAktif {
  key: "tipe" | "kategori" | "akun" | "tanggal";
  kind: string;
  label: string;
  hapus: () => void;
}

export function useBukuTransaksi() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [data, setData] = useState<Transaksi[]>([]);
  const [total, setTotal] = useState(0);
  const [ringkasan, setRingkasan] = useState<RingkasanSaldo>(RINGKASAN_KOSONG);
  const [loading, setLoading] = useState(false);

  // Filter awal dibaca langsung dari URL (bukan lewat effect) agar fetch pertama sudah memakai filter tsb
  const [tipe, setTipe] = useState<string | undefined>(searchParams?.get("tipe") || undefined);
  const [kategori, setKategori] = useState<string | undefined>(searchParams?.get("kategori") || undefined);
  const [akun, setAkun] = useState<string | undefined>(searchParams?.get("akun") || undefined);
  const [rentang, setRentang] = useState<RentangTanggal>(() => {
    const start = searchParams?.get("startDate");
    const end = searchParams?.get("endDate");
    return start && end ? [dayjs(start), dayjs(end)] : null;
  });
  const [page, setPage] = useState(parseInt(searchParams?.get("page") || "1"));
  const [pageSize, setPageSize] = useState(10);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectableCount, setSelectableCount] = useState<number | null>(null); // hasil "pilih semua sesuai filter"
  const [deleting, setDeleting] = useState(false);
  const [selectingAll, setSelectingAll] = useState(false);

  const paramsFilter = useCallback(() => {
    const params = new URLSearchParams();
    if (tipe) params.set("tipe", tipe);
    if (kategori) params.set("kategori", kategori);
    if (akun) params.set("akun", akun);
    if (rentang) {
      params.set("startDate", rentang[0].format("YYYY-MM-DD"));
      params.set("endDate", rentang[1].format("YYYY-MM-DD"));
    }
    return params;
  }, [tipe, kategori, akun, rentang]);

  const muatUlang = useCallback(async () => {
    setLoading(true);
    try {
      const params = paramsFilter();
      params.set("page", page.toString());
      params.set("limit", pageSize.toString());
      const hasil = await ambilTransaksi(params);
      setData(hasil.data);
      setTotal(hasil.total);
      setRingkasan(hasil.ringkasan);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [paramsFilter, page, pageSize]);

  useEffect(() => {
    muatUlang();
  }, [muatUlang]);

  const batalPilih = () => {
    setSelectedIds([]);
    setSelectableCount(null);
  };

  // Centangan bertahan saat pindah halaman, tapi dikosongkan saat filter berubah
  // supaya transaksi di luar filter tidak ikut terhapus tanpa terlihat.
  useEffect(batalPilih, [tipe, kategori, akun, rentang]);

  // Setiap ganti filter kembali ke halaman 1
  const gantiTipe = (v: string | undefined) => { setTipe(v); setKategori(undefined); setPage(1); };
  const gantiKategori = (v: string | undefined) => { setKategori(v); setPage(1); };
  const gantiAkun = (v: string | undefined) => { setAkun(v); setPage(1); };
  const gantiRentang = (v: RentangTanggal) => { setRentang(v); setPage(1); };

  const gantiHalaman = (p: number, ps?: number) => {
    setPage(p);
    if (ps && ps !== pageSize) {
      setPageSize(ps);
      setPage(1);
    }
  };

  const reset = () => {
    setTipe(undefined);
    setKategori(undefined);
    setAkun(undefined);
    setRentang(null);
    setPage(1);
    setPageSize(20);
    router.push("/keuangan/transaksi");
  };

  const opsiKategoriFilter = opsiKategori(tipe as TipeTransaksi | undefined);

  const filterAktif = [
    tipe && { key: "tipe", kind: "Tipe", label: tipe === TipeTransaksi.PEMASUKAN ? "Uang masuk" : "Uang keluar", hapus: () => gantiTipe(undefined) },
    kategori && {
      key: "kategori",
      kind: "Kategori",
      label: opsiKategoriFilter.find((o) => o.value === kategori)?.label ?? namaKategori(kategori),
      hapus: () => gantiKategori(undefined),
    },
    akun && { key: "akun", kind: "Akun", label: OPSI_AKUN.find((o) => o.value === akun)?.label ?? akun, hapus: () => gantiAkun(undefined) },
    rentang && {
      key: "tanggal",
      kind: "Tanggal",
      label: `${rentang[0].format("D MMM YYYY")} – ${rentang[1].format("D MMM YYYY")}`,
      hapus: () => gantiRentang(null),
    },
  ].filter(Boolean) as FilterAktif[];

  const hapusTerpilih = async () => {
    setDeleting(true);
    try {
      const { dihapus, dilewati } = await hapusBanyakTransaksi(selectedIds);
      toast.success(`${dihapus} transaksi dihapus${dilewati ? `, ${dilewati} dilewati` : ""}`);
      batalPilih();
      // halaman aktif bisa hilang setelah penghapusan lintas halaman -> pindah ke halaman terakhir yang ada
      const halamanTerakhir = Math.max(1, Math.ceil((total - dihapus) / pageSize));
      if (page > halamanTerakhir) setPage(halamanTerakhir);
      else muatUlang();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setDeleting(false);
    }
  };

  const pilihSemuaSesuaiFilter = async () => {
    setSelectingAll(true);
    try {
      const ids = await ambilIdSesuaiFilter(paramsFilter());
      setSelectedIds(ids);
      setSelectableCount(ids.length);
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setSelectingAll(false);
    }
  };

  const idHalamanIni = data.filter((t) => !t.sumberAuto).map((t) => t.id);
  const semuaDiHalamanDipilih = idHalamanIni.length > 0 && idHalamanIni.every((id) => selectedIds.includes(id));
  const semuaSesuaiFilterDipilih = selectableCount !== null && selectedIds.length >= selectableCount;

  return {
    // data
    data, total, ringkasan, loading, page, pageSize, gantiHalaman, muatUlang,
    // filter
    tipe, kategori, akun, rentang, gantiTipe, gantiKategori, gantiAkun, gantiRentang, reset,
    opsiKategoriFilter, filterAktif, urlEkspor: urlEkspor(paramsFilter()),
    // centang & hapus massal
    selectedIds, setSelectedIds, batalPilih, hapusTerpilih, deleting, pilihSemuaSesuaiFilter, selectingAll,
    // tombol "pilih semua sesuai filter" hanya muncul bila satu halaman penuh dicentang dan masih ada data di halaman lain
    bisaPilihSemuaSesuaiFilter: semuaDiHalamanDipilih && !semuaSesuaiFilterDipilih && total > idHalamanIni.length,
    semuaSesuaiFilterDipilih,
  };
}
