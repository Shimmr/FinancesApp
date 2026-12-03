"use client";

import { ChevronLeft } from "lucide-react";
import {
  AreaPatrimonio,
  BarrasDia,
  CascadaMes,
  FilasPresupuesto,
  LineaProyeccion,
  MapaCalor,
} from "./graficos";
import { ChipsLapso, FOCUS_RING, GlassCard } from "./ui";

function CabeceraTarjeta({ titulo, sub }: { titulo: string; sub: string }) {
  return (
    <div className="flex items-baseline justify-between gap-2">
      <h3 className="text-sm font-semibold text-slate-100">{titulo}</h3>
      <span className="shrink-0 text-[11px] text-slate-500">{sub}</span>
    </div>
  );
}

export function Analisis({ onVolver }: { onVolver: () => void }) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onVolver}
            className={`flex h-11 items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 text-xs font-medium text-slate-300 transition-colors duration-200 hover:border-white/20 hover:text-slate-100 ${FOCUS_RING}`}
          >
            <ChevronLeft className="h-4 w-4" />
            Resumen
          </button>
          <h1 className="text-xl font-semibold tracking-tight text-slate-100">Análisis</h1>
        </div>
        <ChipsLapso inicial="Mes" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <GlassCard className="p-5">
          <CabeceraTarjeta titulo="Cascada del mes" sub="febrero" />
          <div className="mt-4">
            <CascadaMes />
          </div>
          <p className="mt-2 text-[11px] text-slate-500">
            El saldo final de <span className="tabular-nums text-cyan-300">$ 1.445.500</span> ya
            descuenta gastos y el abono a la meta.
          </p>
        </GlassCard>

        <GlassCard className="p-5">
          <CabeceraTarjeta titulo="Gasto vs presupuesto" sub="ámbar al pasar el 85%" />
          <div className="mt-5">
            <FilasPresupuesto />
          </div>
        </GlassCard>

        <GlassCard className="p-5">
          <CabeceraTarjeta titulo="Patrimonio en el tiempo" sub="últimos 6 meses" />
          <div className="mt-4">
            <AreaPatrimonio />
          </div>
        </GlassCard>

        <GlassCard className="p-5">
          <CabeceraTarjeta titulo="Mes contra mes + proyección" sub="gasto acumulado diario" />
          <div className="mt-4">
            <LineaProyeccion />
          </div>
          <p className="mt-2 text-[11px] text-slate-500">
            La proyección sigue el ritmo de febrero y cruzaría el presupuesto a mitad de mes.
          </p>
        </GlassCard>

        <GlassCard className="p-5 lg:col-span-2">
          <CabeceraTarjeta titulo="Calor de gastos" sub="12 semanas · pasa el cursor por un día" />
          <div className="mt-5">
            <MapaCalor grande />
          </div>
        </GlassCard>

        <GlassCard className="p-5 lg:col-span-2">
          <CabeceraTarjeta titulo="Gasto por día de la semana" sub="prom. $ 36.800 · hoy resaltado" />
          <div className="mt-4">
            <BarrasDia altura={230} />
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
