// Cálculos de préstamos (puros, sin React). Lo prestado sale de una cuenta hacia la cuenta interna
// «Préstamos por cobrar» (una transferencia: no es gasto, pero tampoco desaparece del patrimonio);
// cada cobro hace el camino inverso. El interés pactado solo cuenta como ingreso cuando se cobra.

import type { AbonoPrestamo, Cuenta, Movimiento, Prestamo } from "./tipos";

export const CUENTA_PRESTAMOS_ID = "prestamos";
export const CATEGORIA_INTERESES_ID = "intereses";

/** Cuentas que la persona puede elegir (excluye la cuenta interna y las archivadas). */
export const cuentasElegibles = (cuentas: Cuenta[]): Cuenta[] =>
  cuentas.filter((c) => !c.archivada && c.tipo !== "prestamos");

export const redondear = (n: number) => Math.round(n * 100) / 100;
const EPS = 0.005;

export interface EstadoPrestamo {
  capitalPagado: number;
  interesPagado: number;
  capitalPendiente: number;
  interesPendiente: number;
  totalPendiente: number;
  saldado: boolean;
}

export function estadoPrestamo(p: Prestamo, abonos: AbonoPrestamo[]): EstadoPrestamo {
  let capitalPagado = 0;
  let interesPagado = 0;
  for (const a of abonos) {
    if (a.prestamoId !== p.id) continue;
    capitalPagado += a.capital;
    interesPagado += a.interes;
  }
  const capitalPendiente = Math.max(0, redondear(p.capital - capitalPagado));
  const interesPendiente = Math.max(0, redondear((p.interes ?? 0) - interesPagado));
  return {
    capitalPagado: redondear(capitalPagado),
    interesPagado: redondear(interesPagado),
    capitalPendiente,
    interesPendiente,
    totalPendiente: redondear(capitalPendiente + interesPendiente),
    saldado: capitalPendiente < EPS && interesPendiente < EPS,
  };
}

/** Reparto por defecto de un pago: primero el interés pendiente y el resto al capital. */
export function sugerirReparto(estado: EstadoPrestamo, monto: number): { capital: number; interes: number } {
  const interes = Math.min(redondear(monto), estado.interesPendiente);
  const capital = Math.min(redondear(monto - interes), estado.capitalPendiente);
  return { capital: redondear(capital), interes: redondear(interes) };
}

export const estaVencido = (p: Prestamo, estado: EstadoPrestamo, hoyISO: string) =>
  Boolean(p.limite) && (p.limite as string) < hoyISO && !estado.saldado;

/** Misma persona aunque cambien mayúsculas, tildes o espacios («Tía Marta» = «tia marta»). */
export const clavePersona = (nombre: string) =>
  nombre
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();

export interface PrestamoConEstado {
  prestamo: Prestamo;
  estado: EstadoPrestamo;
  abonos: AbonoPrestamo[];
  vencido: boolean;
}

export interface ResumenPersona {
  clave: string;
  nombre: string;
  prestamos: PrestamoConEstado[];
  capitalPendiente: number;
  interesPendiente: number;
  totalPendiente: number;
  vencidos: number;
}

