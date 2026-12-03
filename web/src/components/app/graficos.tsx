// Gráficas (recharts) + heatmap CSS del prototipo.
// Cada tarjeta de gráfica puede cambiar de estilo (barras/dona/filas/línea/
// área) con un selector de iconos que se persiste en ajustes.graficas.

"use client";

import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipProps } from "recharts";
import { ChartArea, ChartBar, ChartColumn, ChartLine, ChartPie, Circle, Flame, Rows3, type LucideIcon } from "lucide-react";
import { useTokens } from "./ui-compartido";
import type { CeldaCalor, PuntoSerie } from "@/lib/calculos";
import { DIAS_MEDIOS, fechaCorta, fmtCOP, fmtCOPCompacto } from "@/lib/formato";
import type { EstiloGrafica } from "@/lib/tipos";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

// ── Catálogo de estilos por gráfica ─────────────────────────────────

export interface OpcionEstilo<V extends string = EstiloGrafica> {
  id: V;
  nombre: string;
  icono: LucideIcon;
}

/** «Gasto por día de la semana» y «Rendimiento por día». */
export const OPCIONES_DIA: ReadonlyArray<OpcionEstilo> = [
  { id: "barras", nombre: "Barras", icono: ChartColumn },
  { id: "dona", nombre: "Dona", icono: ChartPie },
  { id: "horizontal", nombre: "Filas", icono: Rows3 },
];

/** Series en el tiempo: patrimonio y cumplimiento. */
export const OPCIONES_SERIE: ReadonlyArray<OpcionEstilo> = [
  { id: "area", nombre: "Área", icono: ChartArea },
  { id: "linea", nombre: "Línea", icono: ChartLine },
  { id: "barras", nombre: "Barras", icono: ChartColumn },
];

/** Cumplimiento por hábito. */
export const OPCIONES_POR_HABITO: ReadonlyArray<OpcionEstilo> = [
  { id: "dona", nombre: "Dona", icono: ChartPie },
  { id: "barras", nombre: "Barras", icono: ChartBar },
];

/** Resumen · «Calor de gastos»: mapa de calor o gasto por semana. */
export const OPCIONES_CALOR: ReadonlyArray<OpcionEstilo> = [
  { id: "calor", nombre: "Calor", icono: Flame },
  { id: "barras", nombre: "Semanas", icono: ChartColumn },
  { id: "horizontal", nombre: "Filas", icono: Rows3 },
];

/** Resumen · mini-presupuestos del mes. */
export const OPCIONES_PRESU_MINI: ReadonlyArray<OpcionEstilo> = [
  { id: "barras", nombre: "Barras", icono: ChartBar },
  { id: "anillos", nombre: "Anillos", icono: Circle },
];

/** Etiqueta corta sin día de la semana: «sáb 3 oct» → «3 oct». */
const sinDia = (etiqueta: string) => etiqueta.replace(/^\S+\s/, "");

// ── Selector de estilo (segmentado, visible, 1 toque) ───────────────
// El estilo activo muestra su nombre junto al icono para que se entienda
// de un vistazo que la gráfica se puede cambiar. Táctil: botones de 36px
// dentro de un contenedor de 44px con separación de 4px.

