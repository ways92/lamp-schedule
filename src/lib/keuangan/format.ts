// Format tampilan angka & nama yang dipakai di banyak halaman keuangan (aman untuk server & browser).

const rupiah = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });

export const formatIDR = (num: number) => rupiah.format(num);

/** Nama enum kategori yang mudah dibaca, mis. PENJUALAN_BUAH -> "Penjualan Buah". */
export const namaKategori = (kategori: string) =>
  kategori.replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());

/** Pemisah ribuan untuk kolom angka (InputNumber): 1500000 -> "1.500.000". */
export const formatRibuan = (value: number | string | undefined) =>
  value ? `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ".") : "";

/** Kebalikan formatRibuan: "Rp 1.500.000" -> 1500000. */
export const parseRibuan = (value: string | undefined) => {
  const parsed = (value || "").replace(/Rp\s?|(\.*)/g, "");
  return parsed ? parseFloat(parsed) : 0;
};
