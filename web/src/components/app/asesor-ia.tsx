// Asesor IA: tarjeta que resume los datos del usuario (finanzas o rutina)
// y pide consejos a /api/asesor (z.ai en backend). Nada se aplica solo:
// cada sugerencia con acción tiene su botón («Crear presupuesto», «Ir a…»).
// Si la IA no responde, cae en reglas locales (modo básico).

"use client";

import { useEffect, useMemo, useState } from "react";
import { subDays, eachDayOfInterval } from "date-fns";
import { CalendarCheck, CircleCheck, Clock, Dumbbell, Info, Loader2, RefreshCw, Sparkles, TriangleAlert, X } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { useApp } from "@/store/app";
import { useUI } from "@/store/ui";
import { useToast } from "@/hooks/use-toast";
import {
  cumplimientoHabito,
  estadoMeta,
  movsDesde,
  patrimonio,
  rachaHabito,
  totales,
} from "@/lib/calculos";
import { fmtCOP, isoHoy } from "@/lib/formato";
import { BotonAcento, Chip, GlassCard } from "./ui-compartido";
import type { BloqueRutina, Rutina, TabApp } from "@/lib/tipos";
import { cn } from "@/lib/utils";

type Modo = "finanzas" | "rutina";
type Tono = "positivo" | "atencion" | "alerta";

interface Hallazgo {
  titulo: string;
  detalle: string;
  tono: Tono;
}
interface BloqueProp {
  nombre: string;
  series: number;
  reps: string;
}
interface RutinaProp {
  dias: boolean[];
  hora: string;
  bloques: BloqueProp[];
  nota?: string;
}
interface Accion {
  tipo: "presupuesto" | "tab" | "rutina";
  categoriaId?: string;
  monto?: number;
  tab?: string;
  rutina?: RutinaProp;
}
interface Sugerencia {
  titulo: string;
  detalle: string;
  accion?: Accion | null;
}
interface Respuesta {
  saludo: string;
  hallazgos: Hallazgo[];
  sugerencias: Sugerencia[];
}

const NOMBRES_TAB: Record<string, string> = {
  movimientos: "Movimientos",
  presupuestos: "Presupuestos",
  ahorro: "Ahorro",
  habitos: "Hábitos",
};

const ICONO_TONO: Record<Tono, { icono: typeof Info; color: string }> = {
  positivo: { icono: CircleCheck, color: "var(--f-ingreso)" },
  atencion: { icono: Info, color: "var(--f-acento)" },
  alerta: { icono: TriangleAlert, color: "var(--f-gasto)" },
};

const DIAS_RUTINA = ["L", "M", "X", "J", "V", "S", "D"];

/** Construye la rutina más liviana a partir de la actual (o una inicial
 *  si no tiene bloques). Devuelve null si no hay nada razonable que proponer. */
function rutinaLigera(rutina: Rutina): RutinaProp | null {
  if (rutina.bloques.length === 0) {
    return {
      dias: [true, false, true, false, true, false, false],
      hora: rutina.hora,
      bloques: [
        { nombre: "Sentadillas", series: 3, reps: "12" },
        { nombre: "Flexiones inclinadas", series: 3, reps: "10" },
        { nombre: "Remo con mochila", series: 3, reps: "12" },
        { nombre: "Plancha", series: 3, reps: "40 s" },
      ],
      nota: "Arranque de ~25 min: primero constancia, luego volumen.",
    };
  }
  if (rutina.bloques.length <= 3) return null; // ya es ligera
  const bloques = rutina.bloques.slice(0, 4).map((b) => ({
    nombre: b.nombre,
    series: Math.max(2, b.series - 1),
    reps: b.reps,
  }));
  return {
    dias: rutina.dias,
    hora: rutina.hora,
    bloques,
    nota: "Tu rutina con menos volumen: más fácil cumplirla.",
  };
}

