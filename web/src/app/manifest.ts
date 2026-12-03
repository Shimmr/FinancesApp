import type { MetadataRoute } from "next";

// Manifest PWA: permite «instalar» la app en el teléfono (Android/Chrome:
// Añadir a pantalla de inicio) sin pasar por una tienda de apps.

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Finanzas",
    short_name: "Finanzas",
    description: "Tu app de finanzas y hábitos: movimientos, presupuestos, ahorro y rutinas.",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#04070c",
    theme_color: "#04070c",
    lang: "es",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
