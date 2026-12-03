// Sección Hábitos: vista Hoy (lista, rutina, nota, resumen del día)
// y vista Historial (gráficas, logros, resumen semanal con reglas).

"use client";

import { useMemo, useState } from "react";
import { addDays, subDays, eachDayOfInterval } from "date-fns";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Flame,
  Minus,
  NotebookPen,
  Pencil,
  Plus,
  Sparkles,
} from "lucide-react";
import { useApp } from "@/store/app";
import {
  cumplimientoHabito,
  cumplimientoPorDia,
  estadoPresupuestos,
  progresoDia,
  rachaHabito,
  rendimientoDiaSemana,
  vecesEnSemana,
  valorDia,
  inicioLapso,
} from "@/lib/calculos";
import { resumenDelDia } from "@/lib/reglas";
import type { Habito, HabitoLog, Rutina } from "@/lib/tipos";
import { DIAS_CORTOS, fechaCorta, isoHoy, lunesDe } from "@/lib/formato";
import { Anillo, Barra, Chip, GlassCard, IconoHabito, TituloSeccion, Vacio, useTokens } from "./ui-compartido";
import { GraficaDiaSemana, GraficaPorHabito, GraficaSerie, OPCIONES_DIA, OPCIONES_POR_HABITO, OPCIONES_SERIE, SelectorEstilo } from "./graficos";
import { AsesorIA } from "./asesor-ia";
import { GRAFICAS_DEFECTO } from "@/lib/tipos";
import { EditorHabito, EditorRutina } from "./habitos-editor";
import { cn } from "@/lib/utils";

const LAPSOS_HIST = [7, 30, 90, 365];

export function SeccionHabitos() {
  const [vista, setVista] = useState<"hoy" | "historial">("hoy");
  const [editorAbierto, setEditorAbierto] = useState(false);
  const [habitoEditar, setHabitoEditar] = useState<Habito | undefined>(undefined);
  const [rutinaAbierta, setRutinaAbierta] = useState(false);
  const [dispararCoach, setDispararCoach] = useState(false);

  return (
    <div className="flex flex-col gap-4">
      <TituloSeccion
        derecha={
          <button
            type="button"
            onClick={() => {
              setHabitoEditar(undefined);
              setEditorAbierto(true);
            }}
            className="flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-bold text-[#05141c]"
            style={{ background: "var(--f-acento)" }}
          >
            <Plus className="h-4 w-4" aria-hidden /> Nuevo hábito
          </button>
        }
      >
        Hábitos
      </TituloSeccion>

      <div role="tablist" aria-label="Vistas de hábitos" className="grid w-full max-w-xs grid-cols-2 gap-1 rounded-full p-1" style={{ background: "var(--f-fondo-embed)" }}>
        {(["hoy", "historial"] as const).map((v) => (
          <button
            key={v}
            role="tab"
            aria-selected={vista === v}
            onClick={() => setVista(v)}
            className={cn(
              "min-h-11 rounded-full text-sm font-bold capitalize transition-all",
              vista === v ? "text-[#05141c]" : "text-[var(--f-tinta2)]"
            )}
            style={vista === v ? { background: "var(--f-acento)" } : undefined}
          >
            {v === "hoy" ? "Hoy" : "Historial"}
          </button>
        ))}
      </div>

      {vista === "hoy" ? (
        <VistaHoy
          onEditar={(h) => {
            setHabitoEditar(h);
            setEditorAbierto(true);
          }}
          onEditarRutina={() => setRutinaAbierta(true)}
          onPedirRutinaIA={() => {
            setDispararCoach(true);
            setVista("historial");
          }}
        />
      ) : (
        <VistaHistorial dispararCoach={dispararCoach} alAnalizar={() => setDispararCoach(false)} />
      )}

      <EditorHabito abierto={editorAbierto} onCerrar={() => setEditorAbierto(false)} habito={habitoEditar} />
      <EditorRutina abierto={rutinaAbierta} onCerrar={() => setRutinaAbierta(false)} />
    </div>
  );
}

// ── VISTA HOY ───────────────────────────────────────────────────────