/** Tarjeta de vista previa de la rutina propuesta por la IA. */
function VistaRutina({ rutina: r }: { rutina: RutinaProp }) {
  const dias = r.dias.length === 7 ? r.dias : [...r.dias, ...Array(7 - r.dias.length).fill(false)];
  return (
    <div className="flex flex-col gap-2.5 rounded-[calc(var(--f-radio)*0.75)] border border-[color:var(--f-acento)]/40 p-3" style={{ background: "var(--f-fondo-embed)" }}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <span className="flex items-center gap-1.5 text-xs font-bold text-[var(--f-tinta)]">
          <CalendarCheck className="h-3.5 w-3.5 text-[color:var(--f-acento)]" aria-hidden />
          {dias.filter(Boolean).length} días
        </span>
        <span className="flex items-center gap-1.5 text-xs font-bold text-[var(--f-tinta)]">
          <Clock className="h-3.5 w-3.5 text-[color:var(--f-acento)]" aria-hidden />
          <span className="cifras">{r.hora}</span>
        </span>
        <span className="flex gap-1" aria-label="Días de la rutina">
          {dias.map((d, i) => (
            <span
              key={i}
              className={cn(
                "flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold",
                d ? "" : "text-[var(--f-tinta2)] opacity-50"
              )}
              style={d ? { background: "var(--f-acento)", color: "#05141c" } : { background: "var(--f-borde)" }}
            >
              {DIAS_RUTINA[i]}
            </span>
          ))}
        </span>
      </div>
      <ul className="flex flex-col gap-1">
        {r.bloques.map((b, i) => (
          <li key={i} className="flex items-center gap-2 text-xs">
            <Dumbbell className="h-3.5 w-3.5 shrink-0 text-[color:var(--f-acento)]" aria-hidden />
            <span className="min-w-0 flex-1 truncate font-semibold text-[var(--f-tinta)]">{b.nombre}</span>
            <span className="cifras shrink-0 font-bold text-[var(--f-tinta2)]">{b.series} × {b.reps}</span>
          </li>
        ))}
      </ul>
      {r.nota && <p className="text-[11px] leading-relaxed text-[var(--f-tinta2)]">{r.nota}</p>}
    </div>
  );
}