export function SelectorEstilo<V extends string>({
  opciones,
  valor,
  onChange,
  etiqueta,
}: {
  opciones: ReadonlyArray<OpcionEstilo<V>>;
  valor: V;
  onChange: (id: V) => void;
  etiqueta: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={`Estilo de la gráfica: ${etiqueta}`}
      className="flex shrink-0 items-center gap-1 rounded-full border border-[color:var(--f-borde)] p-1"
      style={{ background: "var(--f-fondo-embed)" }}
    >
      {opciones.map((op) => {
        const Icono = op.icono;
        const activo = valor === op.id;
        return (
          <button
            key={op.id}
            type="button"
            role="radio"
            aria-checked={activo}
            title={`Ver como ${op.nombre.toLowerCase()}`}
            aria-label={`${op.nombre} — ${etiqueta}`}
            onClick={() => onChange(op.id)}
            className={cn(
              "flex h-9 items-center justify-center gap-1.5 rounded-full transition-all duration-150",
              "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[color:var(--f-acento)]",
              activo ? "min-w-9 px-3" : "w-9 hover:scale-105"
            )}
            style={
              activo
                ? {
                    background: "var(--f-acento)",
                    color: "#05141c",
                    boxShadow: "0 0 14px -3px var(--f-acento)",
                  }
                : { color: "var(--f-tinta2)" }
            }
            onMouseEnter={(ev) => {
              if (!activo) ev.currentTarget.style.color = "var(--f-tinta)";
            }}
            onMouseLeave={(ev) => {
              if (!activo) ev.currentTarget.style.color = "var(--f-tinta2)";
            }}
          >
            <Icono className="h-4 w-4 shrink-0" aria-hidden />
            {activo && (
              <span className="whitespace-nowrap text-[11px] font-bold leading-none">{op.nombre}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

// ── Tooltip de cristal ──────────────────────────────────────────────

function ContenidoTooltip({
  active,
  payload,
  label,
  formato,
}: TooltipProps<number, string> & { formato?: (v: number) => string }) {
  if (!active || !payload || payload.length === 0) return null;
  const fmt = formato ?? ((v: number) => fmtCOP(v));
  return (
    <div
      className="glass px-3 py-2 text-xs"
      style={{ background: "var(--f-cristal-fuerte)", borderColor: "var(--f-borde)" }}
      role="tooltip"
    >
      {label != null && <p className="mb-0.5 font-bold text-[var(--f-tinta)]">{label}</p>}
      {payload.map((p, i) => (
        <p key={i} className="cifras text-[var(--f-tinta2)]">
          {typeof p.name === "string" && p.name && label == null ? `${p.name} · ` : ""}
          {typeof p.value === "number" ? fmt(p.value) : p.value}
        </p>
      ))}
    </div>
  );
}

// ── Mapa de calor de gastos (CSS grid) ─────────────────────────────

export function CalorGastos({ celdas, compacto = false }: { celdas: CeldaCalor[]; compacto?: boolean }) {
  const t = useTokens();
  const semanas = Math.ceil(celdas.length / 7);
  const max = Math.max(...celdas.map((c) => c.monto), 1);
  const hoy = new Date().getDay();
  const dowHoy = (hoy + 6) % 7;
  return (
    <div
      role="img"
      aria-label={`Mapa de calor de gastos de las últimas ${semanas} semanas`}
      className="flex items-start gap-1.5"
    >
      <div className="grid shrink-0 gap-[3px] pt-[1px]" style={{ gridTemplateRows: "repeat(7, 1fr)" }}>
        {DIAS_MEDIOS.map((d, i) => (
          <span
            key={d}
            className="flex items-center justify-center text-[9px] font-bold text-[var(--f-tinta2)]"
            style={{ width: compacto ? 14 : 18, height: compacto ? 12 : 14, color: i === dowHoy ? t.acento : undefined }}
            aria-hidden
          >
            {d.slice(0, 1)}
          </span>
        ))}
      </div>
      <div className="grid flex-1 gap-[3px]" style={{ gridTemplateRows: "repeat(7, 1fr)", gridAutoFlow: "column" }}>
        {celdas.map((c) => {
          const nivel = c.monto > 0 ? 0.2 + 0.75 * Math.pow(c.monto / max, 0.7) : 0;
          return (
            <div
              key={c.fecha}
              title={`${fechaCorta(c.fecha)} · ${fmtCOP(c.monto)}`}
              className="rounded-[3px]"
              style={{
                height: compacto ? 12 : 14,
                background: c.futuro
                  ? "transparent"
                  : c.monto > 0
                    ? t.acento
                    : "var(--f-fondo-embed)",
                opacity: c.futuro ? 0.35 : c.monto > 0 ? nivel : 1,
                border: c.futuro ? "1px dashed var(--f-borde)" : undefined,
              }}
            />
          );
        })}
      </div>
    </div>
  );
}

// ── Gasto por semana (alternativas al mapa de calor) ────────────────

interface SemanaCalor {
  /** Inicio de la semana: «29 sep». */
  corto: string;
  /** Rango completo para el tooltip: «29 sep – 5 oct». */
  rango: string;
  valor: number;
}

function semanasDesdeCalor(celdas: CeldaCalor[]): SemanaCalor[] {
  const semanas: SemanaCalor[] = [];
  for (let i = 0; i < celdas.length; i += 7) {
    const trozo = celdas.slice(i, i + 7);
    if (trozo.length === 0) continue;
    const valor = trozo.reduce((a, c) => a + c.monto, 0);
    const ini = sinDia(fechaCorta(trozo[0].fecha));
    const fin = sinDia(fechaCorta(trozo[trozo.length - 1].fecha));
    semanas.push({ corto: ini, rango: ini === fin ? ini : `${ini} – ${fin}`, valor });
  }
  return semanas;
}

export function GraficaCalorSemanas({
  celdas,
  estilo = "barras",
}: {
  celdas: CeldaCalor[];
  estilo?: EstiloGrafica;
}) {
  const t = useTokens();
  const semanas = semanasDesdeCalor(celdas);
  const max = Math.max(...semanas.map((s) => s.valor), 1);
  const total = semanas.reduce((a, s) => a + s.valor, 0);

  if (estilo === "horizontal") {
    return (
      <div
        className="scrollbar-fina flex max-h-44 w-full flex-col justify-center gap-1.5 overflow-y-auto pr-1"
        role="img"
        aria-label="Gasto por semana en filas"
      >
        {semanas.map((s) => (
          <div key={s.rango} className="flex items-center gap-2.5" title={`${s.rango}: ${fmtCOP(s.valor)}`}>
            <span className="w-12 shrink-0 text-xs font-bold text-[var(--f-tinta2)]">{s.corto}</span>
            <div className="h-2.5 min-w-0 flex-1 overflow-hidden rounded-full" style={{ background: "var(--f-fondo-embed)" }}>
              <motion.div
                className="h-full rounded-full"
                style={{ background: t.acento }}
                initial={{ width: 0 }}
                animate={{ width: `${(s.valor / max) * 100}%` }}
                transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
              />
            </div>
            <span className="cifras w-16 shrink-0 text-right text-xs font-bold text-[var(--f-tinta2)]">
              {fmtCOPCompacto(s.valor)}
            </span>
          </div>
        ))}
        <p className="mt-1 text-[10px] font-semibold text-[var(--f-tinta2)]">· total {fmtCOP(total)}</p>
      </div>
    );
  }

  // barras verticales: una por semana
  return (
    <div className="flex w-full flex-col gap-1">
      <div className="h-40 w-full" role="img" aria-label="Gasto por semana en barras">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={semanas} margin={{ top: 8, right: 4, left: 4, bottom: 0 }}>
            <XAxis
              dataKey="rango"
              tickFormatter={sinDia}
              tick={{ fontSize: 10, fill: "var(--f-tinta2)" }}
              axisLine={false}
              tickLine={false}
              interval={2}
            />
            <YAxis hide domain={[0, "dataMax + 1"]} />
            <Tooltip cursor={{ fill: "var(--f-fondo-embed)" }} content={<ContenidoTooltip />} />
            <Bar dataKey="valor" radius={[6, 6, 3, 3]} maxBarSize={26}>
              {semanas.map((s, i) => (
                <Cell
                  key={i}
                  fill={t.acento}
                  fillOpacity={0.35 + 0.65 * (s.valor / max)}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <p className="text-[10px] font-semibold text-[var(--f-tinta2)]">· total {fmtCOP(total)} por semana</p>
    </div>
  );
}

// ── Gasto/rendimiento por día de la semana (barras | dona | anillos) ─

export function GraficaDiaSemana({
  dias,
  promedio,
  estilo = "barras",
  formato,
}: {
  dias: number[];
  promedio: number;
  estilo?: EstiloGrafica;
  formato?: (v: number) => string;
}) {
  const t = useTokens();
  const fmt = formato ?? ((v: number) => fmtCOP(v));
  const fmtCentro = formato ?? ((v: number) => fmtCOPCompacto(v));
  const dowHoy = (new Date().getDay() + 6) % 7;
  const data = DIAS_MEDIOS.map((d, i) => ({ dia: d, valor: dias[i], hoy: i === dowHoy }));

  if (estilo === "dona") {
    const total = dias.reduce((a, b) => a + b, 0);
    return (
      <div className="flex w-full flex-col gap-1.5" role="img" aria-label="Gasto por día de la semana en dona">
        <div className="relative h-44 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Tooltip content={<ContenidoTooltip formato={formato} />} />
              <Pie data={data} dataKey="valor" nameKey="dia" innerRadius="60%" outerRadius="88%" paddingAngle={2.5} stroke="none">
                {data.map((d, i) => (
                  <Cell
                    key={i}
                    fill={t.acento}
                    fillOpacity={d.hoy ? 1 : 0.45}
                    stroke={d.hoy ? t.tinta : "none"}
                    strokeWidth={d.hoy ? 1.5 : 0}
                  />
                ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="cifras fuente-titulo text-xl font-bold" style={{ color: t.tinta }}>
              {fmtCentro(promedio)}
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--f-tinta2)]">promedio</span>
          </div>
        </div>
        <div className="flex items-center justify-center gap-2" aria-hidden>
          {data.map((d) => (
            <span
              key={d.dia}
              className={cn("text-[10px] font-bold", d.hoy ? "" : "text-[var(--f-tinta2)]")}
              style={d.hoy ? { color: t.acento } : undefined}
            >
              {d.dia.slice(0, 1)}
            </span>
          ))}
          <span className="ml-1 text-[10px] font-semibold text-[var(--f-tinta2)]">· total {fmt(total)}</span>
        </div>
      </div>
    );
  }

  if (estilo === "horizontal" || estilo === "radial") {
    // Filas horizontales: día + barra + monto. Reemplazó a los «anillos».
    const max = Math.max(...dias, 1);
    const total = dias.reduce((a, b) => a + b, 0);
    return (
      <div
        className="flex min-h-44 w-full flex-col justify-center gap-2"
        role="img"
        aria-label="Gasto por día de la semana en filas"
      >
        {data.map((d) => (
          <div key={d.dia} className="flex items-center gap-2.5" title={`${d.dia}: ${fmt(d.valor)}`}>
            <span
              className={cn("w-9 shrink-0 text-xs font-bold", d.hoy ? "" : "text-[var(--f-tinta2)]")}
              style={d.hoy ? { color: t.acento } : undefined}
            >
              {d.dia}
            </span>
            <div className="h-2.5 min-w-0 flex-1 overflow-hidden rounded-full" style={{ background: "var(--f-fondo-embed)" }}>
              <motion.div
                className="h-full rounded-full"
                style={{ background: t.acento, opacity: d.hoy ? 1 : 0.5 }}
                initial={{ width: 0 }}
                animate={{ width: `${(d.valor / max) * 100}%` }}
                transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
              />
            </div>
            <span className="cifras w-16 shrink-0 text-right text-xs font-bold text-[var(--f-tinta2)]">{fmtCentro(d.valor)}</span>
          </div>
        ))}
        <p className="mt-1 flex items-center justify-between text-[10px] font-semibold text-[var(--f-tinta2)]">
          <span>· total {fmt(total)}</span>
          <span>promedio {fmtCentro(promedio)}</span>
        </p>
      </div>
    );
  }

  // barras (predeterminado)
  return (
    <div className="h-44 w-full" role="img" aria-label="Gasto por día de la semana con línea de promedio">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 4, left: 4, bottom: 0 }}>
          <XAxis dataKey="dia" tick={{ fontSize: 11, fill: "var(--f-tinta2)" }} axisLine={false} tickLine={false} />
          <YAxis hide domain={[0, "dataMax + 1"]} />
          <Tooltip cursor={{ fill: "var(--f-fondo-embed)" }} content={<ContenidoTooltip formato={formato} />} />
          <ReferenceLine
            y={promedio}
            stroke={t.alerta}
            strokeDasharray="4 4"
            label={{ value: "prom", position: "insideTopRight", fontSize: 10, fill: t.alerta }}
          />
          <Bar dataKey="valor" radius={[6, 6, 3, 3]} maxBarSize={34}>
            {data.map((d, i) => (
              <Cell key={i} fill={t.acento} fillOpacity={d.hoy ? 1 : 0.4} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// ── Series en el tiempo (área | línea | barras) ─────────────────────

export function GraficaSerie({
  serie,
  estilo = "area",
  color,
  altura = "h-52",
  formato,
  dominio,
  aria,
}: {
  serie: PuntoSerie[];
  estilo?: EstiloGrafica;
  color?: string;
  altura?: string;
  formato?: (v: number) => string;
  dominio?: [number, number];
  aria: string;
}) {
  const t = useTokens();
  const trazo = color ?? t.acento;
  const data = serie.map((p) => ({ ...p, etiqueta: fechaCorta(p.fecha) }));
  const paso = Math.max(1, Math.ceil(data.length / 6));
  const dom = dominio ?? (["auto", "auto"] as const);

  return (
    <div className={cn("w-full", altura)} role="img" aria-label={aria}>
      <ResponsiveContainer width="100%" height="100%">
        {estilo === "linea" ? (
          <LineChart data={data} margin={{ top: 8, right: 14, left: 14, bottom: 0 }}>
            <CartesianGrid stroke="var(--f-chart-grid)" vertical={false} />
            <XAxis dataKey="etiqueta" tickFormatter={sinDia} tick={{ fontSize: 10, fill: "var(--f-tinta2)" }} axisLine={false} tickLine={false} interval={paso - 1} />
            <YAxis hide domain={dom} />
            <Tooltip content={<ContenidoTooltip formato={formato} />} />
            <Line type="monotone" dataKey="valor" stroke={trazo} strokeWidth={2.5} dot={false} activeDot={{ r: 4, fill: trazo }} />
          </LineChart>
        ) : estilo === "barras" ? (
          <BarChart data={data} margin={{ top: 8, right: 14, left: 14, bottom: 0 }}>
            <CartesianGrid stroke="var(--f-chart-grid)" vertical={false} />
            <XAxis dataKey="etiqueta" tickFormatter={sinDia} tick={{ fontSize: 10, fill: "var(--f-tinta2)" }} axisLine={false} tickLine={false} interval={paso - 1} />
            <YAxis hide domain={dom} />
            <Tooltip cursor={{ fill: "var(--f-fondo-embed)" }} content={<ContenidoTooltip formato={formato} />} />
            <Bar dataKey="valor" fill={trazo} fillOpacity={0.55} radius={[4, 4, 2, 2]} maxBarSize={16} />
          </BarChart>
        ) : (
          <AreaChart data={data} margin={{ top: 8, right: 14, left: 14, bottom: 0 }}>
            <defs>
              <linearGradient id="grad-serie" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={trazo} stopOpacity={0.4} />
                <stop offset="100%" stopColor={trazo} stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="var(--f-chart-grid)" vertical={false} />
            <XAxis dataKey="etiqueta" tickFormatter={sinDia} tick={{ fontSize: 10, fill: "var(--f-tinta2)" }} axisLine={false} tickLine={false} interval={paso - 1} />
            <YAxis hide domain={dom} />
            <Tooltip content={<ContenidoTooltip formato={formato} />} />
            <Area type="monotone" dataKey="valor" stroke={trazo} strokeWidth={2.5} fill="url(#grad-serie)" activeDot={{ r: 5, fill: trazo, stroke: t.bg, strokeWidth: 2 }} />
          </AreaChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}

// ── Cumplimiento por hábito (dona | barras) ─────────────────────────

export interface DatoDona {
  nombre: string;
  valor: number;
  color: string;
}

export function GraficaPorHabito({
  datos,
  estilo = "dona",
}: {
  datos: DatoDona[];
  estilo?: EstiloGrafica;
}) {
  const t = useTokens();
  const total = datos.reduce((a, b) => a + b.valor, 0);
  const promedio = datos.length > 0 ? Math.round(total / datos.length) : 0;

  if (estilo === "barras") {
    return (
      <div
        className="scrollbar-fina flex max-h-44 w-full flex-col justify-center gap-2 overflow-y-auto pr-1"
        role="img"
        aria-label="Cumplimiento por hábito en barras"
      >
        {datos.map((d) => (
          <div key={d.nombre} className="flex items-center gap-2.5">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: d.color }} aria-hidden />
            <span className="w-24 shrink-0 truncate text-xs font-semibold text-[var(--f-tinta)]">{d.nombre}</span>
            <div
              className="h-2.5 min-w-0 flex-1 overflow-hidden rounded-full"
              style={{ background: "var(--f-fondo-embed)" }}
              role="progressbar"
              aria-label={`${d.nombre}: ${Math.round(d.valor)} %`}
              aria-valuenow={Math.round(d.valor)}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <motion.div
                className="h-full rounded-full"
                style={{ background: d.color }}
                initial={{ width: 0 }}
                animate={{ width: `${Math.min(100, d.valor)}%` }}
                transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
              />
            </div>
            <span className="cifras w-9 shrink-0 text-right text-xs font-bold text-[var(--f-tinta2)]">{Math.round(d.valor)}%</span>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="relative h-44 w-full" role="img" aria-label="Cumplimiento por hábito">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Tooltip content={<ContenidoTooltip formato={(v) => `${Math.round(v)} %`} />} />
          <Pie data={datos} dataKey="valor" nameKey="nombre" innerRadius="62%" outerRadius="88%" paddingAngle={3} stroke="none">
            {datos.map((d, i) => (
              <Cell key={i} fill={d.color} fillOpacity={d.valor >= 60 ? 0.95 : 0.55} />
            ))}
          </Pie>
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="cifras fuente-titulo text-2xl font-bold" style={{ color: t.tinta }}>
          {promedio}%
        </span>
        <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--f-tinta2)]">promedio</span>
      </div>
    </div>
  );
}
