"use client";

import { useState, type ReactNode } from "react";

/** Anillo de enfoque accesible común a todos los controles del mockup. */
export const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/70";

// ── Fondo oceánico: negro AMOLED + resplandores radiales de azul petróleo ────

export function FondoOceano() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <div
        className="absolute -left-[12%] -top-[18%] h-[65vw] w-[65vw] rounded-full blur-3xl"
        style={{
          background:
            "radial-gradient(circle, rgba(34,211,238,0.13) 0%, rgba(8,145,178,0.07) 42%, transparent 68%)",
        }}
      />
      <div
        className="absolute -bottom-[22%] -right-[15%] h-[70vw] w-[70vw] rounded-full blur-3xl"
        style={{
          background:
            "radial-gradient(circle, rgba(45,212,191,0.10) 0%, rgba(8,145,178,0.05) 45%, transparent 70%)",
        }}
      />
    </div>
  );
}

// ── Tarjeta de cristal ───────────────────────────────────────────────────────

export function GlassCard({
  children,
  className = "",
  hover = true,
  tono = "normal",
}: {
  children: ReactNode;
  className?: string;
  hover?: boolean;
  tono?: "normal" | "petrol";
}) {
  return (
    <div
      className={[
        "rounded-2xl border backdrop-blur-xl shadow-[0_8px_32px_rgba(0,0,0,0.35)]",
        tono === "petrol"
          ? "border-cyan-400/25 bg-cyan-400/[0.045]"
          : "border-white/10 bg-white/[0.04]",
        hover
          ? "transition-all duration-200 hover:border-white/20 hover:-translate-y-0.5"
          : "transition-colors duration-200",
        className,
      ].join(" ")}
    >
      {children}
    </div>
  );
}

// ── Icono en círculo tintado ─────────────────────────────────────────────────

const TONOS: Record<string, string> = {
  cyan: "border-cyan-400/20 bg-cyan-400/10 text-cyan-300",
  emerald: "border-emerald-400/20 bg-emerald-400/10 text-emerald-300",
  rose: "border-rose-400/20 bg-rose-400/10 text-rose-300",
  amber: "border-amber-400/20 bg-amber-400/10 text-amber-300",
  slate: "border-white/10 bg-white/5 text-slate-400",
};

export function IconoTinta({
  children,
  tono = "cyan",
  className = "",
}: {
  children: ReactNode;
  tono?: "cyan" | "emerald" | "rose" | "amber" | "slate";
  className?: string;
}) {
  return (
    <span
      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${TONOS[tono]} ${className}`}
    >
      {children}
    </span>
  );
}

// ── Chips de lapso: Hoy · Semana · Mes · 6 meses · Año ────────────────────────

const LAPSOS = ["Hoy", "Semana", "Mes", "6 meses", "Año"];

export function ChipsLapso({ inicial = "Mes" }: { inicial?: string }) {
  const [activo, setActivo] = useState(inicial);
  return (
    <div role="group" aria-label="Lapso de tiempo" className="flex flex-wrap items-center gap-1.5">
      {LAPSOS.map((l) => {
        const on = l === activo;
        return (
          <button
            key={l}
            type="button"
            onClick={() => setActivo(l)}
            aria-pressed={on}
            className={[
              "flex h-11 min-w-[44px] items-center justify-center rounded-full px-3.5 text-xs font-medium transition-all duration-200",
              FOCUS_RING,
              on
                ? "border border-cyan-400/30 bg-cyan-400/10 text-cyan-200 ring-1 ring-cyan-400/50 shadow-[0_0_18px_rgba(34,211,238,0.12)]"
                : "border border-white/10 bg-white/[0.03] text-slate-400 hover:border-white/20 hover:text-slate-200",
            ].join(" ")}
          >
            {l}
          </button>
        );
      })}
    </div>
  );
}

// ── Encabezado de sección ────────────────────────────────────────────────────

export function TituloSeccion({
  titulo,
  sub,
  accion,
}: {
  titulo: string;
  sub?: string;
  accion?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="text-sm font-semibold text-slate-100">{titulo}</h2>
        {sub ? <p className="mt-0.5 text-xs text-slate-500">{sub}</p> : null}
      </div>
      {accion}
    </div>
  );
}

// ── Pestañas aún sin diseño (Movimientos, Importar, Presupuestos, Ahorro) ────

export function PestanaPendiente({ titulo, icono }: { titulo: string; icono: ReactNode }) {
  return (
    <GlassCard className="p-8 sm:p-12" hover={false}>
      <div className="mx-auto flex max-w-md flex-col items-center text-center">
        <IconoTinta tono="cyan">{icono}</IconoTinta>
        <h2 className="mt-4 text-base font-semibold text-slate-100">{titulo}</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-400">
          Diseño idéntico al resto: tarjetas de cristal sobre negro oceánico —
          pendiente de tu veredicto.
        </p>
        <div className="mt-8 w-full space-y-2.5" aria-hidden="true">
          {[88, 100, 76].map((ancho) => (
            <div
              key={ancho}
              className="h-12 animate-pulse rounded-xl bg-white/[0.04]"
              style={{ width: `${ancho}%` }}
            />
          ))}
        </div>
      </div>
    </GlassCard>
  );
}