function VistaHoy({
  onEditar,
  onEditarRutina,
  onPedirRutinaIA,
}: {
  onEditar: (h: Habito) => void;
  onEditarRutina: () => void;
  onPedirRutinaIA: () => void;
}) {
  const t = useTokens();
  const habitos = useApp((s) => s.habitos);
  const logs = useApp((s) => s.habitosLogs);
  const movimientos = useApp((s) => s.movimientos);
  const categorias = useApp((s) => s.categorias);
  const presupuestos = useApp((s) => s.presupuestos);
  const metas = useApp((s) => s.metas);
  const notasDiarias = useApp((s) => s.notasDiarias);
  const rutina = useApp((s) => s.rutina);
  const rutinaHecha = useApp((s) => s.rutinaHecha);
  const setNotaDiaria = useApp((s) => s.setNotaDiaria);

  const hoyISO = isoHoy(new Date());
  const activos = habitos.filter((h) => !h.archivado);
  const progreso = useMemo(() => progresoDia(activos, logs), [activos, logs]);
  const pctDia = progreso.programados > 0 ? (progreso.hechos / progreso.programados) * 100 : 0;

  const habitoRutina = activos.find((h) => h.id === "entrenar" || /entren/i.test(h.nombre));
  const [expandido, setExpandido] = useState<string | null>(habitoRutina?.id ?? null);

  // Resumen del día (motor de reglas).
  const textoDia = useMemo(() => {
    const hoy = new Date();
    const dow = (hoy.getDay() + 6) % 7;
    const hechos: string[] = [];
    const pendientes: string[] = [];
    for (const h of activos) {
      if (!h.dias[dow]) continue;
      const obj = h.tipo === "cantidad" ? (h.objetivo ?? 1) : 1;
      const v = valorDia(h.id, hoyISO, logs);
      if (v >= obj) hechos.push(h.nombre);
      else if (h.tipo === "veces") pendientes.push(h.nombre);
      else pendientes.push(h.nombre);
    }
    const mesIni = isoHoy(inicioLapso("mes"));
    const gastosMes = movimientos.filter((m) => m.tipo === "gasto" && m.fecha >= mesIni);
    const totalMes = gastosMes.reduce((a, m) => a + m.monto, 0);
    const dia = hoy.getDate();
    const gastoHoy = movimientos
      .filter((m) => m.tipo === "gasto" && m.fecha === hoyISO)
      .reduce((a, m) => a + m.monto, 0);
    const promedio = totalMes / Math.max(1, dia);
    const filas = estadoPresupuestos(categorias, presupuestos, movimientos);
    const excedido = filas.find((f) => f.estado === "excedido");
    const proximo = filas.filter((f) => f.estado !== "excedido").sort((a, b) => b.pct - a.pct)[0];
    const lector = activos.find((h) => /leer/i.test(h.nombre));
    const rachaLectura = lector ? rachaHabito(lector, logs) : 0;
    return resumenDelDia({
      habitosHechos: hechos,
      habitosPendientes: pendientes,
      gastoHoy,
      gastoPromedioDiario: promedio,
      presupuestoProximo: proximo ? { nombre: proximo.categoria.nombre, pct: proximo.pct } : undefined,
      presupuestoExcedido: excedido ? { nombre: excedido.categoria.nombre, exceso: excedido.exceso } : undefined,
      rachaLectura,
    });
  }, [activos, logs, movimientos, categorias, presupuestos, hoyISO]);

  if (activos.length === 0) {
    return (
      <Vacio
        titulo="Sin hábitos todavía"
        texto="Empieza con uno pequeño: 20 minutos de lectura, 8 horas de sueño o tu rutina de entreno. Toca «Nuevo hábito» y en un minuto lo tienes."
        icono={<Flame className="h-7 w-7" aria-hidden />}
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Anillo del día */}
      <GlassCard className="flex items-center gap-5">
        <Anillo pct={pctDia} color={t.acento} size={92} grosor={9}>
          <span className="cifras fuente-titulo text-xl font-bold text-[var(--f-tinta)]">
            {progreso.hechos}/{progreso.programados}
          </span>
          <span className="text-[10px] font-bold uppercase tracking-wide text-[var(--f-tinta2)]">hoy</span>
        </Anillo>
        <div className="min-w-0 flex-1">
          <p className="fuente-titulo text-lg font-bold text-[var(--f-tinta)]">
            {progreso.hechos === progreso.programados && progreso.programados > 0
              ? "Día perfecto: todo cumplido"
              : `${progreso.programados - progreso.hechos} pendiente${progreso.programados - progreso.hechos === 1 ? "" : "s"} de ${progreso.programados}`}
          </p>
          <p className="text-sm text-[var(--f-tinta2)]">
            {activos.filter((h) => !h.dias[(new Date().getDay() + 6) % 7]).length} hábitos descansan hoy
            {metas.length > 0 ? ` · ${metas.length} meta${metas.length === 1 ? "" : "s"} en marcha` : ""}
          </p>
        </div>
      </GlassCard>

      {/* Lista de hábitos */}
      {activos.map((h) => (
        <FilaHabito
          key={h.id}
          h={h}
          logs={logs}
          onEditar={() => onEditar(h)}
          esRutina={h.id === habitoRutina?.id}
          expandido={expandido === h.id}
          onExpandir={() => setExpandido(expandido === h.id ? null : h.id)}
          rutina={rutina}
          rutinaHecha={rutinaHecha}
          onEditarRutina={onEditarRutina}
          onPedirRutinaIA={onPedirRutinaIA}
        />
      ))}

      {/* Nota diaria */}
      <GlassCard className="flex flex-col gap-2">
        <label htmlFor="nota-diaria" className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[var(--f-tinta2)]">
          <NotebookPen className="h-4 w-4" aria-hidden /> Nota del día
        </label>
        <textarea
          id="nota-diaria"
          rows={2}
          value={notasDiarias[hoyISO] ?? ""}
          onChange={(e) => setNotaDiaria(hoyISO, e.target.value)}
          placeholder="¿Cómo fue el día? Lo que anotas, lo recuerdas."
          className="rounded-[calc(var(--f-radio)*0.75)] border border-[color:var(--f-borde)] bg-[color:var(--f-fondo-embed)] p-3 text-sm text-[var(--f-tinta)] placeholder:text-[color:var(--f-tinta2)]/60 focus:border-[color:var(--f-acento)] focus:outline-none"
        />
      </GlassCard>

      {/* Resumen del día */}
      <GlassCard className="border-[color:var(--f-acento)]/50" style={{ boxShadow: "0 0 28px -14px var(--f-acento)" }}>
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-full" style={{ background: "var(--f-fondo-embed)", color: "var(--f-acento)" }}>
            <Sparkles className="h-4 w-4" aria-hidden />
          </span>
          <p className="fuente-titulo text-base font-bold text-[var(--f-tinta)]">Resumen del día</p>
        </div>
        <p aria-live="polite" className="mt-2 text-sm leading-relaxed text-[var(--f-tinta2)]">
          {textoDia}
        </p>
        <p className="mt-2 text-[11px] text-[var(--f-tinta2)]/70">
          Generado con reglas locales; en la app real: z.ai → modelo local → reglas.
        </p>
      </GlassCard>
    </div>
  );
}