export function AsesorIA({ modo, analizarAlMontar, alAnalizar }: { modo: Modo; analizarAlMontar?: boolean; alAnalizar?: () => void }) {
  const cuentas = useApp((s) => s.cuentas);
  const movimientos = useApp((s) => s.movimientos);
  const categorias = useApp((s) => s.categorias);
  const presupuestos = useApp((s) => s.presupuestos);
  const metas = useApp((s) => s.metas);
  const habitos = useApp((s) => s.habitos);
  const logs = useApp((s) => s.habitosLogs);
  const rutina = useApp((s) => s.rutina);
  const rutinaHecha = useApp((s) => s.rutinaHecha);
  const notasDiarias = useApp((s) => s.notasDiarias);
  const fijarPresupuesto = useApp((s) => s.fijarPresupuesto);
  const actualizarRutina = useApp((s) => s.actualizarRutina);
  const registrarEjecucionIA = useApp((s) => s.registrarEjecucionIA);
  const setTab = useUI((s) => s.setTab);
  const { toast } = useToast();

  const [estado, setEstado] = useState<"inicio" | "cargando" | "listo">("inicio");
  const [respuesta, setRespuesta] = useState<Respuesta | null>(null);
  const [basico, setBasico] = useState(false);
  const [aplicadas, setAplicadas] = useState<Set<string>>(new Set());

  // Al montar con «La IA arma tu rutina»: analiza de una vez.
  useEffect(() => {
    if (!analizarAlMontar) return;
    alAnalizar?.();
    void analizar();
    // Solo en el montaje: evita bucles si el padre re-renderiza.
  }, []);

  // ── Resumen que se envía a la IA (solo totales y nombres) ──
  const { datos, refs } = useMemo(() => {
    if (modo === "rutina") {
      const hoy = isoHoy(new Date());
      const activos = habitos.filter((h) => !h.archivado);
      const resumenHabitos = activos.map((h) => ({
        nombre: h.nombre,
        tipo: h.tipo,
        objetivo: h.objetivo,
        unidad: h.unidad,
        diasPorSemana: h.dias.filter(Boolean).length,
        cumplimiento30: Math.round(cumplimientoHabito(h, logs, 30) ?? 0),
        racha: rachaHabito(h, logs),
        hechoHoy: logs.some((l) => l.habitoId === h.id && l.fecha === hoy),
      }));
      const dias30 = eachDayOfInterval({ start: subDays(new Date(), 30), end: new Date() });
      let programados = 0;
      let hechos = 0;
      for (const d of dias30) {
        const iso = isoHoy(d);
        const dow = (d.getDay() + 6) % 7;
        if (rutina.dias[dow] && rutina.bloques.length > 0) {
          programados++;
          if ((rutinaHecha[iso]?.length ?? 0) > 0) hechos++;
        }
      }
      const diasRutina = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"]
        .map((n, i) => ({ n, activo: rutina.dias[i] }))
        .filter((d) => d.activo)
        .map((d) => d.n);
      return {
        datos: {
          ventana: "últimos 30 días",
          habitos: resumenHabitos,
          rutina: {
            dias: diasRutina,
            hora: rutina.hora,
            bloques: rutina.bloques.map((b) => `${b.nombre} (${b.series}x${b.reps})`),
            completitud30: programados > 0 ? Math.round((hechos / programados) * 100) : null,
          },
          notaDeHoy: notasDiarias[hoy] ?? null,
        },
        refs: { categorias: [] as Array<{ id: string; nombre: string }> },
      };
    }

    // modo finanzas
    const desde = isoHoy(subDays(new Date(), 30));
    const enRango = movsDesde(movimientos, desde);
    const t = totales(enRango);
    const gastoPorCat = new Map<string, number>();
    for (const m of enRango) {
      if (m.tipo === "gasto" && m.categoriaId) {
        gastoPorCat.set(m.categoriaId, (gastoPorCat.get(m.categoriaId) ?? 0) + m.monto);
      }
    }
    const top = [...gastoPorCat.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([id, monto]) => ({
        categoriaId: id,
        nombre: categorias.find((c) => c.id === id)?.nombre ?? id,
        monto,
        presupuesto: presupuestos.find((p) => p.categoriaId === id)?.monto ?? null,
      }));
    const metasTop = metas
      .map((m) => estadoMeta(m))
      .sort((a, b) => b.pct - a.pct)
      .slice(0, 3)
      .map((e) => ({
        nombre: e.meta.nombre,
        avance: Math.round(e.pct),
        falta: e.completada ? 0 : e.falta,
        fechaLimite: e.meta.fechaLimite ?? null,
      }));
    return {
      datos: {
        ventana: "últimos 30 días",
        ingresos: t.ingresos,
        gastos: t.gastos,
        balance: t.balance,
        movimientos: enRango.length,
        patrimonio: patrimonio(cuentas, movimientos),
        gastoPorCategoria: top,
        metas: metasTop,
      },
      refs: {
        categorias: categorias
          .filter((c) => c.tipo === "gasto")
          .map((c) => ({ id: c.id, nombre: c.nombre })),
      },
    };
  }, [modo, cuentas, movimientos, categorias, presupuestos, metas, habitos, logs, rutina, rutinaHecha, notasDiarias]);

  // ── Reglas locales (cascada si la IA no está disponible) ──
  function fallbackLocal(): Respuesta {
    if (modo === "rutina") {
      const hallazgos: Hallazgo[] = [];
      const sugerencias: Sugerencia[] = [];
      const resumen = datos.habitos as Array<{
        nombre: string;
        racha: number;
        cumplimiento30: number;
        hechoHoy: boolean;
      }>;
      const pendiente = resumen.find((h) => !h.hechoHoy);
      if (pendiente) {
        hallazgos.push({
          titulo: `${pendiente.nombre} te espera`,
          detalle: "Aún puedes marcarlo hoy: una marca hoy mantiene la racha viva.",
          tono: "atencion",
        });
      }
      const mejor = [...resumen].sort((a, b) => b.racha - a.racha)[0];
      if (mejor && mejor.racha >= 3) {
        hallazgos.push({
          titulo: `Racha de ${mejor.racha} días`,
          detalle: `${mejor.nombre} va firme. Las rachas largas nacen de no romper las cortas.`,
          tono: "positivo",
        });
      }
      const rut = datos.rutina as { completitud30: number | null; bloques: string[] };
      const convieneAliviar =
        (rut.completitud30 != null && rut.completitud30 < 55) || rut.bloques.length === 0;
      if (convieneAliviar) {
        const propuesta = rutinaLigera(rutina);
        sugerencias.push({
          titulo: propuesta ? "Rutina a tu medida" : "Rutina más ligera",
          detalle: propuesta
            ? `Completaste el ${rut.completitud30 ?? 0} % de los días de rutina. Revisa esta propuesta y aplícala si te convence.`
            : `Completaste el ${rut.completitud30 ?? 0} % de los días de rutina. Probar con menos bloques o bajar series suele levantar el ánimo.`,
          accion: propuesta
            ? { tipo: "rutina", rutina: propuesta }
            : { tipo: "tab", tab: "habitos" },
        });
      }
      return { saludo: "Revisé tu semana y te cuento:", hallazgos, sugerencias };
    }

    const d = datos as {
      ingresos: number;
      gastos: number;
      balance: number;
      gastoPorCategoria: Array<{ categoriaId: string; nombre: string; monto: number; presupuesto: number | null }>;
      metas: Array<{ nombre: string; avance: number; fechaLimite: string | null }>;
    };
    const hallazgos: Hallazgo[] = [];
    const sugerencias: Sugerencia[] = [];
    if (d.balance >= 0) {
      hallazgos.push({
        titulo: "Balance sano",
        detalle: `Entraron ${fmtCOP(d.ingresos)} y salieron ${fmtCOP(d.gastos)} en 30 días: quedó ${fmtCOP(d.balance)} a tu favor.`,
        tono: "positivo",
      });
    } else {
      hallazgos.push({
        titulo: "Salió más plata de la que entró",
        detalle: `Los gastos (${fmtCOP(d.gastos)}) superan los ingresos (${fmtCOP(d.ingresos)}) por ${fmtCOP(-d.balance)}.`,
        tono: "alerta",
      });
    }
    const sinPresu = d.gastoPorCategoria.find((g) => g.presupuesto == null);
    if (sinPresu) {
      const sugerido = Math.max(5_000, Math.round((sinPresu.monto * 1.1) / 5_000) * 5_000);
      sugerencias.push({
        titulo: `Tope para ${sinPresu.nombre}`,
        detalle: `Gastaste ${fmtCOP(sinPresu.monto)} en 30 días sin presupuesto. Un tope de ${fmtCOP(sugerido)} te da margen.`,
        accion: { tipo: "presupuesto", categoriaId: sinPresu.categoriaId, monto: sugerido },
      });
    }
    const metaSinFecha = d.metas.find((m) => !m.fechaLimite);
    if (metaSinFecha) {
      sugerencias.push({
        titulo: `Ponle fecha a «${metaSinFecha.nombre}»`,
        detalle: "Con fecha límite, la meta calcula cuánto abonar al mes para llegar a tiempo.",
        accion: { tipo: "tab", tab: "ahorro" },
      });
    }
    return { saludo: "Esto es lo que veo con tus números:", hallazgos, sugerencias };
  }

  async function analizar() {
    setEstado("cargando");
    try {
      const res = await fetch("/api/asesor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ modo, datos, refs }),
      });
      const json = (await res.json()) as { ok?: boolean; asesor?: Respuesta };
      if (json.ok && json.asesor) {
        setRespuesta(json.asesor);
        setBasico(false);
        registrarEjecucionIA();
      } else {
        throw new Error("sin IA");
      }
    } catch {
      setRespuesta(fallbackLocal());
      setBasico(true);
    }
    setEstado("listo");
  }

  function aplicarPresupuesto(s: Sugerencia) {
    if (!s.accion?.categoriaId || !s.accion.monto) return;
    const { categoriaId, monto } = s.accion;
    const nombre = categorias.find((c) => c.id === categoriaId)?.nombre ?? "la categoría";
    const existia = presupuestos.some((p) => p.categoriaId === categoriaId);
    fijarPresupuesto(categoriaId, monto);
    setAplicadas((a) => new Set(a).add(`p-${categoriaId}`));
    toast({
      title: existia ? "Presupuesto ajustado" : "Presupuesto creado",
      description: `${nombre}: ${fmtCOP(monto)} al mes`,
    });
  }

  /** Aplica la rutina propuesta por la IA (bloques con ids nuevos). */
  function aplicarRutina(s: Sugerencia) {
    const r = s.accion?.rutina;
    if (!r) return;
    const base = Date.now().toString(36);
    const bloques: BloqueRutina[] = r.bloques.map((b, i) => ({
      id: `r-${base}-${i}`,
      nombre: b.nombre,
      series: b.series,
      reps: b.reps,
    }));
    actualizarRutina({
      dias: r.dias.length === 7 ? r.dias : rutina.dias,
      hora: r.hora,
      bloques,
      nota: r.nota ?? rutina.nota,
    });
    setAplicadas((a) => new Set(a).add("rutina"));
    toast({
      title: "Rutina actualizada",
      description: `${bloques.length} bloques · ${r.hora} · ${r.dias.filter(Boolean).length} días/semana`,
    });
  }

  const esFinanzas = modo === "finanzas";

  return (
    <GlassCard
      className="flex flex-col gap-3 border-[color:var(--f-acento)]/40"
      style={{ boxShadow: "0 0 24px -14px var(--f-acento)" }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="fuente-titulo flex items-center gap-2 text-base font-bold text-[var(--f-tinta)]">
          <Sparkles className="h-4 w-4 text-[color:var(--f-acento)]" aria-hidden />
          {esFinanzas ? "Asesor IA" : "Coach de rutina IA"}
        </p>
        {estado === "listo" && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={analizar}
              aria-label="Volver a analizar"
              title="Volver a analizar"
              className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--f-tinta2)] transition-colors hover:bg-[color:var(--f-fondo-embed)] hover:text-[var(--f-tinta)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--f-acento)]"
            >
              <RefreshCw className="h-4 w-4" aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => {
                setEstado("inicio");
                setRespuesta(null);
                setBasico(false);
                setAplicadas(new Set());
              }}
              aria-label="Ocultar consejos"
              title="Ocultar consejos"
              className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--f-tinta2)] transition-colors hover:bg-[color:var(--f-fondo-embed)] hover:text-[var(--f-tinta)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--f-acento)]"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>
        )}
      </div>

      {estado === "inicio" && (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-[var(--f-tinta2)]">
            {esFinanzas
              ? "Revisa tus últimos 30 días y te dice qué va bien, qué apretar y qué tope poner."
              : "Mira tus hábitos y tu rutina: qué racha cuidar, qué ajustar y cómo hacerla más realista."}
          </p>
          <div>
            <BotonAcento onClick={analizar} className="px-4 py-2 text-sm">
              <Sparkles className="h-4 w-4" aria-hidden />
              {esFinanzas ? "Analizar mis finanzas" : "Revisar mi rutina"}
            </BotonAcento>
          </div>
        </div>
      )}

      {estado === "cargando" && (
        <p className="flex items-center gap-2 text-sm text-[var(--f-tinta2)]" aria-live="polite">
          <Loader2 className="h-4 w-4 animate-spin text-[color:var(--f-acento)]" aria-hidden />
          {esFinanzas ? "Leyendo tus últimos 30 días…" : "Revisando tus hábitos y tu rutina…"}
        </p>
      )}

      {estado === "listo" && respuesta && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="flex flex-col gap-3"
        >
          {basico && (
            <span
              className="self-start rounded-full border border-[color:var(--f-alerta)]/40 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide"
              style={{ color: "var(--f-alerta)" }}
            >
              modo básico · IA no disponible ahora
            </span>
          )}
          {respuesta.saludo && (
            <p className="text-sm font-bold text-[var(--f-tinta)]">{respuesta.saludo}</p>
          )}

          {respuesta.hallazgos.length > 0 && (
            <ul className="flex flex-col gap-2">
              {respuesta.hallazgos.map((h, i) => {
                const T = ICONO_TONO[h.tono] ?? ICONO_TONO.positivo;
                const Icono = T.icono;
                return (
                  <li key={i} className="flex items-start gap-2.5">
                    <Icono className="mt-0.5 h-4 w-4 shrink-0" style={{ color: T.color }} aria-hidden />
                    <span className="min-w-0">
                      <span className="block text-sm font-bold text-[var(--f-tinta)]">{h.titulo}</span>
                      <span className="block text-xs leading-relaxed text-[var(--f-tinta2)]">{h.detalle}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}

          {respuesta.sugerencias.length > 0 && (
            <div className="flex flex-col gap-2">
              {respuesta.sugerencias.map((s, i) => {
                const clave =
                  s.accion?.tipo === "presupuesto" && s.accion.categoriaId ? `p-${s.accion.categoriaId}` : null;
                const aplicada =
                  (clave != null && aplicadas.has(clave)) ||
                  (s.accion?.tipo === "rutina" && aplicadas.has("rutina"));
                const catValida =
                  s.accion?.tipo === "presupuesto" &&
                  categorias.some((c) => c.id === s.accion?.categoriaId);
                const tabValida =
                  s.accion?.tipo === "tab" && s.accion.tab != null && s.accion.tab in NOMBRES_TAB;
                const rutinaIA =
                  s.accion?.tipo === "rutina" && s.accion.rutina && s.accion.rutina.bloques.length > 0
                    ? s.accion.rutina
                    : null;
                return (
                  <div
                    key={i}
                    className="flex flex-col gap-2 rounded-[calc(var(--f-radio)*0.75)] border border-[color:var(--f-borde)] p-3"
                    style={{ background: "var(--f-fondo-embed)" }}
                  >
                    <p className="text-sm font-bold text-[var(--f-tinta)]">{s.titulo}</p>
                    <p className="text-xs leading-relaxed text-[var(--f-tinta2)]">{s.detalle}</p>
                    {rutinaIA && <VistaRutina rutina={rutinaIA} />}
                    {catValida && clave != null && (
                      <button
                        type="button"
                        onClick={() => aplicarPresupuesto(s)}
                        disabled={aplicada}
                        className={cn(
                          "self-start rounded-full px-4 text-sm font-bold transition-transform duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--f-acento)]",
                          "min-h-11 hover:scale-[1.02] active:scale-95",
                          aplicada ? "cursor-default opacity-70" : ""
                        )}
                        style={
                          aplicada
                            ? { background: "color-mix(in srgb, var(--f-ingreso) 20%, transparent)", color: "var(--f-ingreso)" }
                            : { background: "var(--f-acento)", color: "#05141c" }
                        }
                      >
                        {aplicada
                          ? "Presupuesto listo"
                          : `Crear presupuesto de ${fmtCOP(s.accion?.monto ?? 0)}`}
                      </button>
                    )}
                    {tabValida && (
                      <button
                        type="button"
                        onClick={() => setTab(s.accion?.tab as TabApp)}
                        className="inline-flex min-h-11 self-start items-center gap-1.5 rounded-full border border-[color:var(--f-acento)]/60 px-4 text-sm font-bold text-[color:var(--f-acento)] transition-colors hover:bg-[color:var(--f-fondo-embed)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--f-acento)]"
                      >
                        Ir a {NOMBRES_TAB[s.accion?.tab as string]}
                      </button>
                    )}
                    {rutinaIA && (
                      <button
                        type="button"
                        onClick={() => aplicarRutina(s)}
                        disabled={aplicada}
                        className={cn(
                          "inline-flex min-h-11 self-start items-center gap-1.5 rounded-full px-4 text-sm font-bold transition-transform duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--f-acento)]",
                          "hover:scale-[1.02] active:scale-95",
                          aplicada ? "cursor-default opacity-70" : ""
                        )}
                        style={
                          aplicada
                            ? { background: "color-mix(in srgb, var(--f-ingreso) 20%, transparent)", color: "var(--f-ingreso)" }
                            : { background: "var(--f-acento)", color: "#05141c" }
                        }
                      >
                        {aplicada ? (
                          <>
                            <CircleCheck className="h-4 w-4" aria-hidden /> Rutina aplicada
                          </>
                        ) : (
                          <>
                            <Dumbbell className="h-4 w-4" aria-hidden /> Aplicar esta rutina
                          </>
                        )}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <p className="text-[11px] text-[var(--f-tinta2)]/70">
            {esFinanzas
              ? "La IA solo ve totales y nombres de categorías, nunca el detalle de tus movimientos."
              : "La IA solo ve nombres, rachas y porcentajes de tus hábitos."}{" "}
            Nada se aplica sin tu toque.
          </p>
        </motion.div>
      )}
    </GlassCard>
  );
}
