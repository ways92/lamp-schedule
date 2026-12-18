// Susun baris ringkasan saldo Buku Transaksi dari total API (format seperti spreadsheet "Totalan").
import type { ArusKas, RingkasanSaldo } from "@/lib/keuangan/api";

export interface BarisSaldo {
  income: number;
  expense: number;
  balance: number;
}

const denganSaldo = <T extends { income: number; expense: number }>(r: T): T & BarisSaldo => ({ ...r, balance: r.income - r.expense });
const dariArus = (a: ArusKas) => ({ income: a.masuk, expense: a.keluar });

export function susunRingkasanSaldo({ masuk, keluar, perAkun }: RingkasanSaldo) {
  const summaryRows = [
    { label: "Total catatan", note: "expected", income: masuk.ekspektasi, expense: keluar.ekspektasi },
    { label: "Total aktual", note: "bank/kas", income: masuk.aktual, expense: keluar.aktual },
  ].map(denganSaldo);

  // Selisih = catatan − aktual (positif: uang yang dicatat belum masuk/keluar di bank/kas)
  const difference: BarisSaldo = {
    income: masuk.ekspektasi - masuk.aktual,
    expense: keluar.ekspektasi - keluar.aktual,
    balance: summaryRows[0].balance - summaryRows[1].balance,
  };

  // Saldo per akun seperti tabel "Tunai / Debit / Gabungan" di spreadsheet (nilai aktual).
  // "Belum ada akun" hanya muncul bila ada transaksi lama tanpa akun.
  const accountRows = [
    { key: "CASH", label: "Tunai (Cash)", ...dariArus(perAkun.CASH) },
    { key: "DEBIT", label: "Debit (Bank)", ...dariArus(perAkun.DEBIT) },
    ...(perAkun.KOSONG.masuk || perAkun.KOSONG.keluar ? [{ key: "KOSONG", label: "Belum ada akun", ...dariArus(perAkun.KOSONG) }] : []),
    { key: "GABUNGAN", label: "Gabungan", income: masuk.aktual, expense: keluar.aktual },
  ].map(denganSaldo);

  return { summaryRows, difference, accountRows };
}
