import type { MetadataRoute } from "next";

// Manifest PWA: permite «instalar» la app en el teléfono (Android/Chrome:
// Añadir a pantalla de inicio) sin pasar por una tienda de apps.

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Finanzas",
    short_name: "Finanzas",
    description: "Tu app de finanzas y hábitos: movimientos, presupuestos, ahorro, préstamos y rutinas.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#04070c",
    theme_color: "#04070c",
    lang: "es",
    categories: ["finance", "productivity"],
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
    ],
  };
}
