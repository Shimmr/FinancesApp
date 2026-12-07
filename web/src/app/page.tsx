// Finanzas · interfaz en cliente; los datos viven en el servidor Nummus (tras iniciar sesión).
// Tema en vivo (CSS vars), navegación de 7 pestañas y quick-add.

"use client";

import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useTokens, useMontado } from "@/components/app/ui-compartido";
import { cssVars } from "@/lib/temas";
import type { TabApp } from "@/lib/tipos";
import { Shell } from "@/components/app/shell";
import { AgregarMovimiento } from "@/components/app/agregar-movimiento";
import { SeccionResumen } from "@/components/app/seccion-resumen";
import { SeccionMovimientos } from "@/components/app/seccion-movimientos";
import { SeccionImportar } from "@/components/app/seccion-importar";
import { SeccionPresupuestos } from "@/components/app/seccion-presupuestos";
import { SeccionAhorro } from "@/components/app/seccion-ahorro";
import { SeccionPrestamos } from "@/components/app/seccion-prestamos";
import { SeccionHabitos } from "@/components/app/seccion-habitos";
import { SeccionAjustes } from "@/components/app/seccion-ajustes";
import { useUI } from "@/store/ui";
import { PuertaSesion } from "@/components/app/puerta-sesion";

function Home() {
  const montado = useMontado();
  const tab = useUI((s) => s.tab);
  const setTab = useUI((s) => s.setTab);
  const tokens = useTokens();

  // Aplicar las variables del tema en vivo a :root (llega a sheets y toasts
  // portaleados) y evitar destellos del body.
  useEffect(() => {
    if (!montado) return;
    const raiz = document.documentElement;
    for (const [k, v] of Object.entries(cssVars(tokens))) {
      raiz.style.setProperty(k, v);
    }
    raiz.dataset.fClaro = tokens.claro ? "true" : "false";
    document.body.style.background = tokens.bg;
    document.body.style.color = tokens.tinta;
    document.body.style.fontFamily = "var(--f-fuente-cuerpo)";
  }, [tokens, montado]);

  if (!montado) {
    // Esqueleto temático mientras hidrata el estado local (evita mismatch SSR).
    return (
      <div
        className="flex min-h-dvh flex-col items-center justify-center gap-4"
        style={{ background: "#04070c", color: "#8fa6b5" }}
      >
        <svg width="44" height="44" viewBox="0 0 24 24" aria-hidden>
          <rect x="4.5" y="13" width="3.4" height="6" rx="1" fill="#22d3ee" opacity="0.55" />
          <rect x="10.3" y="9" width="3.4" height="10" rx="1" fill="#22d3ee" opacity="0.8" />
          <rect x="16.1" y="5" width="3.4" height="14" rx="1" fill="#22d3ee" />
        </svg>
        <p className="animate-pulse text-sm font-semibold">Cargando…</p>
      </div>
    );
  }

  return (
    <>
      <Shell tab={tab} onTab={setTab}>
        <AnimatePresence mode="wait">
          <motion.div
            key={tab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
          >
            {tab === "resumen" && <SeccionResumen onIrA={setTab} />}
            {tab === "movimientos" && <SeccionMovimientos />}
            {tab === "importar" && <SeccionImportar />}
            {tab === "presupuestos" && <SeccionPresupuestos />}
            {tab === "ahorro" && <SeccionAhorro />}
            {tab === "prestamos" && <SeccionPrestamos />}
            {tab === "habitos" && <SeccionHabitos />}
            {tab === "ajustes" && <SeccionAjustes />}
          </motion.div>
        </AnimatePresence>
      </Shell>
      <AgregarMovimiento />
    </>
  );
}

export default function Pagina() {
  return (
    <PuertaSesion>
      <Home />
    </PuertaSesion>
  );
}
