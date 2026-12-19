import type { ThemeConfig } from "antd";

// Tema antd untuk halaman keuangan. Hover tombol dibuat kontras supaya jelas bisa diklik.
export const temaKeuangan: ThemeConfig = {
  token: { colorPrimary: "#1c1917", borderRadius: 10, colorLink: "#be185d", colorLinkHover: "#831843" },
  components: {
    Button: {
      colorPrimaryHover: "#57534e",
      colorPrimaryActive: "#0c0a09",
      defaultHoverBg: "#1c1917",
      defaultHoverColor: "#ffffff",
      // antd 6.1: warna teks hover tombol default diambil dari token ini, bukan defaultHoverColor
      defaultHoverBorderColor: "#ffffff",
      textHoverBg: "#e7e5e4",
      textTextHoverColor: "#1c1917",
    },
    // bawaan antd diturunkan dari colorPrimary (hitam), sehingga teks baris tercentang tidak terbaca
    Table: { rowSelectedBg: "#f5f5f4", rowSelectedHoverBg: "#e7e5e4" },
    Segmented: {
      itemHoverBg: "rgba(28, 25, 23, 0.12)",
      itemHoverColor: "#1c1917",
    },
  },
};
