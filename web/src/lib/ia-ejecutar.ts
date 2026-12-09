// Ejecutor de las acciones nuevas del asistente (cuentas, saldos, préstamos y consultas).
// Principio: la IA PROPONE y la app EJECUTA y COMPRUEBA. Cada acción devuelve lo que de verdad pasó, leído de los
// datos después de aplicarla, para que el chat nunca afirme algo que no ocurrió. Sin React: se prueba con un
// almacén de mentira (tests/ia-ejecutar.test.mjs).

import type { AbonoPrestamo, Categoria, Cuenta, Movimiento, Prestamo } from "./tipos";
import { agruparPorPersona, clavePersona, cuentasElegibles, estadoPrestamo, redondear, sugerirReparto } from "./prestamos.ts";

export interface Resultado {
  ok: boolean;
  /** Frase para la persona, redactada por la app con lo que realmente quedó. */
  texto: string;
  /** true si modificó datos (cuenta para «Deshacer»); false en consultas y fallos. */
  cambio: boolean;
}

export interface EstadoIA {
  cuentas: Cuenta[];
  categorias: Categoria[];
  movimientos: Movimiento[];
  prestamos: Prestamo[];
  abonosPrestamo: AbonoPrestamo[];
}

/** Lo que el ejecutor necesita de la app. Siempre se lee el estado fresco: varias acciones se encadenan. */
export interface ApiIA {
  estado(): EstadoIA;
  hoy(): string;
  saldoCuenta(c: Cuenta): number;
  agregarCuenta(c: { nombre: string; tipo: "efectivo" | "banco" | "tarjeta"; saldoInicial: number }): void;
  actualizarCuenta(id: string, cambios: { nombre?: string; saldoInicial?: number }): void;
  archivarCuenta(id: string, archivar: boolean): void;
  crearPrestamo(d: { persona: string; capital: number; fecha: string; cuentaId: string; interes?: number; limite?: string; nota?: string }): string | null;
  registrarAbonoPrestamo(id: string, d: { fecha: string; capital: number; interes: number; cuentaId: string }): { ok: true } | { ok: false; error: string };
}

// ── utilidades ───────────────────────────────────────────────────────────────

export const peso = (n: number) => `$${Math.round(n).toLocaleString("es-CO")}`;

export const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

/** Distancia de edición con transposiciones («Davilpata» ↔ «Daviplata» = 1). */
export function distancia(a: string, b: string): number {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const costo = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + costo);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

/** Busca una cuenta por id, nombre exacto, nombre parcial o nombre casi igual (errores de tecleo). */
export function buscarCuentaBorrosa(ref: string, cuentas: Cuenta[]): Cuenta | undefined {
  const n = norm(ref);
  if (!n) return undefined;
  const lista = cuentasElegibles(cuentas);
  const exacta = lista.find((c) => c.id === ref || norm(c.nombre) === n);
  if (exacta) return exacta;
  const parcial = lista.filter((c) => {
    const cn = norm(c.nombre);
    return cn.includes(n) || n.includes(cn);
  });
  if (parcial.length === 1) return parcial[0];
  const tolerancia = n.length >= 7 ? 2 : n.length >= 4 ? 1 : 0;
  if (tolerancia === 0) return undefined;
  const cercanas = lista.filter((c) => distancia(norm(c.nombre), n) <= tolerancia);
  return cercanas.length === 1 ? cercanas[0] : undefined;
}

function tipoSugerido(nombre: string): "efectivo" | "banco" | "tarjeta" {
  const n = norm(nombre);
  if (/\b(efectivo|cash|billetera|bolsillo)\b/.test(n)) return "efectivo";
  if (/\b(tarjeta|credito|visa|master|mastercard|amex)\b/.test(n)) return "tarjeta";
  return "banco";
}

/** Nombre presentable para una cuenta nueva («daviplata» → «Daviplata»). */
function nombreBonito(ref: string): string {
  const limpio = ref.trim().replace(/\s+/g, " ").slice(0, 30);
  return limpio.charAt(0).toUpperCase() + limpio.slice(1);
}

export interface CuentaResuelta {
  cuenta?: Cuenta;
  /** Se creó porque no existía. */
  creada?: boolean;
  error?: string;
}

