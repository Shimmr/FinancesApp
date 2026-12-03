// Cálculos derivados del estado (puros, sin React): saldos, totales,
// presupuestos, hábitos, rachas y series para gráficas.

import { parseISO, subDays, subMonths, startOfMonth, startOfYear, eachDayOfInterval, isAfter } from "date-fns";
import { isoHoy, lunesDe } from "./formato";
import type {
  Categoria,
  Cuenta,
  Habito,
  HabitoLog,
  Lapso,
  Meta,
  Movimiento,
  Presupuesto,
} from "./tipos";

export function fechaISO(d: Date): string {
  return isoHoy(d);
}

export function hoyISO(): string {
  return isoHoy(new Date());
}

export function inicioLapso(lapso: Lapso): Date {
  const hoy = new Date();
  switch (lapso) {
    case "hoy":
      return new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
    case "semana":
      return lunesDe(hoy);
    case "mes":
      return startOfMonth(hoy);
    case "6meses":
      return subMonths(hoy, 6);
    case "anio":
      return startOfYear(hoy);
  }
}

export function movsDesde(movs: Movimiento[], desdeISO: string): Movimiento[] {
  return movs.filter((m) => m.fecha >= desdeISO);
}

// ── Cuentas y patrimonio ────────────────────────────────────────────

export function saldoCuenta(cuenta: Cuenta, movs: Movimiento[]): number {
  let n = cuenta.saldoInicial;
  for (const m of movs) {
    if (m.cuentaId === cuenta.id) n += m.tipo === "ingreso" ? m.monto : m.tipo === "gasto" ? -m.monto : -m.monto;
    if (m.tipo === "transferencia" && m.destinoId === cuenta.id) n += m.monto;
  }
  return n;
}

export function patrimonio(cuentas: Cuenta[], movs: Movimiento[]): number {
  return cuentas.reduce((acc, c) => acc + saldoCuenta(c, movs), 0);
}

export interface Totales {
  ingresos: number;
  gastos: number;
  balance: number;
  cantidad: number;
}

export function totales(movs: Movimiento[]): Totales {
  const t: Totales = { ingresos: 0, gastos: 0, balance: 0, cantidad: movs.length };
  for (const m of movs) {
    if (m.tipo === "ingreso") t.ingresos += m.monto;
    else if (m.tipo === "gasto") t.gastos += m.monto;
  }
  t.balance = t.ingresos - t.gastos;
  return t;
}

/** Gasto acumulado por categoría. */
export function gastoPorCategoria(movs: Movimiento[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const m of movs) {
    if (m.tipo !== "gasto" || !m.categoriaId) continue;
    map.set(m.categoriaId, (map.get(m.categoriaId) ?? 0) + m.monto);
  }
  return map;
}

// ── Presupuestos del mes actual ─────────────────────────────────────

export interface FilaPresupuesto {
  categoria: Categoria;
  presupuesto: number;
  gastado: number;
  pct: number;
  estado: "bien" | "cerca" | "excedido";
  exceso: number;
}

export function estadoPresupuestos(
  categorias: Categoria[],
  presupuestos: Presupuesto[],
  movs: Movimiento[]
): FilaPresupuesto[] {
  const mesIni = isoHoy(startOfMonth(new Date()));
  const gastos = gastoPorCategoria(movsDesde(movs, mesIni));
  const catPorId = new Map(categorias.map((c) => [c.id, c]));
  const filas: FilaPresupuesto[] = [];
  for (const p of presupuestos) {
    const cat = catPorId.get(p.categoriaId);
    if (!cat || p.monto <= 0) continue;
    const gastado = gastos.get(p.categoriaId) ?? 0;
    const pct = p.monto > 0 ? (gastado / p.monto) * 100 : 0;
    filas.push({
      categoria: cat,
      presupuesto: p.monto,
      gastado,
      pct,
      estado: pct >= 100 ? "excedido" : pct >= 80 ? "cerca" : "bien",
      exceso: Math.max(0, gastado - p.monto),
    });
  }
  return filas.sort((a, b) => b.gastado - a.gastado);
}

// ── Series para gráficas ────────────────────────────────────────────

export interface CeldaCalor {
  fecha: string;
  monto: number;
  futuro: boolean;
}

