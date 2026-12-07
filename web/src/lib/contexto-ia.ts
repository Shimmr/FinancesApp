// Contexto del asesor para la IA de la nube (z.ai): nombres, totales y la
// VERDAD de los hábitos (qué días están marcados y con cuánto) para que la IA
// nunca afirme un check que no existe. Sin movimientos individuales ni saldos por
// cuenta (el chat de la burbuja sí envía los últimos movimientos: ver burbuja-ia.tsx).
// Los «conceptos» (microgastos agrupados por nombre) solo se añaden cuando la
// pregunta lo pide: varios microgastos pueden ser uno muy grande.

import { estadoMeta, estadoPresupuestos, movsDesde, patrimonio, totales } from "./calculos";
import type { Categoria, Cuenta, Habito, HabitoLog, Meta, Movimiento, Presupuesto, Rutina } from "./tipos";
import { cuentasElegibles } from "@/lib/prestamos";

export interface ContextoIA {
  hoy: string;
  /** «martes», «domingo»… para que la IA distinga HOY de AYER sin adivinar. */
  diaSemanaHoy: string;
  ayer: string;
  cuentas: Array<{ id: string; nombre: string }>;
  categorias: Array<{ id: string; nombre: string; tipo: string }>;
  metas: Array<{ id: string; nombre: string; ahorrado: number; objetivo: number }>;
  habitos: Array<{
    id: string;
    nombre: string;
    tipo: string;
    objetivo: number | null;
    unidad: string | null;
    /** Días programados, compacto: «LMXV». */
    dias: string;
    /** Estado REAL de HOY: la única fuente de verdad para «ya lo hice». */
    hoy: { marcado: boolean; valor: number | null };
    /** Últimos 7 días: solo los días CON registro (fecha + valor). */
    ultimos7: Array<{ fecha: string; valor: number }>;
    /** Registros de la semana actual (lun→dom). */
    semana: number;
  }>;
  totales: { ingresosMes: number; gastosMes: number; balanceMes: number; patrimonio: number };
  porCategoria: Array<{ nombre: string; gastado: number; presupuesto: number | null }>;
  /** Rutina de ejercicio: la verdad de sus bloques y de los hechos HOY/AYER. */
  rutina: {
    /** Días programados, compacto: «LXV». */
    dias: string;
    hora: string;
    nota: string | null;
    bloques: Array<{ id: string; nombre: string; series: number; reps: string; nota: string | null }>;
    /** Bloques (ids) REALMENTE hechos HOY. */
    hoy: { hechos: string[] };
    /** Bloques (ids) hechos AYER (para distinguir de hoy). */
    ayer: { hechos: string[] };
    /** Nota del día de HOY (registro del entreno). */
    notaHoy: string | null;
    /** Escalera de progresión del ejercicio principal (o null si no hay):
     *  «actual» es el índice 0-based del peldaño vigente. */
    progresionFlexiones: string;
  };
  conceptos?: Array<{ nombre: string; total: number; veces: number }>;
}

/** «Uber · del gimnasio» → «uber»; «Mercado Jumbo 4412» → «mercado jumbo». */
export function conceptoDe(descripcion: string): string {
  return descripcion.split("·")[0].replace(/\d+/g, "").replace(/\s+/g, " ").trim().toLowerCase().slice(0, 30);
}

const ISO = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const DIAS_NOMBRE = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const DIAS_LETRA = ["L", "M", "X", "J", "V", "S", "D"];

export function gastosPorConcepto(movs: Movimiento[]): Array<{ nombre: string; total: number; veces: number }> {
  const mapa = new Map<string, { total: number; veces: number }>();
  for (const m of movs) {
    if (m.tipo !== "gasto") continue;
    const k = conceptoDe(m.descripcion);
    if (k.length < 3 || /^(abono|ahorro|traspaso)/.test(k)) continue; // ahorro y traspasos no son consumo
    const e = mapa.get(k) ?? { total: 0, veces: 0 };
    e.total += m.monto;
    e.veces += 1;
    mapa.set(k, e);
  }
  return [...mapa.entries()].map(([nombre, v]) => ({ nombre, ...v })).sort((a, b) => b.total - a.total);
}