// ── Fila de hábito ──────────────────────────────────────────────────

function pasoPorUnidad(unidad?: string): number {
  const u = (unidad ?? "").toLowerCase();
  if (u.includes("vaso")) return 1;
  if (u.includes("pág") || u.includes("pag")) return 5;
  return 5; // min y demás
}

function FilaHabito({
  h,
  logs,
  onEditar,
  esRutina,
  expandido,
  onExpandir,
  rutina,
  rutinaHecha,
  onEditarRutina,
  onPedirRutinaIA,
}: {
  h: Habito;
  logs: HabitoLog[];
  onEditar: () => void;
  esRutina: boolean;
  expandido: boolean;
  onExpandir: () => void;
  rutina: Rutina;
  rutinaHecha: Record<string, string[]>;
  onEditarRutina: () => void;
  onPedirRutinaIA: () => void;
}) {
  const alternarHabito = useApp((s) => s.alternarHabito);
  const fijarValorHabito = useApp((s) => s.fijarValorHabito);
  const marcarDiaHabito = useApp((s) => s.marcarDiaHabito);
  const alternarBloque = useApp((s) => s.alternarBloque);
  const actualizarRutina = useApp((s) => s.actualizarRutina);

  const hoy = new Date();
  const hoyISO = isoHoy(hoy);
  const dowHoy = (hoy.getDay() + 6) % 7;
  const programadoHoy = h.dias[dowHoy];
  const valor = valorDia(h.id, hoyISO, logs);
  const objetivo = h.tipo === "cantidad" ? (h.objetivo ?? 1) : 1;
  const hecho = valor >= objetivo;
  const enCurso = h.tipo === "cantidad" && valor > 0 && !hecho;
  const racha = useMemo(() => rachaHabito(h, logs), [h, logs]);
  const vecesSemana = h.tipo === "veces" ? vecesEnSemana(h, logs, lunesDe(hoy)) : 0;
  const paso = pasoPorUnidad(h.unidad);

  const diasSemana = useMemo(() => {
    const lunes = lunesDe(new Date(hoyISO + "T00:00:00"));
    return DIAS_CORTOS.map((d, i) => {
      const fecha = isoHoy(addDays(lunes, i));
      return { d, i, fecha, programado: h.dias[i], hecho: valorDia(h.id, fecha, logs) >= objetivo, futuro: fecha > hoyISO, hoy: fecha === hoyISO };
    });
  }, [h, logs, hoyISO, objetivo]);

  return (
    <GlassCard
      className="flex flex-col gap-3"
      style={{ borderLeft: `3px solid ${h.color}` }}
    >
      <div className="flex items-start gap-3">
        {/* Círculo de acción */}
        {h.tipo === "siono" ? (
          <button
            type="button"
            onClick={() => programadoHoy && alternarHabito(h.id)}
            disabled={!programadoHoy}
            aria-label={`${h.nombre}: ${hecho ? "hecho" : programadoHoy ? "pendiente" : "no toca hoy"}`}
            aria-pressed={hecho}
            title={programadoHoy ? "Toca para marcar" : "Hoy no toca"}
            className={cn(
              "flex h-12 w-12 shrink-0 items-center justify-center rounded-full transition-all duration-200",
              programadoHoy && "hover:scale-105 active:scale-95"
            )}
            style={{
              background: hecho ? h.color : "transparent",
              border: `2px solid ${hecho ? h.color : programadoHoy ? `${h.color}88` : "var(--f-borde)"}`,
              color: hecho ? "#06131a" : h.color,
              opacity: programadoHoy ? 1 : 0.45,
            }}
          >
            {hecho ? <Check className="h-6 w-6" strokeWidth={3} aria-hidden /> : <IconoHabito nombre={h.icono} className="h-5 w-5" />}
          </button>
        ) : (
          <span
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full"
            style={{ background: `${h.color}1f`, color: h.color, border: `2px solid ${h.color}55` }}
            aria-hidden
          >
            <IconoHabito nombre={h.icono} className="h-5 w-5" />
          </span>
        )}

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-bold text-[var(--f-tinta)]">{h.nombre}</p>
            {h.hora && <span className="cifras text-xs text-[var(--f-tinta2)]">{h.hora}</span>}
            {racha >= 2 && (
              <span
                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold"
                style={{ background: `${h.color}1f`, color: h.color }}
                title={`Racha de ${racha}`}
              >
                <Flame className="h-3 w-3" aria-hidden /> {racha} días
              </span>
            )}
            {h.tipo === "veces" && (
              <span className="cifras text-xs font-bold text-[var(--f-tinta2)]">
                {vecesSemana}/{h.objetivo ?? 1} esta semana
              </span>
            )}
            <button
              type="button"
              onClick={onEditar}
              aria-label={`Editar ${h.nombre}`}
              title="Editar hábito"
              className="ml-auto flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--f-tinta2)] hover:bg-[color:var(--f-fondo-embed)]"
            >
              <Pencil className="h-4 w-4" aria-hidden />
            </button>
          </div>

          {/* Control por tipo */}
          {h.tipo === "cantidad" && programadoHoy && (
            <div className="mt-2 flex flex-col gap-1.5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => fijarValorHabito(h.id, Math.max(0, valor - paso))}
                  aria-label="Restar"
                  className="flex h-11 w-11 items-center justify-center rounded-full border border-[color:var(--f-borde)] text-[var(--f-tinta2)] hover:border-[color:var(--f-acento)]"
                >
                  <Minus className="h-4 w-4" aria-hidden />
                </button>
                <span className="cifras text-sm font-bold text-[var(--f-tinta)]">
                  {valor}/{objetivo} {h.unidad}
                </span>
                <button
                  type="button"
                  onClick={() => fijarValorHabito(h.id, valor + paso)}
                  aria-label="Sumar"
                  className="flex h-11 w-11 items-center justify-center rounded-full border border-[color:var(--f-borde)] text-[var(--f-tinta2)] hover:border-[color:var(--f-acento)]"
                >
                  <Plus className="h-4 w-4" aria-hidden />
                </button>
                {enCurso && <span className="text-xs font-semibold" style={{ color: "var(--f-alerta)" }}>en curso</span>}
              </div>
              <Barra pct={(valor / Math.max(1, objetivo)) * 100} color={h.color} alto={6} />
            </div>
          )}
          {h.tipo === "cantidad" && !programadoHoy && (
            <p className="mt-1 text-xs text-[var(--f-tinta2)]">Hoy no toca · objetivo {objetivo} {h.unidad}</p>
          )}
          {h.tipo === "veces" && (
            <button
              type="button"
              onClick={() => alternarHabito(h.id)}
              aria-pressed={valor >= 1}
              className="mt-1 inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-bold transition-colors"
              style={{
                borderColor: valor >= 1 ? h.color : "var(--f-borde)",
                color: valor >= 1 ? h.color : "var(--f-tinta2)",
                background: valor >= 1 ? `${h.color}1a` : "transparent",
              }}
            >
              {valor >= 1 ? <Check className="h-4 w-4" aria-hidden /> : <Plus className="h-4 w-4" aria-hidden />}
              {valor >= 1 ? "Hecho hoy" : "Marcar hecho hoy"}
            </button>
          )}
          {h.tipo === "siono" && !programadoHoy && <p className="mt-1 text-xs text-[var(--f-tinta2)]">Hoy no toca</p>}

          {/* Mensaje amistoso */}
          <p className="mt-1.5 text-sm leading-snug text-[var(--f-tinta2)]/90 italic">{h.mensaje}</p>
        </div>
      </div>

      {/* Semana L–D */}
      <div className="flex items-center gap-1.5" role="group" aria-label={`Semana de ${h.nombre}`}>
        {diasSemana.map((d) => (
          <button
            key={d.fecha}
            type="button"
            disabled={d.futuro}
            onClick={() => marcarDiaHabito(h.id, d.fecha, h.tipo === "cantidad" ? objetivo : 1)}
            aria-label={`${h.nombre} ${d.d}: ${d.hecho ? "hecho" : d.futuro ? "próximo" : "sin marcar"}`}
            title={`${h.nombre} · ${fechaCorta(d.fecha)}${d.hecho ? " · hecho" : ""}`}
            className={cn(
              "flex h-9 w-9 items-center justify-center rounded-full border text-[11px] font-bold transition-all",
              d.futuro ? "cursor-default" : "hover:scale-110"
            )}
            style={{
              borderColor: d.hoy ? "var(--f-acento)" : d.programado ? `${h.color}66` : "var(--f-borde)",
              background: d.hecho ? h.color : "transparent",
              color: d.hecho ? "#06131a" : "var(--f-tinta2)",
              opacity: d.futuro ? 0.35 : d.programado ? 1 : 0.6,
              boxShadow: d.hoy ? "0 0 0 2px var(--f-acento-suave)" : undefined,
            }}
          >
            {d.d}
          </button>
        ))}
      </div>

      {/* Rutina expandible */}
      {esRutina && rutina.bloques.length > 0 && (
        <div className="border-t border-[color:var(--f-borde)] pt-2">
          <button
            type="button"
            onClick={onExpandir}
            aria-expanded={expandido}
            className="flex min-h-11 w-full items-center justify-between gap-2 text-sm font-bold text-[var(--f-tinta)]"
          >
            <span className="flex items-center gap-2">
              <span className="cifras text-xs text-[var(--f-tinta2)]">
                {(rutinaHecha[hoyISO] ?? []).length}/{rutina.bloques.length} bloques hoy · {rutina.hora}
              </span>
            </span>
            {expandido ? <ChevronUp className="h-4 w-4" aria-hidden /> : <ChevronDown className="h-4 w-4" aria-hidden />}
          </button>
          {expandido && (
            <div className="mt-1 flex flex-col gap-1">
              {rutina.bloques.map((b) => {
                const hechoHoy = (rutinaHecha[hoyISO] ?? []).includes(b.id);
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => alternarBloque(hoyISO, b.id)}
                    aria-pressed={hechoHoy}
                    className="flex min-h-11 items-center gap-3 rounded-[calc(var(--f-radio)*0.75)] px-2 text-left transition-colors hover:bg-[color:var(--f-fondo-embed)]"
                  >
                    <span
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2"
                      style={{
                        borderColor: hechoHoy ? h.color : "var(--f-borde)",
                        background: hechoHoy ? h.color : "transparent",
                        color: hechoHoy ? "#06131a" : "transparent",
                      }}
                      aria-hidden
                    >
                      <Check className="h-3.5 w-3.5" strokeWidth={3} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-[var(--f-tinta)]">
                        {b.nombre} <span className="cifras text-xs font-normal text-[var(--f-tinta2)]">{b.series} × {b.reps}</span>
                      </span>
                      {b.nota && <span className="block truncate text-xs text-[var(--f-tinta2)]">{b.nota}</span>}
                    </span>
                  </button>
                );
              })}
              {/* Escalera de progresión: clic para cambiar (la IA también la controla) */}
              <div className="mt-1 flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-fina">
                <span className="shrink-0 text-[10px] font-bold uppercase tracking-wide text-[var(--f-tinta2)]">Flexiones:</span>
                {["Rodillas", "Inclinadas", "Completas"].map((paso, i) => {
                  const nivelActual = rutina.progresionFlexiones ?? 1;
                  const activo = nivelActual === i;
                  return (
                    <button
                      key={paso}
                      type="button"
                      onClick={() => actualizarRutina({ progresionFlexiones: i as 0 | 1 | 2 })}
                      aria-pressed={activo}
                      aria-label={`Progresión de flexiones: ${paso.toLowerCase()}`}
                      title={activo ? "Nivel actual" : "Cambiar a este nivel"}
                      className={cn(
                        "shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold transition-transform duration-150 hover:scale-105 active:scale-95",
                        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--f-acento)]",
                        i < nivelActual && "line-through opacity-60"
                      )}
                      style={{
                        background: activo ? `${h.color}26` : "var(--f-fondo-embed)",
                        color: activo ? h.color : "var(--f-tinta2)",
                        border: activo ? `1px solid ${h.color}66` : "1px solid var(--f-borde)",
                      }}
                    >
                      {paso}
                    </button>
                  );
                })}
              </div>
              {rutina.nota && <p className="text-xs text-[var(--f-tinta2)]">{rutina.nota}</p>}
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <Chip onClick={onEditarRutina}>Editar rutina y horario</Chip>
                <button
                  type="button"
                  onClick={onPedirRutinaIA}
                  className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold transition-transform duration-150 hover:scale-[1.03] active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--f-acento)]"
                  style={{ background: "var(--f-fondo-embed)", color: "var(--f-acento)" }}
                >
                  <Sparkles className="h-3 w-3" aria-hidden /> La IA arma tu rutina
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </GlassCard>
  );
}