/** Mapa de calor de gastos: últimas `semanas` semanas alineadas al lunes. */
export function calorGastos(movs: Movimiento[], semanas = 12): CeldaCalor[] {
  const hoy = new Date();
  const inicio = lunesDe(subDays(hoy, (semanas - 1) * 7));
  const porDia = new Map<string, number>();
  for (const m of movs) {
    if (m.tipo !== "gasto") continue;
    if (m.fecha < isoHoy(inicio)) continue;
    porDia.set(m.fecha, (porDia.get(m.fecha) ?? 0) + m.monto);
  }
  const hoyStr = isoHoy(hoy);
  const celdas: CeldaCalor[] = [];
  for (const d of eachDayOfInterval({ start: inicio, end: hoy })) {
    const f = isoHoy(d);
    celdas.push({ fecha: f, monto: porDia.get(f) ?? 0, futuro: f > hoyStr });
  }
  return celdas;
}

/** Gasto por día de la semana (0 = lunes … 6 = domingo) y promedio. */
export function gastoDiaSemana(movs: Movimiento[]): { dias: number[]; promedio: number } {
  const dias = [0, 0, 0, 0, 0, 0, 0];
  for (const m of movs) {
    if (m.tipo !== "gasto") continue;
    const d = parseISO(m.fecha);
    const dow = (d.getDay() + 6) % 7;
    dias[dow] += m.monto;
  }
  const conGasto = dias.filter((v) => v > 0);
  const promedio = conGasto.length ? conGasto.reduce((a, b) => a + b, 0) / conGasto.length : 0;
  return { dias, promedio };
}

export interface PuntoSerie {
  fecha: string;
  valor: number;
}

/** Patrimonio en el tiempo: saldo inicial total + neto acumulado por día. */
export function patrimonioEnElTiempo(cuentas: Cuenta[], movs: Movimiento[], desde: Date, pasos = 60): PuntoSerie[] {
  const desdeISO = isoHoy(desde);
  const base = cuentas.reduce((a, c) => a + c.saldoInicial, 0);
  const dias = eachDayOfInterval({ start: desde, end: new Date() });
  const paso = Math.max(1, Math.ceil(dias.length / pasos));
  const serie: PuntoSerie[] = [];
  let acumulado = 0;
  const netos = new Map<string, number>();
  for (const m of movs) {
    if (m.fecha < desdeISO) continue;
    const delta = m.tipo === "ingreso" ? m.monto : m.tipo === "gasto" ? -m.monto : 0;
    netos.set(m.fecha, (netos.get(m.fecha) ?? 0) + delta);
  }
  let netoPrevio = 0;
  for (const m of movs) {
    if (m.fecha >= desdeISO) continue;
    netoPrevio += m.tipo === "ingreso" ? m.monto : m.tipo === "gasto" ? -m.monto : 0;
  }
  acumulado = netoPrevio;
  for (let i = 0; i < dias.length; i += paso) {
    for (let j = i; j < Math.min(i + paso, dias.length); j++) {
      acumulado += netos.get(isoHoy(dias[j])) ?? 0;
    }
    serie.push({ fecha: isoHoy(dias[i]), valor: base + acumulado });
  }
  return serie;
}

// ── Hábitos ─────────────────────────────────────────────────────────

export function valorDia(habitoId: string, fecha: string, logs: HabitoLog[]): number {
  for (const l of logs) if (l.habitoId === habitoId && l.fecha === fecha) return l.valor;
  return 0;
}

export function logDe(habitoId: string, fecha: string, logs: HabitoLog[]): HabitoLog | undefined {
  return logs.find((l) => l.habitoId === habitoId && l.fecha === fecha);
}

export type EstadoHabito = "hecho" | "en-curso" | "pendiente" | "no-toca";

export function estadoHabitoHoy(h: Habito, logs: HabitoLog[]): EstadoHabito {
  const hoy = new Date();
  const dow = (hoy.getDay() + 6) % 7;
  if (!h.dias[dow]) return "no-toca";
  const v = valorDia(h.id, isoHoy(hoy), logs);
  if (h.tipo === "siono") return v >= 1 ? "hecho" : "pendiente";
  if (h.tipo === "cantidad") {
    if (v >= (h.objetivo ?? 1)) return "hecho";
    return v > 0 ? "en-curso" : "pendiente";
  }
  return v >= 1 ? "hecho" : "pendiente";
}

/**
 * Racha con día de gracia (como en la app real): 1 día perdonado por
 * cada 7 días programados. Hoy cuenta apenas se marca; si aún no está
 * hecho, no rompe la racha (el día sigue en curso).
 */
