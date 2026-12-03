// Formato de cifras y fechas para Colombia (es-CO, COP) con date-fns.

import { format, isToday, isYesterday, differenceInCalendarDays, parseISO } from "date-fns";
import { es } from "date-fns/locale";

const cop = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "COP",
  maximumFractionDigits: 0,
});

/** «$ 1.234.567» — sin decimales, como le gusta en Colombia. */
export function fmtCOP(n: number): string {
  return cop.format(Math.round(n)).replace(/\s/g, " ").replace("COP", "$").trim().replace("$", "$ ");
}

/** «$ 1.234.567» compacto para espacios pequeños: «$ 1,2 M», «$ 320 k». */
export function fmtCOPCompacto(n: number): string {
  const abs = Math.abs(n);
  const signo = n < 0 ? "−" : "";
  if (abs >= 1_000_000) {
    const m = abs / 1_000_000;
    return `${signo}$ ${m.toFixed(m >= 10 || Number.isInteger(m) ? 1 : 2).replace(".", ",")} M`;
  }
  if (abs >= 100_000) return `${signo}$ ${Math.round(abs / 1000)} k`;
  return `${signo}$ ${new Intl.NumberFormat("es-CO").format(Math.round(abs))}`;
}

/** «$ 320.000» tal cual con separador de miles (para inputs). */
export function fmtMiles(n: number): string {
  return new Intl.NumberFormat("es-CO").format(Math.round(n));
}

/** Fecha corta de día de semana: «mar 11 feb». */
export function fechaCorta(iso: string): string {
  return format(parseISO(iso), "EEE d MMM", { locale: es });
}

/** Cabecera de grupo: «Hoy», «Ayer», «mié 5 feb». */
export function etiquetaDia(iso: string): string {
  const d = parseISO(iso);
  if (isToday(d)) return "Hoy";
  if (isYesterday(d)) return "Ayer";
  return format(d, "EEE d 'de' MMM", { locale: es });
}

/** «12 de febrero de 2025» para saludo del resumen. */
export function fechaLarga(d: Date): string {
  return format(d, "d 'de' MMMM 'de' yyyy", { locale: es });
}

/** Nombre del mes actual: «febrero». */
export function nombreMes(d: Date): string {
  return format(d, "MMMM", { locale: es });
}

/** Días transcurridos desde ISO (positivo = pasado). */
export function diasDesde(iso: string): number {
  return differenceInCalendarDays(new Date(), parseISO(iso));
}

/** «hace 3 h», «hace 2 días» — aproximado por días para la lista. */
export function tiempoRelativo(iso: string): string {
  const d = diasDesde(iso);
  if (d <= 0) return "hoy";
  if (d === 1) return "ayer";
  if (d < 7) return `hace ${d} días`;
  if (d < 14) return "hace 1 semana";
  if (d < 30) return `hace ${Math.floor(d / 7)} semanas`;
  return `hace ${Math.floor(d / 30)} meses`;
}

/** Saludo por hora del día. */
export function saludo(d: Date): string {
  const h = d.getHours();
  if (h < 6) return "Buenas noches";
  if (h < 12) return "Buenos días";
  if (h < 19) return "Buenas tardes";
  return "Buenas noches";
}

/** 'YYYY-MM-DD' local (sin problemas de zona con toISOString). */
export function isoHoy(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
}

/** Inicio de semana (lunes) que contiene a d. */
export function lunesDe(d: Date): Date {
  const r = new Date(d);
  const dia = (r.getDay() + 6) % 7; // lun=0 … dom=6
  r.setDate(r.getDate() - dia);
  r.setHours(0, 0, 0, 0);
  return r;
}

/** Días entre dos ISO (a - b) en días de calendario. */
export function entreFechas(aISO: string, bISO: string): number {
  return differenceInCalendarDays(parseISO(aISO), parseISO(bISO));
}

export const DIAS_CORTOS = ["L", "M", "X", "J", "V", "S", "D"];
export const DIAS_MEDIOS = ["lun", "mar", "mié", "jue", "vie", "sáb", "dom"];
