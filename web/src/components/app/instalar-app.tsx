"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Download, Smartphone } from "lucide-react";
import { BotonAcento, GlassCard } from "./ui-compartido";

interface EventoInstalacion extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/** Tarjeta de Ajustes para instalar la app en este dispositivo. */
export function InstalarApp() {
  const [evento, setEvento] = useState<EventoInstalacion | null>(null);
  const [recienInstalada, setInstalada] = useState(false);
  // Abierta desde el icono (no desde el navegador): ya es la app instalada.
  const comoApp = useSyncExternalStore(
    (aviso) => {
      const m = window.matchMedia("(display-mode: standalone)");
      m.addEventListener("change", aviso);
      return () => m.removeEventListener("change", aviso);
    },
    () => window.matchMedia("(display-mode: standalone)").matches,
    () => false
  );
  const instalada = comoApp || recienInstalada;

  useEffect(() => {
    const alOfrecer = (e: Event) => {
      e.preventDefault();
      setEvento(e as EventoInstalacion);
    };
    const alInstalar = () => {
      setInstalada(true);
      setEvento(null);
    };
    window.addEventListener("beforeinstallprompt", alOfrecer);
    window.addEventListener("appinstalled", alInstalar);
    return () => {
      window.removeEventListener("beforeinstallprompt", alOfrecer);
      window.removeEventListener("appinstalled", alInstalar);
    };
  }, []);

  async function instalar() {
    if (!evento) return;
    await evento.prompt();
    const { outcome } = await evento.userChoice;
    if (outcome === "accepted") setInstalada(true);
    setEvento(null);
  }

  return (
    <GlassCard className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <span className="flex h-10 w-10 items-center justify-center rounded-full" style={{ background: "var(--f-fondo-embed)", color: "var(--f-acento)" }}>
          <Smartphone className="h-5 w-5" aria-hidden />
        </span>
        <p className="fuente-titulo text-base font-bold text-[var(--f-tinta)]">Instalar como app</p>
      </div>
      {instalada ? (
        <p className="text-sm text-[var(--f-tinta2)]">Ya la estás usando como app instalada en este dispositivo.</p>
      ) : evento ? (
        <>
          <p className="text-sm text-[var(--f-tinta2)]">
            Se abre desde su propio icono, a pantalla completa, y arranca aunque el servidor esté apagado (con tus últimos datos).
          </p>
          <div>
            <BotonAcento onClick={() => void instalar()} className="px-4 py-2 text-sm">
              <Download className="h-4 w-4" aria-hidden /> Instalar en este dispositivo
            </BotonAcento>
          </div>
        </>
      ) : (
        <p className="text-sm text-[var(--f-tinta2)]">
          En Chrome abre el menú ⋮ y elige «Instalar app» (o «Añadir a la pantalla de inicio»). Si no aparece, abre esta página con la dirección
          https del servidor y espera unos segundos.
        </p>
      )}
    </GlassCard>
  );
}