export function rachaHabito(h: Habito, logs: HabitoLog[]): number {
  if (h.tipo === "veces") return rachaSemanas(h, logs);
  const hoy = new Date();
  const objetivo = h.tipo === "cantidad" ? (h.objetivo ?? 1) : 1;
  let racha = 0;
  let programados = 0;
  let perdidos = 0;
  for (let i = 0; i <= 400; i++) {
    const d = subDays(hoy, i);
    const dow = (d.getDay() + 6) % 7;
    if (!h.dias[dow]) continue;
    const v = valorDia(h.id, isoHoy(d), logs);
    if (i === 0) {
      // Hoy suma apenas se completa; sin hacer, la racha queda intacta.
      if (v >= objetivo) racha++;
      continue;
    }
    programados++;
    if (v >= objetivo) {
      racha++;
    } else {
      const gracia = Math.floor(programados / 7);
      if (perdidos < gracia) {
        perdidos++;
        continue;
      }
      break;
    }
  }
  return racha;
}

/** Racha en semanas para hábitos «veces por semana». */
export function rachaSemanas(h: Habito, logs: HabitoLog[]): number {
  const objetivo = h.objetivo ?? 1;
  let racha = 0;
  let lunes = lunesDe(new Date());
  for (let s = 0; s < 60; s++) {
    const hechos = vecesEnSemana(h, logs, lunes);
    if (hechos >= objetivo) {
      racha++;
    } else if (s === 0) {
      // La semana en curso aún puede completarse: no rompe la racha.
      continue;
    } else {
      break;
    }
    lunes = subDays(lunes, 7);
  }
  return racha;
}

export function vecesEnSemana(h: Habito, logs: HabitoLog[], lunes: Date): number {
  const inicio = isoHoy(lunes);
  const fin = isoHoy(subDays(lunes, -6));
  let n = 0;
  for (const l of logs) {
    if (l.habitoId !== h.id) continue;
    if (l.fecha >= inicio && l.fecha <= fin && l.valor >= 1) n++;
  }
  return n;
}

export function progresoDia(habitos: Habito[], logs: HabitoLog[]): { hechos: number; programados: number } {
  const hoy = new Date();
  const dow = (hoy.getDay() + 6) % 7;
  const hoyStr = isoHoy(hoy);
  let hechos = 0;
  let programados = 0;
  for (const h of habitos) {
    if (h.archivado || !h.dias[dow]) continue;
    programados++;
    const v = valorDia(h.id, hoyStr, logs);
    const obj = h.tipo === "cantidad" ? (h.objetivo ?? 1) : 1;
    if (v >= obj) hechos++;
  }
  return { hechos, programados };
}

/** Cumplimiento % en los últimos N días (programados ≤ hoy). */
export function cumplimientoHabito(h: Habito, logs: HabitoLog[], dias: number): number | null {
  const hoy = new Date();
  const objetivo = h.tipo === "cantidad" ? (h.objetivo ?? 1) : 1;
  let programados = 0;
  let hechos = 0;
  if (h.tipo === "veces") {
    const semanas = Math.max(1, Math.round(dias / 7));
    let lunes = lunesDe(hoy);
    for (let s = 0; s < semanas; s++) {
      const n = vecesEnSemana(h, logs, lunes);
      if (n >= (h.objetivo ?? 1)) hechos++;
      programados++;
      lunes = subDays(lunes, 7);
    }
  } else {
    for (let i = 0; i < dias; i++) {
      const d = subDays(hoy, i);
      const dow = (d.getDay() + 6) % 7;
      if (!h.dias[dow]) continue;
      programados++;
      if (valorDia(h.id, isoHoy(d), logs) >= objetivo) hechos++;
    }
  }
  return programados > 0 ? (hechos / programados) * 100 : null;
}

/** Cumplimiento global por día (para línea de historial). */
export function cumplimientoPorDia(habitos: Habito[], logs: HabitoLog[], dias: number): PuntoSerie[] {
  const hoy = new Date();
  const serie: PuntoSerie[] = [];
  for (let i = dias - 1; i >= 0; i--) {
    const d = subDays(hoy, i);
    const dow = (d.getDay() + 6) % 7;
    let programados = 0;
    let hechos = 0;
    for (const h of habitos) {
      if (h.archivado || !h.dias[dow]) continue;
      const obj = h.tipo === "cantidad" ? (h.objetivo ?? 1) : 1;
      programados++;
      if (valorDia(h.id, isoHoy(d), logs) >= obj) hechos++;
    }
    serie.push({
      fecha: isoHoy(d),
      valor: programados > 0 ? Math.round((hechos / programados) * 100) : 0,
    });
  }
  return serie;
}

