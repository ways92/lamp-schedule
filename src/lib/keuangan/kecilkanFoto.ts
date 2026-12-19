// Kecilkan foto di browser sebelum diunggah: hemat kuota, muat di batas request server, dan ringan di database.
// Digambar ulang di canvas, jadi metadata asli (termasuk lokasi GPS) tidak ikut terkirim.
const UKURAN_MAKS = 150 * 1024; // byte; foto sebesar apa pun diperkecil sampai muat, tidak ditolak
const SISI_MAKS = 1600; // px; tulisan di nota masih terbaca
const KUALITAS = [0.75, 0.6, 0.45]; // dicoba berurutan; kalau masih terlalu besar, sisinya dikurangi 20%

export async function kecilkanFoto(file: File): Promise<File> {
  const gambar = await createImageBitmap(file, { imageOrientation: "from-image" }); // foto HP tetap tegak
  try {
    for (let sisi = Math.min(SISI_MAKS, Math.max(gambar.width, gambar.height)); ; sisi *= 0.8) {
      const canvas = gambarUlang(gambar, sisi);
      for (const kualitas of KUALITAS) {
        const blob = await keJpeg(canvas, kualitas);
        if (blob.size <= UKURAN_MAKS) return new File([blob], "foto.jpg", { type: "image/jpeg" });
      }
    }
  } finally {
    gambar.close();
  }
}

function gambarUlang(gambar: ImageBitmap, sisiTerpanjang: number) {
  const skala = sisiTerpanjang / Math.max(gambar.width, gambar.height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(gambar.width * skala));
  canvas.height = Math.max(1, Math.round(gambar.height * skala));
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff"; // JPEG tidak punya transparansi; tanpa ini PNG transparan jadi hitam
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(gambar, 0, 0, canvas.width, canvas.height);
  return canvas;
}

const keJpeg = (canvas: HTMLCanvasElement, kualitas: number) =>
  new Promise<Blob>((selesai, gagal) =>
    canvas.toBlob((blob) => (blob ? selesai(blob) : gagal(new Error("Foto tidak bisa diproses"))), "image/jpeg", kualitas),
  );
