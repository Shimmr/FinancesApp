"use client";

import { useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  Dumbbell,
  Egg,
  Info,
  Moon,
  Scale,
  Sparkles,
} from "lucide-react";
import { FECHA_HOY, LETRAS_DIAS } from "./data";
import { ChipsLapso, FOCUS_RING, GlassCard, IconoTinta } from "./ui";

// ── Anillo de progreso «3/5 hoy» ─────────────────────────────────────────────

function AnilloHoy({ hechos, total }: { hechos: number; total: number }) {
  const radio = 30;
  const perimetro = 2 * Math.PI * radio;
  const fraccion = total > 0 ? hechos / total : 0;
  return (
    <div
      className="relative h-[76px] w-[76px] shrink-0"
      role="img"
      aria-label={`Hábitos de hoy: ${hechos} de ${total}`}
    >
      <svg viewBox="0 0 76 76" className="h-full w-full -rotate-90">
        <circle cx="38" cy="38" r={radio} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="6" />
        <motion.circle
          cx="38"
          cy="38"
          r={radio}
          fill="none"
          stroke="#22d3ee"
          strokeWidth="6"
          strokeLinecap="round"
          initial={{ strokeDashoffset: perimetro }}
          animate={{ strokeDashoffset: perimetro * (1 - fraccion) }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          style={{
            strokeDasharray: perimetro,
            filter: "drop-shadow(0 0 6px rgba(34,211,238,0.45))",
          }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-sm font-semibold tabular-nums text-slate-100">
          {hechos}/{total}
        </span>
        <span className="text-[9px] uppercase tracking-wider text-slate-500">hoy</span>
      </div>
    </div>
  );
}

// ── Matriz de la semana (7 puntitos) ─────────────────────────────────────────

function MatrizSemana() {
  const hoy = 1; // martes
  const hechos = [true, true, false, false, false, false, false];
  return (
    <GlassCard
      className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-4"
      hover={false}
    >
      <div className="flex items-center gap-4 sm:gap-5">
        {LETRAS_DIAS.map((letra, i) => (
          <div key={i} className="flex flex-col items-center gap-1.5">
            <span
              className={`h-3 w-3 rounded-full transition-all duration-200 ${
                hechos[i]
                  ? "bg-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.4)]"
                  : "border border-white/20 bg-transparent"
              } ${
                i === hoy
                  ? "ring-2 ring-cyan-400/40 ring-offset-2 ring-offset-[#05080d]"
                  : ""
              }`}
            />
            <span className={`text-[10px] ${i === hoy ? "text-cyan-300" : "text-slate-500"}`}>
              {letra}
            </span>
          </div>
        ))}
      </div>
      <div className="flex items-center gap-3 text-[10px] text-slate-500">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-cyan-400" />
          hecho
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full border border-white/25" />
          pendiente
        </span>
      </div>
    </GlassCard>
  );
}

// ── Círculo de check (44 px de área táctil) ──────────────────────────────────

function BotonCheck({
  hecho,
  apagado,
  onToggle,
  etiqueta,
}: {
  hecho: boolean;
  apagado: boolean;
  onToggle: () => void;
  etiqueta: string;
}) {
  return (
    <button
      type="button"
      onClick={apagado ? undefined : onToggle}
      disabled={apagado}
      aria-pressed={apagado ? undefined : hecho}
      aria-label={`${etiqueta}: ${apagado ? "no toca hoy" : hecho ? "hecho" : "pendiente"}`}
      className={`group flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${
        apagado ? "cursor-not-allowed" : ""
      } ${FOCUS_RING}`}
    >
      <span
        className={`flex h-7 w-7 items-center justify-center rounded-full border transition-all duration-200 ${
          hecho
            ? "border-cyan-400/60 bg-cyan-600 shadow-[0_0_28px_rgba(34,211,238,0.14)]"
            : apagado
              ? "border-white/15 bg-transparent"
              : "border-white/25 bg-white/[0.03] group-hover:border-cyan-400/50"
        }`}
      >
        {hecho ? <Check className="h-4 w-4 text-white" strokeWidth={3} /> : null}
      </span>
    </button>
  );
}

// ── Rutina de calistenia (se despliega bajo «Entrenar») ─────────────────────

const PASOS_RUTINA: { nombre: string; detalle: string; nota?: string }[] = [
  { nombre: "Calentamiento", detalle: "5 min" },
  { nombre: "Flexiones", detalle: "4×8–12" },
  { nombre: "Remo con mochila", detalle: "4×10", nota: "apoyo: cama o tablas" },
  { nombre: "Zancadas", detalle: "4×10 / pierna" },
  { nombre: "Plancha", detalle: "3×40 s" },
];

function RutinaEntreno() {
  return (
    <motion.div
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.2 }}
      className="mt-4"
    >
      <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Rutina · ~40 min
          </p>
          <span className="rounded-full border border-cyan-400/30 bg-cyan-400/10 px-2 py-0.5 text-[10px] font-medium text-cyan-300">
            completada hoy
          </span>
        </div>
        <ul className="mt-3 space-y-2.5">
          {PASOS_RUTINA.map((p) => (
            <li key={p.nombre} className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-cyan-400/50 bg-cyan-500/15">
                <Check className="h-3 w-3 text-cyan-300" strokeWidth={3} />
              </span>
              <span className="text-sm text-slate-200">{p.nombre}</span>
              <span className="ml-auto text-xs tabular-nums text-slate-500">{p.detalle}</span>
              {p.nota ? (
                <span className="basis-full pl-8 text-[11px] italic text-slate-500">{p.nota}</span>
              ) : null}
            </li>
          ))}
        </ul>

        <div className="mt-4 border-t border-white/5 pt-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Escalera de progresión
          </p>
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <span className="flex h-8 items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-3 text-xs text-slate-500">
              <Check className="h-3 w-3" />
              Rodillas
            </span>
            <ChevronRight className="h-3.5 w-3.5 text-slate-600" />
            <span className="flex h-8 items-center gap-1.5 rounded-full border border-cyan-400/50 bg-cyan-400/10 px-3 text-xs font-medium text-cyan-200 shadow-[0_0_18px_rgba(34,211,238,0.15)]">
              Inclinadas
              <span className="text-[9px] font-normal text-cyan-300/80">actual</span>
            </span>
            <ChevronRight className="h-3.5 w-3.5 text-slate-600" />
            <span className="flex h-8 items-center rounded-full border border-white/15 px-3 text-xs text-slate-400">
              Completas
            </span>
          </div>
          <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-500">
            <Info className="mt-px h-3.5 w-3.5 shrink-0" />
            Dominadas: solo test cuando haya barra.
          </p>
        </div>
      </div>
    </motion.div>
  );
}