/** Matriz semanal L–D para un hábito (últimas N semanas). */
export interface CeldaSemana {
  fecha: string;
  programado: boolean;
  hecho: boolean;
  futuro: boolean;
  hoy: boolean;
}

export function matrizSemanal(h: Habito, logs: HabitoLog[], semanas = 12): CeldaSemana[][] {
  const hoy = new Date();
  const hoyStr = isoHoy(hoy);
  const objetivo = h.tipo === "cantidad" ? (h.objetivo ?? 1) : 1;
  const filas: CeldaSemana[][] = [];
  for (let s = semanas - 1; s >= 0; s--) {
    const lunes = lunesDe(subDays(hoy, s * 7));
    const fila: CeldaSemana[] = [];
    for (let d = 0; d < 7; d++) {
      const fecha = isoHoy(subDays(lunes, -d));
      const dow = d;
      fila.push({
        fecha,
        programado: h.dias[dow],
        hecho: valorDia(h.id, fecha, logs) >= objetivo,
        futuro: fecha > hoyStr,
        hoy: fecha === hoyStr,
      });
    }
    filas.push(fila);
  }
  return filas;
}

/** Cumplimiento por día de la semana (promedio). */
export function rendimientoDiaSemana(habitos: Habito[], logs: HabitoLog[], dias = 90): number[] {
  const hoy = new Date();
  const sumas = [0, 0, 0, 0, 0, 0, 0];
  const conteos = [0, 0, 0, 0, 0, 0, 0];
  for (let i = 0; i < dias; i++) {
    const d = subDays(hoy, i);
    const dow = (d.getDay() + 6) % 7;
    let programados = 0;
    let hechos = 0;
    for (const h of habitos) {
      if (h.archivado || !h.dias[dow]) continue;
      const obj = h.tipo === "cantidad" ? (h.objetivo ?? 1) : 1;
      programados++;
      if (valorDia(h.id, isoHoy(d), logs) >= obj) hechos++;
    }
    if (programados > 0) {
      sumas[dow] += (hechos / programados) * 100;
      conteos[dow]++;
    }
  }
  return sumas.map((s, i) => (conteos[i] > 0 ? s / conteos[i] : 0));
}

// ── Metas de ahorro ─────────────────────────────────────────────────

export interface EstadoMeta {
  meta: Meta;
  ahorrado: number;
  pct: number;
  falta: number;
  abonosPorMes: number;
  fechaEstimada: string | null;
  completada: boolean;
}

export function estadoMeta(meta: Meta): EstadoMeta {
  const ahorrado = meta.abonos.reduce((a, b) => a + b.monto, 0);
  const pct = meta.objetivo > 0 ? Math.min(100, (ahorrado / meta.objetivo) * 100) : 0;
  const falta = Math.max(0, meta.objetivo - ahorrado);
  // Ritmo: promedio de abonos por mes (últimos 4 meses).
  const hace4 = subMonths(new Date(), 4);
  const recientes = meta.abonos.filter((a) => a.fecha >= isoHoy(hace4) && a.monto > 0);
  const totalReciente = recientes.reduce((a, b) => a + b.monto, 0);
  const abonosPorMes = totalReciente / 4;
  let fechaEstimada: string | null = null;
  if (falta > 0 && abonosPorMes > 0) {
    const meses = Math.ceil(falta / abonosPorMes);
    const f = new Date();
    f.setMonth(f.getMonth() + meses);
    fechaEstimada = isoHoy(f);
  } else if (falta <= 0) {
    fechaEstimada = isoHoy(new Date());
  }
  return { meta, ahorrado, pct, falta, abonosPorMes, fechaEstimada, completada: falta <= 0 };
}

// ── Utilidades de UI ────────────────────────────────────────────────

/** Categorías de gasto más usadas (para chips del quick-add). */
export function categoriasMasUsadas(
  movs: Movimiento[],
  categorias: Categoria[],
  n = 4,
  dias = 30
): Categoria[] {
  const desde = isoHoy(subDays(new Date(), dias));
  const conteo = new Map<string, number>();
  for (const m of movs) {
    if (m.tipo !== "gasto" || !m.categoriaId || m.fecha < desde) continue;
    conteo.set(m.categoriaId, (conteo.get(m.categoriaId) ?? 0) + 1);
  }
  const catPorId = new Map(categorias.map((c) => [c.id, c]));
  return [...conteo.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([id]) => catPorId.get(id))
    .filter((c): c is Categoria => !!c)
    .slice(0, n);
}