/** Devuelve la cuenta pedida; si no existe, la crea (con saldo 0) y lo avisa. */
export function asegurarCuenta(ref: string, api: ApiIA, saldoInicial = 0): CuentaResuelta {
  const limpio = ref.trim();
  if (!limpio) return { error: "no dijo de qué cuenta" };
  const existente = buscarCuentaBorrosa(limpio, api.estado().cuentas);
  if (existente) return { cuenta: existente };
  if (limpio.length < 2 || !/[a-záéíóúñ]/i.test(limpio)) return { error: `«${limpio}» no parece el nombre de una cuenta` };
  const nombre = nombreBonito(limpio);
  api.agregarCuenta({ nombre, tipo: tipoSugerido(nombre), saldoInicial: Math.max(0, redondear(saldoInicial)) });
  const creada = api.estado().cuentas.find((c) => norm(c.nombre) === norm(nombre));
  return creada ? { cuenta: creada, creada: true } : { error: `no pude crear la cuenta «${nombre}»` };
}

const ok = (texto: string, cambio = true): Resultado => ({ ok: true, texto, cambio });
const fallo = (texto: string): Resultado => ({ ok: false, texto, cambio: false });

// ── periodos y consultas ─────────────────────────────────────────────────────

function sumarDias(iso: string, dias: number): string {
  const [a, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d + dias)).toISOString().slice(0, 10);
}

export function rangoPeriodo(periodo: string | undefined, hoy: string): { desde: string; hasta: string; etiqueta: string } {
  const [a, m] = hoy.split("-").map(Number);
  const p = periodo ?? "mes";
  if (p === "hoy") return { desde: hoy, hasta: hoy, etiqueta: "hoy" };
  if (p === "semana") {
    const dow = (new Date(`${hoy}T00:00:00Z`).getUTCDay() + 6) % 7; // lunes = 0
    return { desde: sumarDias(hoy, -dow), hasta: hoy, etiqueta: "esta semana" };
  }
  if (p === "mes_pasado") {
    const finMesAnterior = sumarDias(`${a}-${String(m).padStart(2, "0")}-01`, -1);
    return { desde: `${finMesAnterior.slice(0, 7)}-01`, hasta: finMesAnterior, etiqueta: "el mes pasado" };
  }
  if (p === "anio") return { desde: `${a}-01-01`, hasta: hoy, etiqueta: "este año" };
  if (p === "todo") return { desde: "0000-01-01", hasta: "9999-12-31", etiqueta: "en total" };
  return { desde: `${a}-${String(m).padStart(2, "0")}-01`, hasta: hoy, etiqueta: "este mes" };
}

function buscarCategoriaBorrosa(ref: string, categorias: Categoria[]): Categoria | undefined {
  const n = norm(ref);
  if (!n) return undefined;
  return (
    categorias.find((c) => c.id === ref || norm(c.nombre) === n) ??
    categorias.find((c) => norm(c.nombre).includes(n) || n.includes(norm(c.nombre))) ??
    categorias.find((c) => distancia(norm(c.nombre), n) <= (n.length >= 7 ? 2 : 1))
  );
}

export interface ConsultaIA {
  que: "gasto" | "ingreso" | "saldo" | "patrimonio" | "deudas";
  categoria?: string;
  cuenta?: string;
  persona?: string;
  periodo?: string;
}