// ── VISTA HISTORIAL ─────────────────────────────────────────────────

function VistaHistorial({ dispararCoach, alAnalizar }: { dispararCoach?: boolean; alAnalizar?: () => void }) {
  const t = useTokens();
  const habitos = useApp((s) => s.habitos);
  const logs = useApp((s) => s.habitosLogs);

  const graficasAjustes = useApp((s) => s.ajustes.graficas);
  const graficas = { ...GRAFICAS_DEFECTO, ...graficasAjustes };
  const fijarEstiloGrafica = useApp((s) => s.fijarEstiloGrafica);

  const [dias, setDias] = useState(30);

  const activos = habitos.filter((h) => !h.archivado);

  const serie = useMemo(() => cumplimientoPorDia(activos, logs, Math.min(dias, 90)), [activos, logs, dias]);
  const dona = useMemo(
    () =>
      activos.map((h) => ({
        nombre: h.nombre,
        valor: Math.round(cumplimientoHabito(h, logs, dias) ?? 0),
        color: h.color,
      })),
    [activos, logs, dias]
  );
  const rendimiento = useMemo(() => rendimientoDiaSemana(activos, logs, dias), [activos, logs, dias]);

  // Mapa de calor de cumplimiento (12 semanas).
  const calor = useMemo(() => {
    const hoy = new Date();
    const inicio = lunesDe(subDays(hoy, 11 * 7));
    const celdas: Array<{ fecha: string; ratio: number | null }> = [];
    for (const d of eachDayOfInterval({ start: inicio, end: hoy })) {
      const dow = (d.getDay() + 6) % 7;
      let programados = 0;
      let hechos = 0;
      for (const h of activos) {
        if (!h.dias[dow]) continue;
        programados++;
        const obj = h.tipo === "cantidad" ? (h.objetivo ?? 1) : 1;
        if (valorDia(h.id, isoHoy(d), logs) >= obj) hechos++;
      }
      celdas.push({ fecha: isoHoy(d), ratio: programados === 0 ? null : hechos / programados });
    }
    return celdas;
  }, [activos, logs]);

  const logros = useMemo(() => {
    let mejor = { nombre: "—", racha: 0 };
    for (const h of activos) {
      const r = rachaHabito(h, logs);
      if (r > mejor.racha) mejor = { nombre: h.nombre, racha: r };
    }
    const diasPerfectos = serie.filter((p) => p.valor >= 100).length;
    const totalMarcas = logs.length;
    return { mejor, diasPerfectos, totalMarcas };
  }, [activos, logs, serie]);

  const analisis = useMemo(() => {
    if (activos.length === 0) return "Aún no hay hábitos que analizar.";
    const pcts = activos.map((h) => ({ h, pct: cumplimientoHabito(h, logs, dias) ?? 0 }));
    const ordenados = [...pcts].sort((a, b) => b.pct - a.pct);
    const mejor = ordenados[0];
    const flojo = ordenados[ordenados.length - 1];
    const global = Math.round(pcts.reduce((a, b) => a + b.pct, 0) / pcts.length);
    return `Tu cumplimiento global en los últimos ${dias} días es del ${global} %. «${mejor.h.nombre}» es tu hábito más firme (${Math.round(mejor.pct)} %) y «${flojo.h.nombre}» el que más se te escapa (${Math.round(flojo.pct)} %). ${
      flojo.pct < 50 ? "Prueba bajarle el objetivo una semana: los hábitos pequeños se cumplen más." : "Vas parejo: mantén el ritmo y sube objetivos poco a poco."
    }`;
  }, [activos, logs, dias]);

  if (activos.length === 0) {
    return (
      <Vacio
        titulo="Historial vacío"
        texto="Cuando marques hábitos durante unos días, aquí verás tu cumplimiento, rachas y el resumen semanal."
        icono={<Flame className="h-7 w-7" aria-hidden />}
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Lapso del historial">
        {LAPSOS_HIST.map((d) => (
          <Chip key={d} activo={dias === d} onClick={() => setDias(d)}>
            {d === 365 ? "1 año" : `${d} días`}
          </Chip>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <GlassCard className="flex flex-col gap-2">
          <TituloSeccion
            derecha={
              <SelectorEstilo
                opciones={OPCIONES_SERIE}
                valor={graficas.cumplimiento}
                onChange={(id) => fijarEstiloGrafica("cumplimiento", id)}
                etiqueta="cumplimiento"
              />
            }
          >
            Cumplimiento
          </TituloSeccion>
          <GraficaSerie
            serie={serie}
            estilo={graficas.cumplimiento}
            altura="h-40"
            formato={(v) => `${Math.round(v)} %`}
            dominio={[0, 100]}
            aria="Cumplimiento de hábitos en el tiempo"
          />
        </GlassCard>
        <GlassCard className="flex flex-col gap-2">
          <TituloSeccion
            derecha={
              <SelectorEstilo
                opciones={OPCIONES_POR_HABITO}
                valor={graficas.porHabito}
                onChange={(id) => fijarEstiloGrafica("porHabito", id)}
                etiqueta="cumplimiento por hábito"
              />
            }
          >
            Por hábito
          </TituloSeccion>
          {graficas.porHabito === "barras" ? (
            <GraficaPorHabito datos={dona} estilo="barras" />
          ) : (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="w-full sm:w-1/2">
                <GraficaPorHabito datos={dona} estilo="dona" />
              </div>
              <div className="flex w-full flex-col gap-1.5 sm:w-1/2">
                {dona.map((d) => (
                  <div key={d.nombre} className="flex items-center gap-2 text-xs">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: d.color }} aria-hidden />
                    <span className="min-w-0 flex-1 truncate font-semibold text-[var(--f-tinta)]">{d.nombre}</span>
                    <span className="cifras font-bold text-[var(--f-tinta2)]">{d.valor}%</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </GlassCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <GlassCard className="flex flex-col gap-2">
          <TituloSeccion>Mapa de calor · 12 semanas</TituloSeccion>
          <div className="flex gap-1.5">
            <div className="grid shrink-0 gap-[3px]" style={{ gridTemplateRows: "repeat(7, 1fr)" }}>
              {DIAS_CORTOS.map((d, i) => (
                <span key={d} className="flex h-3.5 w-3.5 items-center justify-center text-[9px] font-bold text-[var(--f-tinta2)]" aria-hidden>
                  {d}
                </span>
              ))}
            </div>
            <div className="grid flex-1 gap-[3px]" style={{ gridTemplateRows: "repeat(7, 1fr)", gridAutoFlow: "column" }}>
              {calor.map((c) => (
                <div
                  key={c.fecha}
                  title={`${fechaCorta(c.fecha)} · ${c.ratio == null ? "sin hábitos programados" : `${Math.round(c.ratio * 100)} % cumplido`}`}
                  className="h-3.5 rounded-[3px]"
                  style={{
                    background: c.ratio == null ? "transparent" : c.ratio === 0 ? "var(--f-fondo-embed)" : t.acento,
                    opacity: c.ratio == null ? 0.25 : c.ratio === 0 ? 1 : 0.25 + c.ratio * 0.75,
                    border: c.ratio == null ? "1px dashed var(--f-borde)" : undefined,
                  }}
                />
              ))}
            </div>
          </div>
        </GlassCard>

        <GlassCard className="flex flex-col gap-2">
          <TituloSeccion
            derecha={
              <SelectorEstilo
                opciones={OPCIONES_DIA}
                valor={graficas.gastoDia}
                onChange={(id) => fijarEstiloGrafica("gastoDia", id)}
                etiqueta="rendimiento por día"
              />
            }
          >
            Rendimiento por día
          </TituloSeccion>
          <GraficaDiaSemana
            dias={rendimiento.map((r) => Math.round(r))}
            promedio={Math.round(rendimiento.reduce((a, b) => a + b, 0) / 7)}
            estilo={graficas.gastoDia}
            formato={(v) => `${Math.round(v)} %`}
          />
        </GlassCard>
      </div>

      {/* Logros */}
      <GlassCard className="grid grid-cols-3 gap-3">
        <Logro titulo="Mejor racha" valor={`${logros.mejor.racha} días`} sub={logros.mejor.nombre} />
        <Logro titulo="Días perfectos" valor={`${logros.diasPerfectos}`} sub="todo cumplido" />
        <Logro titulo="Marcas totales" valor={`${logros.totalMarcas}`} sub="registros de hábito" />
      </GlassCard>

      {/* Análisis */}
      <GlassCard className="flex flex-col gap-2">
        <TituloSeccion>Análisis</TituloSeccion>
        <p className="text-sm leading-relaxed text-[var(--f-tinta2)]">{analisis}</p>
      </GlassCard>

      {/* Coach de rutina (IA con acciones de 1 toque) */}
      <AsesorIA modo="rutina" analizarAlMontar={dispararCoach} alAnalizar={alAnalizar} />
    </div>
  );
}

function Logro({ titulo, valor, sub }: { titulo: string; valor: string; sub: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-[10px] font-bold uppercase tracking-wide text-[var(--f-tinta2)]">{titulo}</span>
      <span className="cifras fuente-titulo text-xl font-bold text-[color:var(--f-acento)]">{valor}</span>
      <span className="truncate text-xs text-[var(--f-tinta2)]">{sub}</span>
    </div>
  );
}