// ── Pestaña Hábitos ──────────────────────────────────────────────────────────

type HabitoId = "entrenar" | "dormir" | "merienda" | "leer" | "pesar";

const HABITOS: {
  id: HabitoId;
  nombre: string;
  icono: ReactNode;
  borde: string;
  insignia?: string;
  mensaje: string;
}[] = [
  {
    id: "entrenar",
    nombre: "Entrenar — Calistenia",
    icono: <Dumbbell className="h-5 w-5" />,
    borde: "bg-cyan-400/70",
    mensaje: "Semana 2 de constancia: el remo con mochila ya te queda cómodo.",
  },
  {
    id: "dormir",
    nombre: "Dormir 8 h",
    icono: <Moon className="h-5 w-5" />,
    borde: "bg-violet-400/60",
    mensaje: "Apaga el celular 30 min antes y el sueño llega solo.",
  },
  {
    id: "merienda",
    nombre: "Merienda con proteína",
    icono: <Egg className="h-5 w-5" />,
    borde: "bg-emerald-400/60",
    insignia: "días de entreno",
    mensaje: "Huevo o yogur tras entrenar: la recuperación empieza en la cocina.",
  },
  {
    id: "leer",
    nombre: "Leer 20 min",
    icono: <BookOpen className="h-5 w-5" />,
    borde: "bg-amber-400/60",
    mensaje: "Diez páginas bastan para no perder la racha de 12 días.",
  },
  {
    id: "pesar",
    nombre: "Pesar",
    icono: <Scale className="h-5 w-5" />,
    borde: "bg-slate-500/50",
    insignia: "domingos",
    mensaje: "El domingo se pesa; entre semana el número solo asusta.",
  },
];

