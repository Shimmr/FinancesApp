"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { TriangleAlert } from "lucide-react";
import {
  CASCADA,
  cop,
  copSigno,
  ETIQUETAS_MESES_CALOR,
  GASTO_POR_DIA,
  LETRAS_DIAS,
  NIVELES_CALOR,
  nivelCalor,
  PATRIMONIO_6M,
  PRESUPUESTO_CATEGORIAS,
  PROMEDIO_DIA,
  SEMANAS_CALOR,
  SERIE_MES,
} from "./data";

// ── Tooltip de cristal oscuro para todas las gráficas ────────────────────────

type PropsTip = {
  active?: boolean;
  label?: string | number;
  payload?: { name?: string; value?: number | string; color?: string }[];
  prefijo?: string;
};

export function TipGrafica({ active, payload, label, prefijo }: PropsTip) {
  if (!active || !payload || payload.length === 0) return null;
  const filas = payload.filter((p) => p.value !== undefined && p.value !== null);
  if (filas.length === 0) return null;
  return (
    <div className="rounded-xl border border-white/10 bg-[#0a1220]/95 px-3 py-2 shadow-[0_8px_24px_rgba(0,0,0,0.5)] backdrop-blur-md">
      {label !== undefined ? (
        <p className="text-[11px] text-slate-500">
          {prefijo ? `${prefijo} ${label}` : label}
        </p>
      ) : null}
      <ul className="mt-1 space-y-0.5">
        {filas.map((p, i) => (
          <li key={i} className="flex items-center gap-2 text-xs">
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ background: p.color || "#22d3ee" }}
            />
            <span className="text-slate-300">{p.name ?? ""}</span>
            <span className="ml-auto pl-3 font-medium tabular-nums text-slate-100">
              {typeof p.value === "number" ? cop(p.value) : p.value}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ── Mapa de calor de gastos (12 semanas × 7 días) ────────────────────────────

export function MapaCalor({ grande = false }: { grande?: boolean }) {
  const celda = grande ? "h-3.5 w-3.5" : "h-2.5 w-2.5";
  const gap = grande ? "gap-1" : "gap-[3px]";
  const alto = grande ? "h-3.5" : "h-2.5";
  return (
    <div
      role="img"
      aria-label="Mapa de calor de gastos de las últimas 12 semanas"
      className="w-full"
    >
      {grande ? (
        <div className="mb-1.5 ml-6 grid grid-cols-12 gap-1">
          {Array.from({ length: 12 }).map((_, i) => {
            const et = ETIQUETAS_MESES_CALOR.find((e) => e.col === i);
            return (
              <span key={i} className="text-[9px] leading-none text-slate-600">
                {et ? et.label : ""}
              </span>
            );
          })}
        </div>
      ) : null}
      <div className="flex gap-2">
        <div className={`flex flex-col justify-between py-px ${gap}`}>
          {LETRAS_DIAS.map((l, i) => (
            <span
              key={i}
              className={`flex w-4 items-center ${alto} text-[8px] leading-none text-slate-600`}
            >
              {l}
            </span>
          ))}
        </div>
        <div className={`grid flex-1 grid-flow-col grid-rows-7 ${gap}`}>
          {SEMANAS_CALOR.flatMap((semana, col) =>
            semana.map((c, fila) => {
              if (c.futuro) {
                return (
                  <span
                    key={`${col}-${fila}`}
                    className={`${celda} rounded-[3px] border border-dashed border-white/10`}
                  />
                );
              }
              const nivel = nivelCalor(c.monto);
              return (
                <span
                  key={`${col}-${fila}`}
                  title={`${c.etiqueta} · ${c.monto > 0 ? cop(c.monto) : "sin gasto"}`}
                  className={`${celda} rounded-[3px] ${NIVELES_CALOR[nivel]}${
                    grande ? " transition-transform hover:scale-125" : ""
                  }`}
                />
              );
            })
          )}
        </div>
      </div>
      <div className="mt-3 flex items-center gap-1.5 text-[10px] text-slate-500">
        <span>menos</span>
        {NIVELES_CALOR.map((n) => (
          <span key={n} className={`h-2.5 w-2.5 rounded-[3px] ${n}`} />
        ))}
        <span>más</span>
        {grande ? (
          <span className="ml-auto text-slate-600">lun a dom · 12 semanas</span>
        ) : null}
      </div>
    </div>
  );
}

// ── Gasto por día de la semana (barras de petróleo, hoy resaltado) ───────────

export function BarrasDia({ altura = 210 }: { altura?: number }) {
  return (
    <div style={{ height: altura }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={GASTO_POR_DIA} margin={{ top: 20, right: 4, left: -14, bottom: 0 }}>
          <defs>
            <linearGradient id="gradBarraPetrol" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#22d3ee" />
              <stop offset="100%" stopColor="#0891b2" />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="rgba(255,255,255,0.05)" />
          <XAxis
            dataKey="d"
            tick={{ fill: "#94a3b8", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            dy={6}
          />
          <YAxis
            tick={{ fill: "#64748b", fontSize: 10 }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v: number) => `$${Math.round(v / 1000)}k`}
            width={46}
          />
          <Tooltip content={<TipGrafica />} cursor={{ fill: "rgba(255,255,255,0.03)" }} />
          <ReferenceLine
            y={PROMEDIO_DIA}
            stroke="rgba(34,211,238,0.55)"
            strokeDasharray="5 5"
            label={{
              value: "prom. $ 36.800",
              position: "insideTopRight",
              fill: "#67e8f9",
              fontSize: 10,
            }}
          />
          <Bar dataKey="v" name="Gasto" radius={[6, 6, 0, 0]} maxBarSize={34}>
            {GASTO_POR_DIA.map((_, i) => (
              <Cell key={i} fill="url(#gradBarraPetrol)" fillOpacity={i === 1 ? 1 : 0.45} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// ── Cascada del mes (waterfall con base transparente) ────────────────────────

function TipCascada({ active, label }: { active?: boolean; label?: string }) {
  if (!active || !label) return null;
  const fila = CASCADA.find((f) => f.name === label);
  if (!fila) return null;
  const color =
    fila.tipo === "pos" ? "#34d399" : fila.tipo === "neg" ? "#fb7185" : "#22d3ee";
  return (
    <div className="rounded-xl border border-white/10 bg-[#0a1220]/95 px-3 py-2 shadow-[0_8px_24px_rgba(0,0,0,0.5)] backdrop-blur-md">
      <p className="text-[11px] text-slate-500">{label}</p>
      <p className="mt-1 flex items-center gap-2 text-xs font-medium tabular-nums text-slate-100">
        <span className="h-1.5 w-1.5 rounded-full" style={{ background: color }} />
        {copSigno(fila.tipo === "neg" ? -fila.valor : fila.valor)}
      </p>
    </div>
  );
}

export function CascadaMes({ altura = 235 }: { altura?: number }) {
  return (
    <div style={{ height: altura }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={CASCADA} margin={{ top: 26, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="rgba(255,255,255,0.05)" />
          <XAxis
            dataKey="name"
            tick={{ fill: "#94a3b8", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            dy={6}
          />
          <YAxis hide domain={[0, 3300000]} />
          <Tooltip content={<TipCascada />} cursor={{ fill: "rgba(255,255,255,0.03)" }} />
          <Bar dataKey="base" stackId="cascada" fill="transparent" isAnimationActive={false} />
          <Bar dataKey="valor" stackId="cascada" radius={[6, 6, 0, 0]} maxBarSize={64}>
            {CASCADA.map((f, i) => (
              <Cell
                key={i}
                fill={f.tipo === "pos" ? "#34d399" : f.tipo === "neg" ? "#fb7185" : "#22d3ee"}
              />
            ))}
            <LabelList dataKey="etiqueta" position="top" fill="#cbd5e1" fontSize={10} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// ── Gasto vs presupuesto (filas de progreso por categoría) ───────────────────

export function FilasPresupuesto() {
  return (
    <ul className="space-y-5">
      {PRESUPUESTO_CATEGORIAS.map((c) => {
        const pct = Math.round((c.gasto / c.tope) * 100);
        const alerta = pct >= 85;
        return (
          <li key={c.nombre}>
            <div className="mb-1.5 flex items-baseline justify-between gap-2">
              <span className="flex items-center gap-1.5 text-sm text-slate-200">
                {c.nombre}
                {alerta ? <TriangleAlert className="h-3.5 w-3.5 text-amber-400" aria-label="Cerca del tope" /> : null}
              </span>
              <span className="text-xs tabular-nums text-slate-500">
                <span className={alerta ? "text-amber-300" : "text-slate-300"}>{cop(c.gasto)}</span>{" "}
                de {cop(c.tope)}
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                <div
                  className={`h-full rounded-full ${
                    alerta
                      ? "bg-gradient-to-r from-amber-500 to-amber-400"
                      : "bg-gradient-to-r from-cyan-600 to-cyan-400"
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <span
                className={`w-10 text-right text-xs font-medium tabular-nums ${
                  alerta ? "text-amber-300" : "text-cyan-300"
                }`}
              >
                {pct}%
              </span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

// ── Patrimonio en el tiempo (área con gradiente de petróleo) ─────────────────

export function AreaPatrimonio({ altura = 215 }: { altura?: number }) {
  return (
    <div style={{ height: altura }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={PATRIMONIO_6M} margin={{ top: 12, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="gradPatrimonio" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0891b2" stopOpacity={0.35} />
              <stop offset="100%" stopColor="#0891b2" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="rgba(255,255,255,0.05)" />
          <XAxis
            dataKey="m"
            tick={{ fill: "#94a3b8", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            dy={6}
          />
          <YAxis hide domain={[3600000, 5050000]} />
          <Tooltip content={<TipGrafica />} cursor={{ stroke: "rgba(34,211,238,0.25)" }} />
          <Area
            type="monotone"
            dataKey="v"
            name="Patrimonio"
            stroke="#22d3ee"
            strokeWidth={2}
            fill="url(#gradPatrimonio)"
            dot={{ r: 2.5, fill: "#05080d", stroke: "#22d3ee", strokeWidth: 1.5 }}
            activeDot={{ r: 4, fill: "#22d3ee", stroke: "#05080d", strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

// ── Mes contra mes + proyección (líneas con tramo punteado) ──────────────────

export function LineaProyeccion({ altura = 215 }: { altura?: number }) {
  return (
    <div>
      <div style={{ height: altura }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={SERIE_MES} margin={{ top: 12, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="rgba(255,255,255,0.05)" />
            <XAxis
              dataKey="dia"
              tick={{ fill: "#64748b", fontSize: 10 }}
              axisLine={false}
              tickLine={false}
              dy={6}
              interval={2}
            />
            <YAxis hide domain={[0, 2650000]} />
            <Tooltip
              content={<TipGrafica prefijo="día" />}
              cursor={{ stroke: "rgba(34,211,238,0.25)" }}
            />
            <ReferenceLine
              y={1500000}
              stroke="rgba(251,191,36,0.45)"
              strokeDasharray="4 4"
              label={{ value: "presupuesto", fill: "#fbbf24", fontSize: 9, position: "insideTopLeft" }}
            />
            <Line dataKey="ene" name="Enero" stroke="#64748b" strokeWidth={1.5} dot={false} />
            <Line dataKey="feb" name="Febrero" stroke="#22d3ee" strokeWidth={2.2} dot={false} />
            <Line
              dataKey="proy"
              name="Proyección"
              stroke="#22d3ee"
              strokeWidth={1.6}
              strokeDasharray="6 5"
              dot={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-slate-400">
        <span className="flex items-center gap-1.5">
          <span className="h-0.5 w-4 rounded bg-slate-500" />
          Enero
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-0.5 w-4 rounded bg-cyan-400" />
          Febrero
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-0 w-4 border-t border-dashed border-cyan-400" />
          Proyección
        </span>
      </div>
    </div>
  );
}
