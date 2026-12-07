import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  /* config options here */
  typescript: {
    ignoreBuildErrors: false,
  },
  reactStrictMode: false,
  // El navegador habla solo con Next; /n/* se reenvía al servidor Nummus (se fija al compilar).
  // El service worker debe revisarse siempre: si el navegador lo guarda, las versiones nuevas no llegan.
  async headers() {
    return [{ source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }] }];
  },
  async rewrites() {
    const destino = process.env.NUMMUS_URL ?? "http://127.0.0.1:8000";
    return [{ source: "/n/:path*", destination: `${destino}/api/:path*` }];
  },
};

export default nextConfig;