export function Habitos() {
  const [marcados, setMarcados] = useState<Record<HabitoId, boolean>>({
    entrenar: true,
    dormir: true,
    merienda: true,
    leer: false,
    pesar: false,
  });
  const [rutinaAbierta, setRutinaAbierta] = useState(true);

  const hechos = HABITOS.filter((h) => marcados[h.id]).length;

  const alternar = (id: HabitoId) =>
    setMarcados((prev) => ({ ...prev, [id]: !prev[id] }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-4 sm:gap-5">
        <AnilloHoy hechos={hechos} total={HABITOS.length} />
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight text-slate-100">{FECHA_HOY}</h1>
          <p className="mt-1 text-xs text-slate-500">Racha más larga: 12 días</p>
        </div>
        <div className="ml-auto">
          <ChipsLapso inicial="Hoy" />
        </div>
      </div>

      <MatrizSemana />

      <section aria-label="Hábitos del día" className="space-y-3">
        {HABITOS.map((hab) => {
          const apagado = hab.id === "pesar";
          const hecho = marcados[hab.id];
          const expandible = hab.id === "entrenar";
          return (
            <GlassCard key={hab.id} className="relative overflow-hidden p-4 sm:p-5" hover={false}>
              <span
                aria-hidden="true"
                className={`absolute bottom-4 left-0 top-4 w-[3px] rounded-full ${hab.borde}`}
              />
              <div className="flex items-start gap-3.5">
                <BotonCheck
                  hecho={hecho}
                  apagado={apagado}
                  onToggle={() => alternar(hab.id)}
                  etiqueta={hab.nombre}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-medium text-slate-100">{hab.nombre}</h3>
                    <span className="text-slate-600">{hab.icono}</span>
                    {hab.insignia ? (
                      <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] text-slate-400">
                        {hab.insignia}
                      </span>
                    ) : null}
                    {apagado ? (
                      <span className="rounded-full border border-white/10 px-2 py-0.5 text-[10px] text-slate-500">
                        no toca hoy
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 text-[13px] italic leading-relaxed text-slate-400">
                    {hab.mensaje}
                  </p>

                  {hab.id === "leer" ? (
                    <div className="mt-3 max-w-xs">
                      <div className="flex items-baseline justify-between text-[11px]">
                        <span className="text-slate-500">progreso de hoy</span>
                        <span className="tabular-nums text-slate-400">10/20 min</span>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                        <div className="h-full w-1/2 rounded-full bg-gradient-to-r from-cyan-600 to-cyan-400" />
                      </div>
                    </div>
                  ) : null}

                  <AnimatePresence initial={false}>
                    {expandible && rutinaAbierta ? <RutinaEntreno /> : null}
                  </AnimatePresence>
                </div>

                {expandible ? (
                  <button
                    type="button"
                    onClick={() => setRutinaAbierta((v) => !v)}
                    aria-expanded={rutinaAbierta}
                    aria-controls="rutina-entrenar"
                    aria-label={rutinaAbierta ? "Ocultar rutina" : "Ver rutina"}
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-slate-500 transition-colors duration-200 hover:text-slate-200 ${FOCUS_RING}`}
                  >
                    <ChevronDown
                      className={`h-5 w-5 transition-transform duration-200 ${
                        rutinaAbierta ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                ) : null}
              </div>
            </GlassCard>
          );
        })}
      </section>

      <GlassCard tono="petrol" className="p-5" hover={false}>
        <div className="flex items-start gap-3.5">
          <IconoTinta tono="cyan">
            <Sparkles className="h-5 w-5" />
          </IconoTinta>
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-semibold text-slate-100">Resumen del día</h2>
            <p className="mt-1.5 text-[13px] leading-relaxed text-slate-300">
              Buen día: <span className="font-semibold text-cyan-300">3 de 5 hábitos</span> al 60%
              de la tarde. Completa la lectura antes de las 10 p.m. y cierras la
              semana en 4/5. Gasto de hoy:{" "}
              <span className="font-semibold tabular-nums text-slate-100">$ 31.200</span>, dentro de
              lo normal.
            </p>
            <span className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[10px] text-slate-400">
              <Sparkles className="h-3 w-3 text-cyan-300" />
              Resumen semanal con IA · domingo 9 p.m.
            </span>
          </div>
        </div>
      </GlassCard>
    </div>
  );
}
