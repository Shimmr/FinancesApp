"use client";

import { useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronDown, Lock, Palette } from "lucide-react";
import { FOCUS_RING, GlassCard, IconoTinta } from "./ui";

// ── Temas de ejemplo (3 colores coherentes cada uno) ─────────────────────────

const TEMAS: { id: string; nombre: string; colores: string[] }[] = [
  { id: "cristal", nombre: "Cristal Océano Profundo", colores: ["#05080d", "#22d3ee", "#0e7490"] },
  { id: "nocturno", nombre: "Nocturno", colores: ["#0b0b10", "#c4b5fd", "#9b816c"] },
  { id: "bosque", nombre: "Bosque", colores: ["#0a140d", "#4ade80", "#a3e635"] },
  { id: "oceano", nombre: "Océano", colores: ["#04121f", "#38bdf8", "#0e7490"] },
  { id: "atardecer", nombre: "Atardecer", colores: ["#160a05", "#fb923c", "#fbbf24"] },
  { id: "lavanda", nombre: "Lavanda", colores: ["#110d1a", "#a78bfa", "#ddd6fe"] },
  { id: "rosa", nombre: "Rosa", colores: ["#170a10", "#f472b6", "#fda4af"] },
  { id: "grafito", nombre: "Grafito", colores: ["#0d0f12", "#9ca3af", "#e5e7eb"] },
  { id: "menta", nombre: "Menta Polar", colores: ["#061410", "#2dd4bf", "#99f6e4"] },
  { id: "ambar", nombre: "Ámbar Volcán", colores: ["#120c05", "#f59e0b", "#fde68a"] },
  { id: "cerezo", nombre: "Cerezo Nocturno", colores: ["#140711", "#fb7185", "#f9a8d4"] },
];

const SWATCHES: { rotulo: string; hex: string }[] = [
  { rotulo: "Fondo", hex: "#05080d" },
  { rotulo: "Acento", hex: "#22d3ee" },
  { rotulo: "Ingreso", hex: "#34d399" },
  { rotulo: "Gasto", hex: "#fb7185" },
];

// ── Mini-preview del tema activo (rectángulo negro + 2 tarjetitas de cristal)

function VistaPreviaTema() {
  return (
    <div
      aria-hidden="true"
      className="relative h-28 w-full shrink-0 overflow-hidden rounded-xl border border-white/10 sm:w-52"
      style={{ background: "#05080d" }}
    >
      <div
        className="absolute -left-6 -top-8 h-24 w-24 rounded-full blur-2xl"
        style={{ background: "radial-gradient(circle, rgba(34,211,238,0.35), transparent 70%)" }}
      />
      <div
        className="absolute -bottom-10 -right-4 h-24 w-24 rounded-full blur-2xl"
        style={{ background: "radial-gradient(circle, rgba(45,212,191,0.25), transparent 70%)" }}
      />
      <div className="absolute left-4 top-4 h-9 w-28 rounded-lg border border-white/15 bg-white/[0.07]" />
      <div className="absolute left-4 top-[2.9rem] h-6 w-20 rounded-lg border border-white/10 bg-white/[0.05]" />
      <div className="absolute right-4 top-4 h-2 w-10 rounded-full bg-cyan-400/70" />
      <div className="absolute bottom-4 right-4 h-1.5 w-14 overflow-hidden rounded-full bg-white/10">
        <div className="h-full w-2/3 rounded-full bg-cyan-400/80" />
      </div>
    </div>
  );
}

// ── Pestaña Ajustes → Apariencia ─────────────────────────────────────────────