function consultar(c: ConsultaIA, api: ApiIA): Resultado {
  const estado = api.estado();
  const hoy = api.hoy();

  if (c.que === "patrimonio" || c.que === "saldo") {
    const reales = cuentasElegibles(estado.cuentas);
    if (c.que === "saldo" && c.cuenta) {
      const cuenta = buscarCuentaBorrosa(c.cuenta, estado.cuentas);
      if (!cuenta) return fallo(`No encuentro la cuenta «${c.cuenta}». Tienes: ${reales.map((x) => x.nombre).join(", ") || "ninguna todavía"}.`);
      return ok(`${cuenta.nombre} tiene ${peso(api.saldoCuenta(cuenta))}.`, false);
    }
    if (reales.length === 0) return ok("Todavía no tienes cuentas.", false);
    const lineas = reales.map((x) => `${x.nombre} ${peso(api.saldoCuenta(x))}`);
    const total = estado.cuentas.filter((x) => !x.archivada).reduce((n, x) => n + api.saldoCuenta(x), 0);
    return ok(`${lineas.join(" · ")}. En total (con lo que te deben): ${peso(total)}.`, false);
  }

  if (c.que === "deudas") {
    const personas = agruparPorPersona(estado.prestamos, estado.abonosPrestamo, hoy).filter((p) => p.totalPendiente > 0.005);
    if (c.persona) {
      const clave = clavePersona(c.persona);
      const p = personas.find((x) => x.clave === clave || x.clave.includes(clave) || clave.includes(x.clave));
      return p ? ok(`${p.nombre} te debe ${peso(p.totalPendiente)}.`, false) : ok(`${c.persona} no te debe nada (o no tengo préstamos con ese nombre).`, false);
    }
    if (personas.length === 0) return ok("Nadie te debe nada ahora mismo.", false);
    const total = personas.reduce((n, p) => n + p.totalPendiente, 0);
    return ok(`Te deben ${peso(total)}: ${personas.map((p) => `${p.nombre} ${peso(p.totalPendiente)}`).join(" · ")}.`, false);
  }

  // gasto / ingreso
  const { desde, hasta, etiqueta } = rangoPeriodo(c.periodo, hoy);
  let movs = estado.movimientos.filter((m) => m.tipo === c.que && m.fecha >= desde && m.fecha <= hasta);
  let detalle = "";
  if (c.categoria) {
    const cat = buscarCategoriaBorrosa(c.categoria, estado.categorias);
    if (!cat) return fallo(`No encuentro la categoría «${c.categoria}».`);
    movs = movs.filter((m) => m.categoriaId === cat.id);
    detalle += ` en ${cat.nombre}`;
  }
  if (c.cuenta) {
    const cuenta = buscarCuentaBorrosa(c.cuenta, estado.cuentas);
    if (!cuenta) return fallo(`No encuentro la cuenta «${c.cuenta}».`);
    movs = movs.filter((m) => m.cuentaId === cuenta.id);
    detalle += ` con ${cuenta.nombre}`;
  }
  const total = movs.reduce((n, m) => n + m.monto, 0);
  const verbo = c.que === "gasto" ? "Gastaste" : "Te entraron";
  if (movs.length === 0) return ok(`${c.que === "gasto" ? "No registras gastos" : "No registras ingresos"}${detalle} ${etiqueta}.`, false);
  return ok(`${verbo} ${peso(total)}${detalle} ${etiqueta} (${movs.length} ${movs.length === 1 ? "movimiento" : "movimientos"}).`, false);
}

// ── acciones que modifican datos ─────────────────────────────────────────────

function saldoCuentaAccion(acc: Record<string, unknown>, api: ApiIA): Resultado {
  const ref = String(acc.cuenta ?? "");
  const saldo = Number(acc.saldo);
  const modo = acc.modo === "actual" ? "actual" : "inicial";
  if (!Number.isFinite(saldo) || saldo < 0) return fallo("El saldo no es válido.");
  let cuenta = buscarCuentaBorrosa(ref, api.estado().cuentas);
  let prefijo = "";
  if (!cuenta) {
    const nueva = asegurarCuenta(ref, api, modo === "inicial" ? saldo : 0);
    if (!nueva.cuenta) return fallo(`No pude ${modo === "inicial" ? "poner el saldo" : "ajustar el saldo"}: ${nueva.error ?? "cuenta no encontrada"}.`);
    cuenta = nueva.cuenta;
    prefijo = `Esa cuenta no existía, así que creé «${cuenta.nombre}». `;
    if (modo === "inicial") return ok(`${prefijo}Quedó con saldo inicial de ${peso(saldo)} (hoy muestra ${peso(api.saldoCuenta(cuenta))}).`);
  }
  const antes = api.saldoCuenta(cuenta);
  const nuevoInicial = modo === "inicial" ? saldo : redondear(cuenta.saldoInicial + (saldo - antes));
  api.actualizarCuenta(cuenta.id, { saldoInicial: nuevoInicial });
  const despues = api.estado().cuentas.find((x) => x.id === cuenta!.id);
  if (!despues) return fallo("No pude confirmar el cambio de saldo.");
  const real = api.saldoCuenta(despues);
  if (modo === "actual" && Math.abs(real - saldo) > 0.5) return fallo(`No logré dejar ${cuenta.nombre} en ${peso(saldo)}: hoy muestra ${peso(real)}.`);
  return ok(
    modo === "inicial"
      ? `${prefijo}${cuenta.nombre}: saldo inicial ${peso(despues.saldoInicial)}. Hoy muestra ${peso(real)}.`
      : `${prefijo}${cuenta.nombre} ahora muestra ${peso(real)} (antes ${peso(antes)}). Lo ajusté sin contarlo como ingreso ni gasto.`
  );
}

