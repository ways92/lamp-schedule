// Halaman yang boleh dibuka tanpa login. Dipakai middleware (server) dan AutoLogout (browser).
// Alamat harus sama persis: "/sawo" tidak ikut membuka "/sawo/lain".
const HALAMAN_PUBLIK = ["/sawo", "/api/sawo"];

export const halamanPublik = (pathname: string | null) => HALAMAN_PUBLIK.includes(pathname ?? "");