export function construirContexto(
  e: { cuentas: Cuenta[]; categorias: Categoria[]; metas: Meta[]; habitos: Habito[]; habitosLogs: HabitoLog[]; movimientos: Movimiento[]; presupuestos: Presupuesto[]; rutina: Rutina; rutinaHecha: Record<string, string[]>; notasDiarias: Record<string, string> },
  conConceptos: boolean
): ContextoIA {
  const hoy = new Date();
  const hoyStr = ISO(hoy);
  const hace = (n: number) => {
    const d = new Date(hoy);
    d.setDate(d.getDate() - n);
    return d;
  };
  const lunes = ISO(hace((hoy.getDay() + 6) % 7)); // semana colombiana: lunes→domingo
  const hace7 = ISO(hace(7));
  const mes = movsDesde(e.movimientos, ISO(new Date(hoy.getFullYear(), hoy.getMonth(), 1)));
  const t = totales(mes);
  const ctx: ContextoIA = {
    hoy: hoyStr,
    diaSemanaHoy: DIAS_NOMBRE[hoy.getDay()],
    ayer: ISO(hace(1)),
    cuentas: cuentasElegibles(e.cuentas).map((c) => ({ id: c.id, nombre: c.nombre })),
    categorias: e.categorias.map((c) => ({ id: c.id, nombre: c.nombre, tipo: c.tipo })),
    metas: e.metas.map((m) => {
      const s = estadoMeta(m);
      return { id: m.id, nombre: m.nombre, ahorrado: s.ahorrado, objetivo: m.objetivo };
    }),
    habitos: e.habitos
      .filter((h) => !h.archivado)
      .map((h) => {
        const logs = e.habitosLogs.filter((l) => l.habitoId === h.id);
        const logHoy = logs.find((l) => l.fecha === hoyStr) ?? null;
        return {
          id: h.id,
          nombre: h.nombre,
          tipo: h.tipo,
          objetivo: h.objetivo ?? null,
          unidad: h.unidad ?? null,
          dias: h.dias.map((d, i) => (d ? DIAS_LETRA[i] : "")).join(""),
          hoy: logHoy ? { marcado: true, valor: logHoy.valor } : { marcado: false, valor: null },
          ultimos7: logs
            .filter((l) => l.fecha >= hace7 && l.fecha <= hoyStr)
            .map((l) => ({ fecha: l.fecha, valor: l.valor }))
            .sort((a, b) => a.fecha.localeCompare(b.fecha)),
          semana: logs.filter((l) => l.fecha >= lunes).length,
        };
      }),
    totales: { ingresosMes: t.ingresos, gastosMes: t.gastos, balanceMes: t.balance, patrimonio: patrimonio(e.cuentas, e.movimientos) },
    porCategoria: estadoPresupuestos(e.categorias, e.presupuestos, mes).map((f) => ({ nombre: f.categoria.nombre, gastado: f.gastado, presupuesto: f.presupuesto || null })),
    rutina: {
      dias: e.rutina.dias.map((d, i) => (d ? DIAS_LETRA[i] : "")).join(""),
      hora: e.rutina.hora,
      nota: e.rutina.nota ?? null,
      bloques: e.rutina.bloques.map((b) => ({ id: b.id, nombre: b.nombre, series: b.series, reps: b.reps, nota: b.nota ?? null })),
      hoy: { hechos: e.rutinaHecha[hoyStr] ?? [] },
      ayer: { hechos: e.rutinaHecha[ISO(hace(1))] ?? [] },
      notaHoy: e.notasDiarias[hoyStr] ?? null,
      progresionFlexiones: ["rodillas", "inclinadas", "completas"][e.rutina.progresionFlexiones ?? 1],
    },
  };
  if (conConceptos) ctx.conceptos = gastosPorConcepto(mes).slice(0, 6);
  return ctx;
}

/** ¿La pregunta pide saber en qué se fue la plata? (entonces se añaden conceptos). */
export const PIDE_CONCEPTOS = /gast|mayor|m[aá]s|micro|d[oó]nde|en qu[eé]|concepto|fug/i;