/** Una ficha por persona: con deuda primero (la mayor arriba), saldadas al final. */
export function agruparPorPersona(prestamos: Prestamo[], abonos: AbonoPrestamo[], hoyISO: string): ResumenPersona[] {
  const mapa = new Map<string, ResumenPersona>();
  for (const p of prestamos) {
    const clave = clavePersona(p.persona);
    const estado = estadoPrestamo(p, abonos);
    const item: PrestamoConEstado = {
      prestamo: p,
      estado,
      abonos: abonos.filter((a) => a.prestamoId === p.id).sort((x, y) => (x.fecha < y.fecha ? -1 : x.fecha > y.fecha ? 1 : 0)),
      vencido: estaVencido(p, estado, hoyISO),
    };
    const r = mapa.get(clave) ?? { clave, nombre: p.persona.trim(), prestamos: [], capitalPendiente: 0, interesPendiente: 0, totalPendiente: 0, vencidos: 0 };
    r.prestamos.push(item);
    r.capitalPendiente = redondear(r.capitalPendiente + estado.capitalPendiente);
    r.interesPendiente = redondear(r.interesPendiente + estado.interesPendiente);
    r.totalPendiente = redondear(r.totalPendiente + estado.totalPendiente);
    if (item.vencido) r.vencidos += 1;
    mapa.set(clave, r);
  }
  const lista = [...mapa.values()];
  for (const r of lista) r.prestamos.sort((a, b) => (a.prestamo.fecha < b.prestamo.fecha ? 1 : a.prestamo.fecha > b.prestamo.fecha ? -1 : 0));
  return lista.sort((a, b) => {
    const aSaldada = a.totalPendiente < EPS;
    const bSaldada = b.totalPendiente < EPS;
    if (aSaldada !== bSaldada) return aSaldada ? 1 : -1;
    return b.totalPendiente - a.totalPendiente || a.nombre.localeCompare(b.nombre, "es");
  });
}

export interface TotalesPrestamos {
  capitalPorCobrar: number;
  interesPorCobrar: number;
  personasConDeuda: number;
  vencidos: number;
}

export function totalesPrestamos(prestamos: Prestamo[], abonos: AbonoPrestamo[], hoyISO: string): TotalesPrestamos {
  const personas = agruparPorPersona(prestamos, abonos, hoyISO);
  return {
    capitalPorCobrar: redondear(personas.reduce((a, r) => a + r.capitalPendiente, 0)),
    interesPorCobrar: redondear(personas.reduce((a, r) => a + r.interesPendiente, 0)),
    personasConDeuda: personas.filter((r) => r.totalPendiente >= EPS).length,
    vencidos: personas.reduce((a, r) => a + r.vencidos, 0),
  };
}

// ── Movimientos que genera cada operación ─────────────────────────────────────

/** Prestar: transferencia de la cuenta elegida a «Préstamos por cobrar». */
export function movimientoDePrestamo(p: Prestamo, id: string): Movimiento {
  return {
    id,
    fecha: p.fecha,
    monto: p.capital,
    tipo: "transferencia",
    descripcion: `Préstamo a ${p.persona.trim()}`,
    cuentaId: p.cuentaId,
    destinoId: CUENTA_PRESTAMOS_ID,
    fuente: "manual",
    prestamoId: p.id,
  };
}

/** Cobrar: el capital vuelve a la cuenta (transferencia) y el interés entra como ingreso. */
export function movimientosDeAbono(p: Prestamo, a: AbonoPrestamo, ids: { capital: string; interes: string }): Movimiento[] {
  const salida: Movimiento[] = [];
  if (a.capital > EPS) {
    salida.push({
      id: ids.capital,
      fecha: a.fecha,
      monto: a.capital,
      tipo: "transferencia",
      descripcion: `Cobro de ${p.persona.trim()}`,
      cuentaId: CUENTA_PRESTAMOS_ID,
      destinoId: a.cuentaId,
      fuente: "manual",
      prestamoId: p.id,
      abonoId: a.id,
    });
  }
  if (a.interes > EPS) {
    salida.push({
      id: ids.interes,
      fecha: a.fecha,
      monto: a.interes,
      tipo: "ingreso",
      descripcion: `Interés de ${p.persona.trim()}`,
      cuentaId: a.cuentaId,
      categoriaId: CATEGORIA_INTERESES_ID,
      fuente: "manual",
      prestamoId: p.id,
      abonoId: a.id,
    });
  }
  return salida;
}

/** Valida un cobro antes de guardarlo. Devuelve el texto del problema, o null si está bien. */
export function validarAbono(estado: EstadoPrestamo, capital: number, interes: number): string | null {
  if (!Number.isFinite(capital) || !Number.isFinite(interes) || capital < 0 || interes < 0) return "Los montos no son válidos.";
  if (capital + interes < EPS) return "Escribe cuánto te pagaron.";
  if (capital > estado.capitalPendiente + EPS) return "Lo que va al capital supera lo que falta por pagar.";
  return null;
}