/** Movimientos agrupados por día (descendente). */
export function agruparPorDia(movs: Movimiento[]): Array<[string, Movimiento[]]> {
  const mapa = new Map<string, Movimiento[]>();
  for (const m of movs) {
    const arr = mapa.get(m.fecha) ?? [];
    arr.push(m);
    mapa.set(m.fecha, arr);
  }
  for (const arr of mapa.values()) arr.sort((a, b) => (a.id < b.id ? 1 : -1));
  return [...mapa.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1));
}

/** Días con movimiento desde una fecha (para promedios). */
export function diasConMovimiento(movs: Movimiento[]): number {
  const set = new Set(movs.filter((m) => m.tipo === "gasto").map((m) => m.fecha));
  return set.size;
}

export function esFuturo(iso: string): boolean {
  return isAfter(parseISO(iso), new Date());
}

// ── Entrada para el resumen semanal (reglas/IA) ─────────────────────

import type { EntradaSemana } from "./reglas";

export function entradaSemanal(estado: {
  movimientos: Movimiento[];
  categorias: Categoria[];
  presupuestos: Presupuesto[];
  habitos: Habito[];
  habitosLogs: HabitoLog[];
  metas: Meta[];
}): EntradaSemana {
  const { movimientos, categorias, presupuestos, habitos, habitosLogs, metas } = estado;
  const hoy = new Date();
  const lunes = lunesDe(hoy);
  const lunesPasado = subDays(lunes, 7);
  const isoLunes = isoHoy(lunes);
  const isoLunesPasado = isoHoy(lunesPasado);
  const isoDomingoPasado = isoHoy(subDays(lunes, 1));
  const isoHoy_ = isoHoy(hoy);

  const gastoRango = (desde: string, hasta?: string) =>
    movimientos
      .filter((m) => m.tipo === "gasto" && m.fecha >= desde && (hasta == null || m.fecha <= hasta))
      .reduce((a, m) => a + m.monto, 0);

  const pctRango = (desde: string, hasta: string) => {
    let programados = 0;
    let hechos = 0;
    for (const d of eachDayOfInterval({ start: parseISO(desde), end: parseISO(hasta) })) {
      const dow = (d.getDay() + 6) % 7;
      for (const h of habitos) {
        if (h.archivado || !h.dias[dow]) continue;
        programados++;
        const obj = h.tipo === "cantidad" ? (h.objetivo ?? 1) : 1;
        if (valorDia(h.id, isoHoy(d), habitosLogs) >= obj) hechos++;
      }
    }
    return programados > 0 ? (hechos / programados) * 100 : 0;
  };

  const porCat = [...gastoPorCategoria(movsDesde(movimientos, isoLunes)).entries()]
    .map(([id, total]) => ({ nombre: categorias.find((c) => c.id === id)?.nombre ?? "Otros", total }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 3);

  let mejorRacha: { nombre: string; racha: number } | null = null;
  for (const h of habitos) {
    if (h.archivado) continue;
    const r = rachaHabito(h, habitosLogs);
    if (r >= 3 && (!mejorRacha || r > mejorRacha.racha)) mejorRacha = { nombre: h.nombre, racha: r };
  }

  const filas = estadoPresupuestos(categorias, presupuestos, movimientos);
  const excedido = filas.find((f) => f.estado === "excedido");
  const abonosSemana = metas
    .flatMap((m) => m.abonos)
    .filter((a) => a.fecha >= isoLunes && a.monto > 0)
    .reduce((a, b) => a + b.monto, 0);

  return {
    gastoTotal: gastoRango(isoLunes),
    gastoSemanaAnterior: gastoRango(isoLunesPasado, isoDomingoPasado),
    habitosPct: pctRango(isoLunes, isoHoy_),
    habitosPctAnterior: pctRango(isoLunesPasado, isoDomingoPasado),
    mejorRacha,
    topCategorias: porCat,
    presupuestoExcedido: excedido ? { nombre: excedido.categoria.nombre, exceso: excedido.exceso } : undefined,
    abonoMetas: abonosSemana,
  };
}