function editarCuentaAccion(acc: Record<string, unknown>, api: ApiIA): Resultado {
  const cuenta = buscarCuentaBorrosa(String(acc.cuenta ?? ""), api.estado().cuentas);
  if (!cuenta) return fallo(`No encuentro la cuenta «${String(acc.cuenta ?? "")}».`);
  const partes: string[] = [];
  if (typeof acc.nombre === "string" && acc.nombre.trim() && norm(acc.nombre) !== norm(cuenta.nombre)) {
    const nuevo = nombreBonito(acc.nombre);
    if (api.estado().cuentas.some((c) => c.id !== cuenta.id && norm(c.nombre) === norm(nuevo))) return fallo(`Ya existe una cuenta llamada «${nuevo}».`);
    api.actualizarCuenta(cuenta.id, { nombre: nuevo });
    partes.push(`«${cuenta.nombre}» ahora se llama «${nuevo}»`);
  }
  if (typeof acc.archivar === "boolean") {
    api.archivarCuenta(cuenta.id, acc.archivar);
    partes.push(`${cuenta.nombre} ${acc.archivar ? "quedó archivada" : "volvió a estar activa"}`);
  }
  return partes.length ? ok(`${partes.join(" y ")}.`) : fallo("No había nada que cambiar en esa cuenta.");
}

function prestamoAccion(acc: Record<string, unknown>, api: ApiIA): Resultado {
  const persona = String(acc.persona ?? "").trim();
  const monto = redondear(Number(acc.monto));
  if (!persona || !(monto > 0)) return fallo("Para anotar un préstamo necesito a quién y cuánto.");
  const origen = asegurarCuenta(String(acc.cuenta ?? ""), api);
  if (!origen.cuenta) return fallo(`No pude anotar el préstamo a ${persona}: ${origen.error}.`);
  const id = api.crearPrestamo({
    persona,
    capital: monto,
    fecha: typeof acc.fecha === "string" && /^\d{4}-\d{2}-\d{2}$/.test(acc.fecha) ? acc.fecha : api.hoy(),
    cuentaId: origen.cuenta.id,
    interes: typeof acc.interes === "number" ? acc.interes : undefined,
    limite: typeof acc.limite === "string" ? acc.limite : undefined,
    nota: typeof acc.nota === "string" ? acc.nota : undefined,
  });
  if (!id || !api.estado().prestamos.some((p) => p.id === id)) return fallo(`No pude guardar el préstamo a ${persona}.`);
  const total = agruparPorPersona(api.estado().prestamos, api.estado().abonosPrestamo, api.hoy()).find((p) => p.clave === clavePersona(persona));
  return ok(
    `${origen.creada ? `Creé la cuenta «${origen.cuenta.nombre}» (no existía). ` : ""}Préstamo de ${peso(monto)} a ${persona} desde ${origen.cuenta.nombre}.${
      total ? ` En total ${persona} te debe ${peso(total.totalPendiente)}.` : ""
    }`
  );
}

function cobroAccion(acc: Record<string, unknown>, api: ApiIA): Resultado {
  const persona = String(acc.persona ?? "").trim();
  const monto = redondear(Number(acc.monto));
  if (!persona || !(monto > 0)) return fallo("Para anotar un cobro necesito quién pagó y cuánto.");
  const clave = clavePersona(persona);
  const hoy = api.hoy();
  const fichas = agruparPorPersona(api.estado().prestamos, api.estado().abonosPrestamo, hoy).filter((p) => p.totalPendiente > 0.005);
  const ficha = fichas.find((p) => p.clave === clave) ?? fichas.find((p) => p.clave.includes(clave) || clave.includes(p.clave));
  if (!ficha) {
    const conocidos = fichas.map((p) => p.nombre).join(", ");
    return fallo(`No encuentro un préstamo pendiente de ${persona}.${conocidos ? ` Tienes pendientes con: ${conocidos}.` : " No tienes préstamos pendientes."}`);
  }
  if (monto > ficha.totalPendiente + 0.5) {
    return fallo(`${ficha.nombre} solo te debe ${peso(ficha.totalPendiente)} y me dijiste ${peso(monto)}. No registré nada; dime el monto correcto.`);
  }
  let destino: Cuenta | undefined;
  if (typeof acc.cuenta === "string" && acc.cuenta.trim()) {
    const r = asegurarCuenta(acc.cuenta, api);
    if (!r.cuenta) return fallo(`No pude registrar el cobro: ${r.error}.`);
    destino = r.cuenta;
  }
  let restante = monto;
  let interesExplicito = typeof acc.interes === "number" ? Math.min(Math.max(0, acc.interes), monto) : null;
  const detalles: string[] = [];
  for (const item of [...ficha.prestamos].filter((x) => !x.estado.saldado).sort((a, b) => (a.prestamo.fecha < b.prestamo.fecha ? -1 : 1))) {
    if (restante < 0.005) break;
    const porcion = Math.min(restante, item.estado.totalPendiente);
    let reparto = sugerirReparto(item.estado, porcion);
    if (interesExplicito !== null) {
      const interes = Math.min(interesExplicito, porcion);
      reparto = { interes: redondear(interes), capital: redondear(Math.min(porcion - interes, item.estado.capitalPendiente)) };
      interesExplicito -= interes;
    }
    const cuentaId = destino?.id ?? cuentasElegibles(api.estado().cuentas).find((c) => c.id === item.prestamo.cuentaId)?.id ?? cuentasElegibles(api.estado().cuentas)[0]?.id;
    if (!cuentaId) return fallo("No tienes una cuenta a la que pueda entrar el dinero.");
    const r = api.registrarAbonoPrestamo(item.prestamo.id, { fecha: hoy, capital: reparto.capital, interes: reparto.interes, cuentaId });
    if (!r.ok) return fallo(`No pude registrar el cobro: ${r.error}`);
    restante = redondear(restante - reparto.capital - reparto.interes);
    detalles.push(`${peso(reparto.capital + reparto.interes)}`);
  }
  const despues = agruparPorPersona(api.estado().prestamos, api.estado().abonosPrestamo, hoy).find((p) => p.clave === ficha.clave);
  const pendiente = despues?.totalPendiente ?? 0;
  return ok(
    `Cobro de ${peso(monto - restante)} a ${ficha.nombre}${destino ? ` en ${destino.nombre}` : ""}. ${
      pendiente < 0.005 ? "Con eso queda saldado." : `Aún te debe ${peso(pendiente)}.`
    }`
  );
}

