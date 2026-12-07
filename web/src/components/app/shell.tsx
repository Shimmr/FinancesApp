// Shell de la app: header sticky de cristal, navegación desktop,
// barra inferior móvil, FAB siempre visible y footer fino.

"use client";

import type { ReactNode } from "react";
import { FileUp, Flame, LayoutDashboard, PiggyBank, Plus, ReceiptText, Settings2, ChartPie, UserRound, type LucideIcon, Handshake } from "lucide-react";
import { cn } from "@/lib/utils";
import { useUI } from "@/store/ui";
import { BurbujaIA } from "./burbuja-ia";
import type { TabApp } from "@/lib/tipos";

export interface Pestana {
  id: TabApp;
  nombre: string;
  /** Nombre abreviado para la barra inferior del teléfono. */
  corto?: string;
  icono: LucideIcon;
}

export const PESTANAS: Pestana[] = [
  { id: "resumen", nombre: "Resumen", icono: LayoutDashboard },
  { id: "movimientos", nombre: "Movimientos", corto: "Movim.", icono: ReceiptText },
  { id: "importar", nombre: "Importar", icono: FileUp },
  { id: "presupuestos", nombre: "Presupuestos", corto: "Presup.", icono: ChartPie },
  { id: "ahorro", nombre: "Ahorro", icono: PiggyBank },
  { id: "prestamos", nombre: "Préstamos", icono: Handshake },
  { id: "habitos", nombre: "Hábitos", icono: Flame },
  { id: "ajustes", nombre: "Ajustes", icono: Settings2 },
];

function Logo() {
  return (
    <span
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
      style={{ background: "var(--f-fondo-embed)", boxShadow: "0 0 18px -2px var(--f-acento-suave)" }}
      aria-hidden
    >
      <svg width="20" height="20" viewBox="0 0 24 24">
        <rect x="4.5" y="13" width="3.4" height="6" rx="1" fill="var(--f-acento)" opacity="0.55" />
        <rect x="10.3" y="9" width="3.4" height="10" rx="1" fill="var(--f-acento)" opacity="0.8" />
        <rect x="16.1" y="5" width="3.4" height="14" rx="1" fill="var(--f-acento)" />
      </svg>
    </span>
  );
}

export function Shell({
  tab,
  onTab,
  children,
}: {
  tab: TabApp;
  onTab: (t: TabApp) => void;
  children: ReactNode;
}) {
  const abrirSheet = useUI((s) => s.abrirSheet);

  return (
    <div className="app-raiz relative flex min-h-dvh flex-col">
      <div aria-hidden className="fondo-resplandores" />

      <header className="glass-fuerte sticky top-0 z-40 border-b border-[color:var(--f-borde)]">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-3 px-4">
          <Logo />
          <div className="flex items-center gap-2">
            <span className="fuente-titulo text-xl font-bold tracking-tight text-[var(--f-tinta)]">Finanzas</span>
          </div>

          {/* Navegación desktop */}
          <nav role="tablist" aria-label="Secciones de la app" className="ml-6 hidden flex-1 items-center gap-1 md:flex">
            {PESTANAS.map((p) => {
              const activo = tab === p.id;
              return (
                <button
                  key={p.id}
                  role="tab"
                  aria-selected={activo}
                  aria-label={p.nombre}
                  title={p.nombre}
                  onClick={() => onTab(p.id)}
                  className={cn(
                    "relative inline-flex min-h-11 items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition-colors duration-150",
                    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--f-acento)]",
                    activo ? "text-[color:var(--f-acento)]" : "text-[var(--f-tinta2)] hover:text-[var(--f-tinta)]"
                  )}
                >
                  <p.icono className="h-4 w-4" aria-hidden />
                  <span className="hidden lg:inline">{p.nombre}</span>
                  {activo && (
                    <span
                      aria-hidden
                      className="absolute inset-x-2 -bottom-[13px] h-0.5 rounded-full"
                      style={{ background: "var(--f-acento)", boxShadow: "0 0 8px var(--f-acento-suave)" }}
                    />
                  )}
                </button>
              );
            })}
          </nav>

          <span
            className="ml-auto hidden items-center gap-1.5 rounded-full border border-[color:var(--f-borde)] px-3 py-1.5 text-xs font-semibold text-[var(--f-tinta2)] xl:inline-flex md:ml-0"
            title="Tu cuenta"
          >
            <UserRound className="h-3.5 w-3.5" aria-hidden />
            Propietario
          </span>
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-6xl flex-1 px-4 pb-36 pt-6 md:pb-12">{children}</main>

      <footer className="relative z-10 mt-auto border-t border-[color:var(--f-borde)] px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom)+5rem)] pt-3 text-center text-xs text-[var(--f-tinta2)] md:pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        Tus datos se guardan en tu servidor
      </footer>

      {/* Barra inferior móvil */}
      <nav
        role="tablist"
        aria-label="Secciones de la app"
        className="glass-fuerte fixed inset-x-0 bottom-0 z-40 border-t border-[color:var(--f-borde)] pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <div className="grid grid-cols-8">
          {PESTANAS.map((p) => {
            const activo = tab === p.id;
            return (
              <button
                key={p.id}
                role="tab"
                aria-selected={activo}
                aria-label={p.nombre}
                onClick={() => onTab(p.id)}
                className={cn(
                  "flex h-16 min-w-0 flex-col items-center justify-center gap-1 text-[9.5px] font-semibold tracking-tight transition-colors",
                  "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[color:var(--f-acento)]",
                  activo ? "text-[color:var(--f-acento)]" : "text-[var(--f-tinta2)]"
                )}
              >
                <p.icono className={cn("h-5 w-5", activo && "drop-shadow-[0_0_6px_var(--f-acento-suave)]")} aria-hidden />
                <span className="max-w-full truncate px-0.5">{p.corto ?? p.nombre}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* FAB: sumar un gasto en 2 toques, desde cualquier pestaña */}
      <button
        type="button"
        onClick={abrirSheet}
        aria-label="Agregar movimiento"
        className={cn(
          "fixed right-5 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-50",
          "flex h-14 w-14 items-center justify-center rounded-full md:right-8 md:bottom-8",
          "transition-transform duration-150 hover:scale-105 active:scale-95",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--f-acento)]"
        )}
        style={{ background: "var(--f-acento)", color: "#05141c", boxShadow: "0 10px 32px -6px var(--f-acento)" }}
      >
        <Plus className="h-7 w-7" strokeWidth={2.5} aria-hidden />
      </button>

      {/* Burbuja del asistente IA: control total de finanzas + hábitos */}
      <BurbujaIA />
    </div>
  );
}
