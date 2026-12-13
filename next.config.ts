// next.config.ts
import path from 'path';
import type { NextConfig } from 'next';

// Header keamanan dasar untuk semua halaman & API.
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" }, // cegah halaman disematkan di iframe situs lain (clickjacking)
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }, // paksa HTTPS (diabaikan browser di http://localhost)
];

const nextConfig: NextConfig = {
  poweredByHeader: false, // jangan umumkan bahwa server memakai Next.js
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },

  eslint: {
    // Peringatan: Ini akan mengabaikan error ESLint selama build, gunakan dengan hati-hati!
    ignoreDuringBuilds: true,
  },
  webpack: (config) => {
    // Menambahkan alias '@' agar menunjuk ke folder 'src'
    config.resolve.alias['@'] = path.resolve(__dirname, 'src');
    return config;
  },
};

export default nextConfig;