/**
 * Ejecuta una acción nueva. Devuelve null si el tipo no es de este módulo (lo maneja el código anterior).
 * Las acciones «cuenta» de una cuenta que ya existe no fallan en silencio: se tratan como ajuste de saldo inicial.
 */
export function ejecutarNueva(acc: Record<string, unknown>, api: ApiIA): Resultado | null {
  switch (acc.tipo) {
    case "saldoCuenta":
      return saldoCuentaAccion(acc, api);
    case "editarCuenta":
      return editarCuentaAccion(acc, api);
    case "prestamo":
      return prestamoAccion(acc, api);
    case "cobro":
      return cobroAccion(acc, api);
    case "consulta":
      return acc.consulta && typeof acc.consulta === "object" ? consultar(acc.consulta as ConsultaIA, api) : fallo("No entendí la consulta.");
    case "cuenta": {
      const c = (acc.cuenta ?? {}) as { nombre?: unknown; tipo?: unknown; saldoInicial?: unknown };
      const nombre = String(c.nombre ?? "").trim();
      if (!nombre) return fallo("Para crear una cuenta necesito el nombre.");
      const existente = buscarCuentaBorrosa(nombre, api.estado().cuentas);
      const saldo = Math.max(0, redondear(Number(c.saldoInicial) || 0));
      if (existente) {
        if (saldo > 0 && Math.abs(existente.saldoInicial - saldo) > 0.5) {
          return saldoCuentaAccion({ cuenta: existente.id, saldo, modo: "inicial" }, api);
        }
        return ok(`La cuenta «${existente.nombre}» ya existía, no hice cambios.`, false);
      }
      const tipo = c.tipo === "efectivo" || c.tipo === "tarjeta" || c.tipo === "banco" ? c.tipo : tipoSugerido(nombre);
      api.agregarCuenta({ nombre: nombreBonito(nombre), tipo, saldoInicial: saldo });
      const creada = api.estado().cuentas.find((x) => norm(x.nombre) === norm(nombre));
      return creada
        ? ok(`Creé la cuenta «${creada.nombre}»${saldo > 0 ? ` con saldo inicial de ${peso(saldo)}` : ""}.`)
        : fallo(`No pude crear la cuenta «${nombre}».`);
    }
    default:
      return null;
  }
}

/** Frases con las que la IA da algo por hecho. Si dice esto y no se ejecutó nada, se avisa. */
const RE_AFIRMA_HECHO = new RegExp(
  "(?<![a-záéíóúñ])(?:list[oa]s?|hecho|hice|registr[eé]|anot[eé]|cre[eé]|cambi[eé]|actualic[eé]|borr[eé]|pas[eé]|transfer[ií]|dej[eé]|abon[eé]|marqu[eé]|guard[eé]|qued[oó]|ya (?:est[aá]|qued[oó]))(?![a-záéíóúñ])",
  "i"
);

export function afirmaHaberHecho(texto: string): boolean {
  return RE_AFIRMA_HECHO.test(texto);
}
