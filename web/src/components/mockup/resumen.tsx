"use client";

import type { ReactNode } from "react";
import {
  BarChart3,
  Bike,
  Briefcase,
  CarTaxiFront,
  ChevronRight,
  Dumbbell,
  Landmark,
  PiggyBank,
  ShoppingCart,
  Smartphone,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { cop, copSigno, CUENTAS, FECHA_HOY, MOVIMIENTOS } from "./data";
import { BarrasDia, MapaCalor } from "./graficos";
import { ChipsLapso, FOCUS_RING, GlassCard, IconoTinta } from "./ui";

const ICONOS_CUENTA: Record<string, ReactNode> = {
  efectivo: <Wallet className="h-4 w-4" />,
  celular: <Smartphone className="h-4 w-4" />,
  banco: <Landmark className="h-4 w-4" />,
};

const ICONOS_MOVIMIENTO: Record<string, ReactNode> = {
  salario: <Briefcase className="h-5 w-5" />,
  mercado: <ShoppingCart className="h-5 w-5" />,
  domicilio: <Bike className="h-5 w-5" />,
  transporte: <CarTaxiFront className="h-5 w-5" />,
  gimnasio: <Dumbbell className="h-5 w-5" />,
  meta: <PiggyBank className="h-5 w-5" />,
};

// ── Tarjetas de estadísticas ─────────────────────────────────────────────────

function TarjetasStats() {
  return (
    <div className="grid gap-4 md:grid-cols-3">
      <GlassCard className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Patrimonio
            </p>
            <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums text-slate-50">
              $ 4.823.900
            </p>
          </div>
          <IconoTinta tono="cyan">
            <Wallet className="h-5 w-5" />
          </IconoTinta>
        </div>
        <p className="mt-4 flex items-center gap-1.5 text-xs font-medium text-emerald-400">
          <TrendingUp className="h-3.5 w-3.5" />
          +2,1% este mes
        </p>
      </GlassCard>

      <GlassCard className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Gastos del mes
            </p>
            <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums text-rose-400">
              $ 1.104.500
            </p>
          </div>
          <IconoTinta tono="rose">
            <TrendingDown className="h-5 w-5" />
          </IconoTinta>
        </div>
        <div className="mt-4">
          <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
            <div className="h-full w-[74%] rounded-full bg-gradient-to-r from-cyan-600 to-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.35)]" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2 text-xs">
            <span className="text-slate-500">74% de $ 1.500.000 de presupuesto</span>
            <span className="tabular-nums text-slate-400">
              quedan <span className="font-medium text-cyan-300">$ 395.500</span>
            </span>
          </div>
        </div>
      </GlassCard>

      <GlassCard className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Ahorro del mes
            </p>
            <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums text-slate-50">
              $ 395.400
            </p>
          </div>
          <IconoTinta tono="cyan">
            <PiggyBank className="h-5 w-5" />
          </IconoTinta>
        </div>
        <div className="mt-4">
          <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
            <div className="h-full w-[44%] rounded-full bg-gradient-to-r from-cyan-600 to-cyan-400" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2 text-xs">
            <span className="text-slate-500">
              Portátil · <span className="font-medium text-cyan-300">44%</span>
            </span>
            <span className="tabular-nums text-slate-500">meta $ 900.000</span>
          </div>
        </div>
      </GlassCard>
    </div>
  );
}

// ── Saldos por cuenta ────────────────────────────────────────────────────────

function ChipsCuentas() {
  return (
    <div>
      <h2 className="text-sm font-semibold text-slate-100">Saldos por cuenta</h2>
      <div className="mt-3 flex flex-wrap gap-2.5">
        {CUENTAS.map((c) => (
          <div
            key={c.nombre}
            className="flex h-11 items-center gap-2.5 rounded-full border border-white/10 bg-white/[0.03] px-4 backdrop-blur-xl transition-colors duration-200 hover:border-white/20"
          >
            <span className="text-slate-500">{ICONOS_CUENTA[c.icono]}</span>
            <span className="text-xs text-slate-400">{c.nombre}</span>
            <span className="text-sm font-medium tabular-nums text-slate-100">
              {cop(c.saldo)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Movimientos recientes (lista con scroll y scrollbar fina) ────────────────

function ListaMovimientos() {
  return (
    <GlassCard className="overflow-hidden" hover={false}>
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-100">Movimientos recientes</h2>
          <p className="mt-0.5 text-xs text-slate-500">febrero · 6 de 24</p>
        </div>
        <span className="flex h-9 items-center gap-1 rounded-full border border-white/10 bg-white/[0.03] pr-2 pl-3 text-[11px] text-slate-400">
          ver todos
          <ChevronRight className="h-3.5 w-3.5" />
        </span>
      </div>
      <ul className="max-h-80 divide-y divide-white/5 overflow-y-auto scrollbar-fina">
        {MOVIMIENTOS.map((m) => (
          <li
            key={m.nombre}
            className="flex items-center gap-3 px-4 py-3 transition-colors duration-200 hover:bg-white/[0.03] sm:px-5"
          >
            <IconoTinta
              tono={m.monto > 0 ? "emerald" : m.categoria === "Transferencia" ? "cyan" : "rose"}
            >
              {ICONOS_MOVIMIENTO[m.icono]}
            </IconoTinta>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-slate-100">{m.nombre}</p>
              <p className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-500">
                <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] text-slate-400">
                  {m.cuenta}
                </span>
                {m.fecha}
              </p>
            </div>
            <p
              className={`shrink-0 text-sm font-semibold tabular-nums ${
                m.monto > 0 ? "text-emerald-400" : "text-rose-400"
              }`}
            >
              {copSigno(m.monto)}
            </p>
          </li>
        ))}
      </ul>
    </GlassCard>
  );
}

// ── Pestaña Resumen ──────────────────────────────────────────────────────────

export function Resumen({ onVerAnalisis }: { onVerAnalisis: () => void }) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold tracking-tight text-slate-100">{FECHA_HOY}</h1>
        <ChipsLapso inicial="Mes" />
      </div>

      <TarjetasStats />

      <ChipsCuentas />

      <section aria-label="Análisis del mes" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">Análisis del mes</h2>
            <p className="mt-0.5 text-xs text-slate-500">Calor y ritmo del gasto</p>
          </div>
          <button
            type="button"
            onClick={onVerAnalisis}
            className={`flex h-11 items-center gap-2 rounded-xl border border-cyan-400/30 bg-cyan-400/[0.08] px-4 text-xs font-medium text-cyan-200 transition-all duration-200 hover:bg-cyan-400/[0.14] hover:shadow-[0_0_18px_rgba(34,211,238,0.15)] ${FOCUS_RING}`}
          >
            <BarChart3 className="h-4 w-4" />
            Análisis completo
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <GlassCard className="p-5">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-100">Calor de gastos</h3>
              <span className="text-[11px] text-slate-500">últimas 12 semanas</span>
            </div>
            <div className="mt-4">
              <MapaCalor />
            </div>
          </GlassCard>

          <GlassCard className="p-5">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-100">Gasto por día de la semana</h3>
              <span className="text-[11px] text-slate-500">hoy resaltado</span>
            </div>
            <div className="mt-4">
              <BarrasDia />
            </div>
          </GlassCard>
        </div>
      </section>

      <ListaMovimientos />
    </div>
  );
}
