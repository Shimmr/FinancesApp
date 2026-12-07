import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { RegistrarSW } from "@/components/app/registrar-sw";

const baloo = localFont({
  variable: "--font-baloo",
  display: "swap",
  src: [
    { path: "../fonts/baloo-2-500.woff2", weight: "500", style: "normal" },
    { path: "../fonts/baloo-2-600.woff2", weight: "600", style: "normal" },
    { path: "../fonts/baloo-2-700.woff2", weight: "700", style: "normal" },
  ],
});

const nunito = localFont({
  variable: "--font-nunito",
  display: "swap",
  src: [
    { path: "../fonts/nunito-400.woff2", weight: "400", style: "normal" },
    { path: "../fonts/nunito-500.woff2", weight: "500", style: "normal" },
    { path: "../fonts/nunito-600.woff2", weight: "600", style: "normal" },
    { path: "../fonts/nunito-700.woff2", weight: "700", style: "normal" },
    { path: "../fonts/nunito-800.woff2", weight: "800", style: "normal" },
  ],
});

const quicksand = localFont({
  variable: "--font-quicksand",
  display: "swap",
  src: [
    { path: "../fonts/quicksand-500.woff2", weight: "500", style: "normal" },
    { path: "../fonts/quicksand-600.woff2", weight: "600", style: "normal" },
    { path: "../fonts/quicksand-700.woff2", weight: "700", style: "normal" },
  ],
});

const fredoka = localFont({
  variable: "--font-fredoka",
  display: "swap",
  src: [
    { path: "../fonts/fredoka-400.woff2", weight: "400", style: "normal" },
    { path: "../fonts/fredoka-500.woff2", weight: "500", style: "normal" },
    { path: "../fonts/fredoka-600.woff2", weight: "600", style: "normal" },
    { path: "../fonts/fredoka-700.woff2", weight: "700", style: "normal" },
  ],
});

const comfortaa = localFont({
  variable: "--font-comfortaa",
  display: "swap",
  src: [
    { path: "../fonts/comfortaa-400.woff2", weight: "400", style: "normal" },
    { path: "../fonts/comfortaa-500.woff2", weight: "500", style: "normal" },
    { path: "../fonts/comfortaa-600.woff2", weight: "600", style: "normal" },
    { path: "../fonts/comfortaa-700.woff2", weight: "700", style: "normal" },
  ],
});

const lexend = localFont({
  variable: "--font-lexend",
  display: "swap",
  src: [
    { path: "../fonts/lexend-400.woff2", weight: "400", style: "normal" },
    { path: "../fonts/lexend-500.woff2", weight: "500", style: "normal" },
    { path: "../fonts/lexend-600.woff2", weight: "600", style: "normal" },
    { path: "../fonts/lexend-700.woff2", weight: "700", style: "normal" },
    { path: "../fonts/lexend-800.woff2", weight: "800", style: "normal" },
  ],
});

const poppins = localFont({
  variable: "--font-poppins",
  display: "swap",
  src: [
    { path: "../fonts/poppins-400.woff2", weight: "400", style: "normal" },
    { path: "../fonts/poppins-500.woff2", weight: "500", style: "normal" },
    { path: "../fonts/poppins-600.woff2", weight: "600", style: "normal" },
    { path: "../fonts/poppins-700.woff2", weight: "700", style: "normal" },
    { path: "../fonts/poppins-800.woff2", weight: "800", style: "normal" },
  ],
});

export const metadata: Metadata = {
  title: "Finanzas",
  description: "Tu app de finanzas y hábitos.",
  keywords: ["finanzas", "hábitos", "presupuestos", "ahorro"],
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: "/apple-touch-icon.png",
  },
  appleWebApp: { capable: true, title: "Finanzas", statusBarStyle: "black-translucent" },
  openGraph: {
    title: "Finanzas",
    description: "Finanzas + hábitos, todo en un solo lugar.",
    type: "website",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#04070c",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      suppressHydrationWarning
      className={`${baloo.variable} ${nunito.variable} ${quicksand.variable} ${fredoka.variable} ${comfortaa.variable} ${lexend.variable} ${poppins.variable}`}
    >
      <body className="antialiased">
        {children}
        <Toaster />
        <RegistrarSW />
      </body>
    </html>
  );
}