export function Ajustes() {
  const [tema, setTema] = useState("cristal");
  const [densidad, setDensidad] = useState<"compacta" | "aireada">("aireada");
  const [fuente, setFuente] = useState("Inter");
  const [bordes, setBordes] = useState(15);
  const [avisoGuardado, setAvisoGuardado] = useState(false);
  const refConstructor = useRef<HTMLDivElement>(null);

  const irAlConstructor = () =>
    refConstructor.current?.scrollIntoView({ behavior: "smooth", block: "start" });

  const guardar = () => {
    setAvisoGuardado(true);
    window.setTimeout(() => setAvisoGuardado(false), 2600);
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs text-slate-500">
          Ajustes · <span className="text-slate-300">Apariencia</span>
        </p>
        <h1 className="mt-1.5 text-xl font-semibold tracking-tight text-slate-100">Apariencia</h1>
        <p className="mt-1 text-sm text-slate-400">22 temas y tu propio constructor.</p>
      </div>

      {/* Tema activo */}
      <GlassCard tono="petrol" className="p-5" hover={false}>
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-slate-100">Cristal Océano Profundo</h2>
              <span className="rounded-full border border-cyan-400/40 bg-cyan-400/10 px-2.5 py-0.5 text-[10px] font-medium text-cyan-200">
                Predeterminado · en uso
              </span>
            </div>
            <p className="mt-2 max-w-md text-[13px] leading-relaxed text-slate-400">
              Negro casi AMOLED con resplandores de azul petróleo, tarjetas de cristal y acentos
              cian profundo.
            </p>
            <div className="mt-3 flex items-center gap-2">
              {["#05080d", "#22d3ee", "#0e7490"].map((c) => (
                <span
                  key={c}
                  className="h-4 w-4 rounded-full border border-white/15"
                  style={{ background: c }}
                />
              ))}
            </div>
          </div>
          <VistaPreviaTema />
        </div>
      </GlassCard>

      {/* Galería de temas */}
      <section aria-label="Galería de temas" className="space-y-4">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-100">Temas</h2>
          <span className="text-[11px] text-slate-500">11 de 22</span>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {TEMAS.map((t) => {
            const activo = tema === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTema(t.id)}
                aria-pressed={activo}
                className={`flex min-h-[44px] flex-col gap-2.5 rounded-xl border p-3 text-left transition-all duration-200 ${FOCUS_RING} ${
                  activo
                    ? "border-cyan-400/50 bg-cyan-400/[0.06] shadow-[0_0_18px_rgba(34,211,238,0.12)]"
                    : "border-white/10 bg-white/[0.03] hover:border-white/20"
                }`}
              >
                <span className="flex h-4 items-center gap-1.5">
                  {t.colores.map((c) => (
                    <span
                      key={c}
                      className="h-4 w-4 rounded-full border border-white/15"
                      style={{ background: c }}
                    />
                  ))}
                  {activo ? (
                    <span className="ml-auto flex h-4 w-4 items-center justify-center rounded-full bg-cyan-500">
                      <Check className="h-2.5 w-2.5 text-[#05080d]" strokeWidth={3} />
                    </span>
                  ) : null}
                </span>
                <span className="text-xs font-medium text-slate-200">{t.nombre}</span>
              </button>
            );
          })}

          {/* + 11 temas más */}
          <div className="flex min-h-[44px] flex-col gap-2.5 rounded-xl border border-dashed border-white/15 bg-white/[0.02] p-3">
            <span className="flex h-4 items-center gap-1.5">
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className="h-4 w-4 rounded-full border border-dashed border-white/20"
                />
              ))}
            </span>
            <span className="text-xs font-medium text-slate-300">+ 11 temas más</span>
          </div>

          {/* Constructor (destacada) */}
          <button
            type="button"
            onClick={irAlConstructor}
            className={`flex min-h-[44px] flex-col gap-2.5 rounded-xl border border-cyan-400/30 bg-cyan-400/[0.05] p-3 text-left transition-all duration-200 hover:border-cyan-400/50 hover:shadow-[0_0_18px_rgba(34,211,238,0.12)] ${FOCUS_RING}`}
          >
            <span className="flex h-4 items-center">
              <Palette className="h-4 w-4 text-cyan-300" />
            </span>
            <span className="text-xs font-medium text-slate-200">
              Constructor <span className="font-normal text-slate-500">· crea el tuyo</span>
            </span>
          </button>
        </div>
      </section>

      {/* Constructor de tema */}
      <div ref={refConstructor} className="scroll-mt-24">
        <GlassCard className="p-5" hover={false}>
          <div className="flex items-center gap-3">
            <IconoTinta tono="cyan">
              <Palette className="h-5 w-5" />
            </IconoTinta>
            <div>
              <h2 className="text-base font-semibold text-slate-100">Constructor de tema</h2>
              <p className="text-xs text-slate-500">Colores, cristal, bordes, densidad y fuente</p>
            </div>
          </div>

          <div className="mt-6 grid gap-x-10 gap-y-8 md:grid-cols-2">
            <div className="space-y-7">
              {/* Colores */}
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Colores
                </p>
                <div className="mt-3 grid grid-cols-4 gap-3">
                  {SWATCHES.map((s) => (
                    <button
                      key={s.rotulo}
                      type="button"
                      className={`flex min-h-[44px] flex-col items-center gap-1.5 rounded-xl py-2 transition-colors duration-200 hover:bg-white/[0.03] ${FOCUS_RING}`}
                      aria-label={`Color ${s.rotulo}: ${s.hex}`}
                    >
                      <span
                        className="h-9 w-9 rounded-full border border-white/20"
                        style={{ background: s.hex }}
                      />
                      <span className="text-[10px] text-slate-400">{s.rotulo}</span>
                      <span className="text-[9px] tabular-nums text-slate-600">{s.hex}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Cristal (bloqueado a 70%) */}
              <div>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Cristal
                  </p>
                  <span className="flex items-center gap-1 text-[10px] text-slate-500">
                    <Lock className="h-3 w-3" />
                    70% · bloqueado en la vista previa
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={70}
                  disabled
                  aria-label="Cristal"
                  className="mt-1 h-11 w-full cursor-not-allowed accent-cyan-400 opacity-60"
                />
              </div>

              {/* Bordes */}
              <div>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Bordes
                  </p>
                  <span className="text-[10px] tabular-nums text-slate-500">{bordes}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={bordes}
                  onChange={(e) => setBordes(Number(e.target.value))}
                  aria-label="Bordes"
                  className="mt-1 h-11 w-full cursor-pointer accent-cyan-400"
                />
              </div>
            </div>

            <div className="space-y-7">
              {/* Densidad */}
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Densidad
                </p>
                <div
                  role="radiogroup"
                  aria-label="Densidad"
                  className="mt-3 grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-white/[0.03] p-1"
                >
                  {(["compacta", "aireada"] as const).map((d) => (
                    <button
                      key={d}
                      type="button"
                      role="radio"
                      aria-checked={densidad === d}
                      onClick={() => setDensidad(d)}
                      className={`h-10 rounded-lg text-xs font-medium capitalize transition-all duration-200 ${FOCUS_RING} ${
                        densidad === d
                          ? "bg-cyan-500/15 text-cyan-200 shadow-[inset_0_0_0_1px_rgba(34,211,238,0.4)]"
                          : "text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>

              {/* Fuente */}
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Fuente
                </p>
                <div className="relative mt-3">
                  <select
                    value={fuente}
                    onChange={(e) => setFuente(e.target.value)}
                    aria-label="Fuente"
                    className={`h-11 w-full appearance-none rounded-xl border border-white/10 bg-white/[0.03] px-3 pr-9 text-sm text-slate-200 transition-colors duration-200 hover:border-white/20 ${FOCUS_RING}`}
                  >
                    <option className="bg-[#0a0f16]">Inter</option>
                    <option className="bg-[#0a0f16]">Nunito</option>
                    <option className="bg-[#0a0f16]">JetBrains Mono</option>
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                </div>
              </div>

              {/* Guardar */}
              <div className="pt-1">
                <button
                  type="button"
                  onClick={guardar}
                  className={`h-11 w-full rounded-xl bg-cyan-600 text-sm font-semibold text-white shadow-[0_0_18px_rgba(34,211,238,0.18)] transition-all duration-200 hover:bg-cyan-500 ${FOCUS_RING}`}
                >
                  Guardar tema
                </button>
                <AnimatePresence>
                  {avisoGuardado ? (
                    <motion.p
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="mt-2 text-center text-[11px] text-slate-500"
                    >
                      En la vista previa de diseño no se guarda nada.
                    </motion.p>
                  ) : null}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
