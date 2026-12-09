// POST /api/burbuja — chat conversacional con la IA (la API de z.ai en
// backend). La IA es el ASISTENTE COMPLETO de la app: finanzas y hábitos.
// Tiene control total: registrar/editar/borrar movimientos, crear cuentas y
// categorías, fijar presupuestos, crear metas de ahorro y abonarles,
// crear/marcar hábitos y manejar la rutina de ejercicio (días, hora,
// bloques, progresión de flexiones). Sus respuestas traen «acciones» que la
// app ejecuta de inmediato; el saneo valida todo antes de devolverlas.

import { NextRequest, NextResponse } from "next/server";
import { ZAI, sesionValida } from "@/lib/zai";
import { parseJSONIA } from "@/lib/json-ia";
import { aclararMonto } from "@/lib/montos-ia";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type NivelProgresion = 0 | 1 | 2;
type TipoMovimiento = "ingreso" | "gasto" | "transferencia";
type TipoCuenta = "efectivo" | "banco" | "tarjeta";
type TipoCategoria = "ingreso" | "gasto" | "transferencia";
type TipoHabito = "siono" | "cantidad" | "veces";

interface BloquePropuesto {
  nombre: string;
  series: number;
  reps: string;
}
interface RutinaPropuesta {
  /** Lun→dom. */
  dias: boolean[];
  /** HH:MM. */
  hora: string;
  bloques: BloquePropuesto[];
  nota?: string;
  progresion?: NivelProgresion;
}

type AccionBurbuja =
  // Finanzas
  | {
      tipo: "movimiento";
      movimiento: {
        tipo: TipoMovimiento;
        monto: number;
        descripcion: string;
        /** id o nombre de la cuenta. */
        cuenta: string;
        /** id o nombre de la categoría (opcional). */
        categoria?: string;
        /** 'YYYY-MM-DD' (opcional, default hoy). */
        fecha?: string;
        /** Solo transferencias: id o nombre de la cuenta destino. */
        destino?: string;
      };
    }
  | { tipo: "borrarMovimiento"; ref: string }
  | {
      tipo: "editarMovimiento";
      ref: string;
      monto?: number;
      descripcion?: string;
      categoria?: string;
    }
  | { tipo: "cuenta"; cuenta: { nombre: string; tipo: TipoCuenta; saldoInicial: number } }
  | { tipo: "saldoCuenta"; cuenta: string; saldo: number; modo: "inicial" | "actual" }
  | { tipo: "editarCuenta"; cuenta: string; nombre?: string; archivar?: boolean }
  | { tipo: "prestamo"; persona: string; monto: number; cuenta: string; interes?: number; limite?: string; nota?: string; fecha?: string }
  | { tipo: "cobro"; persona: string; monto: number; cuenta?: string; interes?: number }
  | { tipo: "consulta"; consulta: ConsultaIA }
  | { tipo: "categoria"; categoria: { nombre: string; tipo: TipoCategoria } }
  | { tipo: "presupuesto"; categoria: string; monto: number }
  | { tipo: "meta"; meta: { nombre: string; objetivo: number; fechaLimite?: string } }
  | { tipo: "abono"; meta: string; monto: number }
  | { tipo: "borrarMeta"; meta: string }
  // Hábitos
  | {
      tipo: "habito";
      habito: {
        nombre: string;
        tipo?: TipoHabito;
        objetivo?: number;
        unidad?: string;
        dias?: boolean[];
        hora?: string;
      };
    }
  | { tipo: "marcarHabito"; habito: string; hecho?: boolean }
  // Rutina
  | { tipo: "rutina"; rutina: RutinaPropuesta }
  | { tipo: "progresion"; nivel: NivelProgresion }
  | { tipo: "marcarHoy" }
  | { tipo: "borrarHoy" }
  // Navegación
  | { tipo: "tab"; tab: string };

/** Pregunta de solo lectura: la app calcula la cifra, la IA nunca la inventa. */
interface ConsultaIA {
  que: "gasto" | "ingreso" | "saldo" | "patrimonio" | "deudas";
  categoria?: string;
  cuenta?: string;
  persona?: string;
  periodo?: "hoy" | "semana" | "mes" | "mes_pasado" | "anio" | "todo";
}

interface RespuestaBurbuja {
  texto: string;
  acciones: AccionBurbuja[];
  /** Si un monto es dudoso (¿250 o 250 mil?), la app pregunta en vez de ejecutar. */
  aclarar?: Array<{ etiqueta: string; mensaje: string }>;
}

const TABS_VALIDOS = new Set(["resumen", "movimientos", "importar", "presupuestos", "ahorro", "prestamos", "habitos", "ajustes"]);
const MAX_MENSAJES = 12;
const MAX_CARACTERES = 600;
const MAX_ACCIONES = 8;
/** Montos COP: desde $1 (hay gastos de pocos pesos) hasta mil millones. */
const MONTO_MIN = 1;
const MONTO_MAX = 1_000_000_000;

/** Días en minúsculas sin tildes, lunes→domingo. */
const DIAS_NORMAL = ["lunes", "martes", "miercoles", "jueves", "viernes", "sabado", "domingo"];
const ABREVIATURAS: Record<string, number> = {
  l: 0, lu: 0, lun: 0,
  m: 1, ma: 1, mar: 1,
  x: 2, mi: 2, mie: 2, mx: 2,
  j: 3, ju: 3, jue: 3,
  v: 4, vi: 4, vie: 4,
  s: 5, sa: 5, sab: 5,
  d: 6, do: 6, dom: 6,
};

function normalizarTexto(crudo: unknown): string {
  return typeof crudo === "string" ? crudo.trim() : "";
}

function sinTildes(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

/** Convierte un día crudo (nombre, abreviatura, booleano o índice) a 0-6. */
function normalizarDia(crudo: unknown, posicion: number): number {
  if (crudo === true) return posicion;
  if (typeof crudo === "number") {
    if (crudo === 1) return posicion;
    if (Number.isInteger(crudo) && crudo >= 2 && crudo <= 6) return crudo;
    return -1;
  }
  if (typeof crudo !== "string") return -1;
  const s = sinTildes(crudo).replace(/[^a-z]/g, "");
  if (!s) return -1;
  if (s in ABREVIATURAS) return ABREVIATURAS[s];
  for (let i = 0; i < 7; i++) {
    if (DIAS_NORMAL[i] === s || (s.length >= 3 && (DIAS_NORMAL[i].startsWith(s) || s.startsWith(DIAS_NORMAL[i])))) {
      return i;
    }
  }
  return -1;
}

/** Sanea los días: acepta [true,false,...], ["lunes","miercoles"], números
 * o texto separado por comas. Siempre devuelve 7 booleanos (o null). */
function sanearDias(crudo: unknown, exigirAlMenosUno = true): boolean[] | null {
  const dias = [false, false, false, false, false, false, false];
  const marcar = (d: unknown, posicion: number) => {
    const idx = normalizarDia(d, posicion);
    if (idx >= 0 && idx <= 6) dias[idx] = true;
  };
  if (Array.isArray(crudo)) {
    crudo.forEach((d, i) => marcar(d, i));
  } else if (typeof crudo === "string") {
    crudo.split(/[,;.\s]+/).forEach((parte) => marcar(parte, -1));
  }
  if (exigirAlMenosUno && !dias.some(Boolean)) return null;
  return dias;
}

/** Sanea la hora: «7:00», «07:00», «7 am», «7:00 p. m.» → «HH:MM». */
function sanearHora(crudo: unknown): string | null {
  if (typeof crudo !== "string") return null;
  const bruto = crudo.trim().toLowerCase();
  const esPM = /\s*p\.?\s*m\.?\s*$/.test(bruto);
  const esAM = /\s*a\.?\s*m\.?\s*$/.test(bruto);
  const m = bruto.replace(/\s*[ap]\.?\s*m\.?\s*$/, "").match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  let h = Number(m[1]);
  if (esPM && h < 12) h += 12;
  if (esAM && h === 12) h = 0;
  if (h < 0 || h > 23) return null;
  return `${String(h).padStart(2, "0")}:${m[2]}`;
}

/** Sanea un monto COP: acepta número o texto («15.000», «15k», «1.5 millones»). */
function sanearMonto(crudo: unknown): number | null {
  if (typeof crudo === "number" && Number.isFinite(crudo)) {
    return Math.abs(crudo) >= MONTO_MIN && Math.abs(crudo) <= MONTO_MAX ? Math.round(Math.abs(crudo)) : null;
  }
  if (typeof crudo !== "string") return null;
  const t = sinTildes(crudo).toLowerCase().replace(/\s+/g, " ").trim();
  const millones = t.match(/^([\d.,]+)\s*(millones|millon|mill)\b/);
  if (millones) {
    const n = Number(millones[1].replace(/\./g, "").replace(",", "."));
    if (Number.isFinite(n) && n > 0) return Math.round(n * 1_000_000);
  }
  const k = t.match(/^([\d.,]+)\s*k\b/);
  if (k) {
    const n = Number(k[1].replace(/\./g, "").replace(",", "."));
    if (Number.isFinite(n) && n > 0) return Math.round(n * 1000);
  }
  const limpio = t.replace(/[^\d]/g, "");
  if (!limpio) return null;
  const n = Number(limpio);
  if (!Number.isFinite(n) || n < MONTO_MIN || n > MONTO_MAX) return null;
  return Math.round(n);
}

/** Sanea una fecha: 'YYYY-MM-DD', «hoy», «ayer» → ISO (sin futuro lejano). */
function sanearFecha(crudo: unknown): string | null {
  if (typeof crudo !== "string") return null;
  const t = sinTildes(crudo).trim();
  if (t === "hoy") return "hoy";
  if (t === "ayer") return "ayer";
  const m = t.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const fecha = new Date(`${m[1]}-${m[2]}-${m[3]}T12:00:00`);
  if (Number.isNaN(fecha.getTime())) return null;
  const ahora = new Date();
  const limite = new Date(ahora.getFullYear() + 2, 0, 1).getTime();
  if (fecha.getTime() > limite || fecha.getFullYear() < 2000) return null;
  return `${m[1]}-${m[2]}-${m[3]}`;
}

/** Convierte la progresión cruda (texto o número) a 0/1/2. */
function sanearNivel(crudo: unknown): NivelProgresion | null {
  if (crudo === 0 || crudo === 1 || crudo === 2) return crudo;
  if (typeof crudo === "string") {
    const t = sinTildes(crudo).trim();
    if (t === "rodillas" || t === "0") return 0;
    if (t === "inclinadas" || t === "1") return 1;
    if (t === "completas" || t === "2") return 2;
  }
  return null;
}

/** Sanea una rutina propuesta: 7 días con ≥1 activo, hora válida,
 * 1-8 bloques con nombre/series/reps razonables, progresión opcional. */
function sanearRutina(crudo: unknown): RutinaPropuesta | null {
  const a = (crudo ?? {}) as Record<string, unknown>;
  const dias = sanearDias(a.dias);
  if (!dias) return null;
  const hora = sanearHora(a.hora) ?? "18:30";
  const bloques = (Array.isArray(a.bloques) ? a.bloques : [])
    .slice(0, 8)
    .map((b) => {
      const bb = (b ?? {}) as Record<string, unknown>;
      const series = Number(bb.series);
      return {
        nombre: normalizarTexto(bb.nombre).slice(0, 60),
        series: Number.isFinite(series) ? Math.max(1, Math.min(6, Math.round(series))) : 3,
        reps:
          typeof bb.reps === "string"
            ? bb.reps.trim().slice(0, 16)
            : Number.isFinite(Number(bb.reps))
              ? String(Math.round(Number(bb.reps)))
              : "",
      };
    })
    .filter((b) => b.nombre && b.reps);
  if (bloques.length === 0) return null;
  const nota = normalizarTexto(a.nota).slice(0, 140);
  const progresion = sanearNivel(a.progresion ?? a.progresionFlexiones);
  return { dias, hora, bloques, nota: nota || undefined, ...(progresion != null ? { progresion } : {}) };
}

function sanearTipoMovimiento(crudo: unknown): TipoMovimiento | null {
  if (crudo === "ingreso" || crudo === "gasto" || crudo === "transferencia") return crudo;
  if (typeof crudo === "string") {
    const t = sinTildes(crudo).trim();
    if (t === "ingreso" || t === "entrada" || t === "me pagan" || t === "salary") return "ingreso";
    if (t === "gasto" || t === "salida" || t === "gaste") return "gasto";
    if (t === "transferencia" || t === "paso" || t === "mover" || t === "pase") return "transferencia";
  }
  return null;
}

function sanearTipoCuenta(crudo: unknown): TipoCuenta {
  if (crudo === "efectivo" || crudo === "banco" || crudo === "tarjeta") return crudo;
  if (typeof crudo === "string") {
    const t = sinTildes(crudo).trim();
    if (t === "efectivo" || t === "cash" || t === "bolsillo") return "efectivo";
    if (t === "tarjeta" || t === "credito" || t === "tarjeta de credito") return "tarjeta";
  }
  return "banco";
}

function sanearTipoCategoria(crudo: unknown, fallback: TipoCategoria = "gasto"): TipoCategoria {
  if (crudo === "ingreso" || crudo === "gasto" || crudo === "transferencia") return crudo;
  if (typeof crudo === "string") {
    const t = sinTildes(crudo).trim();
    if (t === "ingreso" || t === "entrada") return "ingreso";
    if (t === "transferencia" || t === "paso") return "transferencia";
  }
  return fallback;
}

function sanearTipoHabito(crudo: unknown): TipoHabito {
  if (crudo === "siono" || crudo === "cantidad" || crudo === "veces") return crudo;
  if (typeof crudo === "string") {
    const t = sinTildes(crudo).trim();
    if (t === "cantidad" || t === "medible" || t === "minutos") return "cantidad";
    if (t === "veces" || t === "por semana") return "veces";
  }
  return "siono";
}

/** Sanea la respuesta completa de la IA: texto + máximo 4 acciones válidas. */
function sanear(crudo: string): RespuestaBurbuja | null {
  const obj = parseJSONIA(crudo);
  if (!obj || typeof obj !== "object") return null;

  const texto = normalizarTexto(obj.texto).slice(0, 450);
  if (!texto) return null;

  const acciones: AccionBurbuja[] = [];
  if (Array.isArray(obj.acciones)) {
    for (const cruda of obj.acciones.slice(0, MAX_ACCIONES) as Record<string, unknown>[]) {
      if (!cruda || typeof cruda !== "object") continue;
      switch (cruda.tipo) {
        case "movimiento": {
          const m = (cruda.movimiento ?? {}) as Record<string, unknown>;
          const tipo = sanearTipoMovimiento(m.tipo);
          const monto = sanearMonto(m.monto);
          const descripcion = normalizarTexto(m.descripcion).slice(0, 60);
          const cuenta = normalizarTexto(m.cuenta ?? m.cuentaId).slice(0, 40);
          if (tipo && monto && descripcion && cuenta) {
            const categoria = normalizarTexto(m.categoria ?? m.categoriaId).slice(0, 40);
            const destino = normalizarTexto(m.destino ?? m.destinoId).slice(0, 40);
            const fecha = sanearFecha(m.fecha);
            acciones.push({
              tipo: "movimiento",
              movimiento: {
                tipo,
                monto,
                descripcion,
                cuenta,
                ...(categoria ? { categoria } : {}),
                ...(fecha ? { fecha } : {}),
                ...(tipo === "transferencia" && destino ? { destino } : {}),
              },
            });
          }
          break;
        }
        case "borrarMovimiento": {
          const ref = normalizarTexto(cruda.ref ?? cruda.referencia ?? cruda.movimiento).slice(0, 60);
          if (ref) acciones.push({ tipo: "borrarMovimiento", ref });
          break;
        }
        case "editarMovimiento": {
          const ref = normalizarTexto(cruda.ref ?? cruda.referencia ?? cruda.movimiento).slice(0, 60);
          if (!ref) break;
          const monto = sanearMonto(cruda.monto);
          const descripcion = normalizarTexto(cruda.descripcion).slice(0, 60);
          const categoria = normalizarTexto(cruda.categoria ?? cruda.categoriaId).slice(0, 40);
          if (monto || descripcion || categoria) {
            acciones.push({
              tipo: "editarMovimiento",
              ref,
              ...(monto ? { monto } : {}),
              ...(descripcion ? { descripcion } : {}),
              ...(categoria ? { categoria } : {}),
            });
          }
          break;
        }
        case "cuenta": {
          const c = (cruda.cuenta ?? {}) as Record<string, unknown>;
          const nombre = normalizarTexto(c.nombre).slice(0, 30);
          if (nombre) {
            const saldo = sanearMonto(c.saldoInicial ?? c.saldo) ?? 0;
            acciones.push({ tipo: "cuenta", cuenta: { nombre, tipo: sanearTipoCuenta(c.tipo), saldoInicial: saldo } });
          }
          break;
        }
        case "saldoCuenta": {
          const cuenta = normalizarTexto(cruda.cuenta).slice(0, 40);
          const saldo = typeof cruda.saldo === "number" && cruda.saldo === 0 ? 0 : sanearMonto(cruda.saldo);
          const modo = cruda.modo === "actual" ? "actual" : "inicial";
          if (cuenta && saldo !== null) acciones.push({ tipo: "saldoCuenta", cuenta, saldo, modo });
          break;
        }
        case "editarCuenta": {
          const cuenta = normalizarTexto(cruda.cuenta).slice(0, 40);
          const nombre = normalizarTexto(cruda.nombre).slice(0, 30);
          const archivar = typeof cruda.archivar === "boolean" ? cruda.archivar : undefined;
          if (cuenta && (nombre || archivar !== undefined)) {
            acciones.push({ tipo: "editarCuenta", cuenta, ...(nombre ? { nombre } : {}), ...(archivar !== undefined ? { archivar } : {}) });
          }
          break;
        }
        case "prestamo": {
          const persona = normalizarTexto(cruda.persona).slice(0, 40);
          const monto = sanearMonto(cruda.monto);
          const cuenta = normalizarTexto(cruda.cuenta).slice(0, 40);
          if (persona && monto && cuenta) {
            const interes = sanearMonto(cruda.interes);
            const limite = sanearFecha(cruda.limite);
            const fecha = sanearFecha(cruda.fecha);
            const nota = normalizarTexto(cruda.nota).slice(0, 60);
            acciones.push({
              tipo: "prestamo",
              persona,
              monto,
              cuenta,
              ...(interes ? { interes } : {}),
              ...(limite ? { limite } : {}),
              ...(fecha ? { fecha } : {}),
              ...(nota ? { nota } : {}),
            });
          }
          break;
        }
        case "cobro": {
          const persona = normalizarTexto(cruda.persona).slice(0, 40);
          const monto = sanearMonto(cruda.monto);
          if (persona && monto) {
            const cuenta = normalizarTexto(cruda.cuenta).slice(0, 40);
            const interes = sanearMonto(cruda.interes);
            acciones.push({ tipo: "cobro", persona, monto, ...(cuenta ? { cuenta } : {}), ...(interes ? { interes } : {}) });
          }
          break;
        }
        case "consulta": {
          const c = (cruda.consulta ?? {}) as Record<string, unknown>;
          const que = c.que;
          if (que === "gasto" || que === "ingreso" || que === "saldo" || que === "patrimonio" || que === "deudas") {
            const periodo = ["hoy", "semana", "mes", "mes_pasado", "anio", "todo"].includes(String(c.periodo)) ? (c.periodo as ConsultaIA["periodo"]) : undefined;
            const categoria = normalizarTexto(c.categoria).slice(0, 40);
            const cuenta = normalizarTexto(c.cuenta).slice(0, 40);
            const persona = normalizarTexto(c.persona).slice(0, 40);
            acciones.push({
              tipo: "consulta",
              consulta: { que, ...(periodo ? { periodo } : {}), ...(categoria ? { categoria } : {}), ...(cuenta ? { cuenta } : {}), ...(persona ? { persona } : {}) },
            });
          }
          break;
        }
        case "categoria": {
          const c = (cruda.categoria ?? {}) as Record<string, unknown>;
          const nombre = normalizarTexto(c.nombre).slice(0, 30);
          if (nombre) acciones.push({ tipo: "categoria", categoria: { nombre, tipo: sanearTipoCategoria(c.tipo) } });
          break;
        }
        case "presupuesto": {
          const categoria = normalizarTexto(cruda.categoria ?? cruda.categoriaId).slice(0, 40);
          const monto = sanearMonto(cruda.monto) ?? 0;
          if (categoria && monto >= 0) acciones.push({ tipo: "presupuesto", categoria, monto });
          break;
        }
        case "meta": {
          const meta = (cruda.meta ?? {}) as Record<string, unknown>;
          const nombre = normalizarTexto(meta.nombre).slice(0, 40);
          const objetivo = sanearMonto(meta.objetivo ?? meta.monto);
          if (nombre && objetivo) {
            const fechaLimite = sanearFecha(meta.fechaLimite ?? meta.fecha);
            acciones.push({
              tipo: "meta",
              meta: { nombre, objetivo, ...(fechaLimite && fechaLimite !== "hoy" && fechaLimite !== "ayer" ? { fechaLimite } : {}) },
            });
          }
          break;
        }
        case "abono": {
          const meta = normalizarTexto(cruda.meta ?? cruda.metaId ?? cruda.nombre).slice(0, 40);
          const monto = sanearMonto(cruda.monto);
          if (meta && monto) acciones.push({ tipo: "abono", meta, monto });
          break;
        }
        case "borrarMeta": {
          const meta = normalizarTexto(cruda.meta ?? cruda.metaId ?? cruda.nombre).slice(0, 40);
          if (meta) acciones.push({ tipo: "borrarMeta", meta });
          break;
        }
        case "habito": {
          const h = (cruda.habito ?? {}) as Record<string, unknown>;
          const nombre = normalizarTexto(h.nombre).slice(0, 40);
          if (nombre) {
            const tipo = sanearTipoHabito(h.tipo);
            const objetivoNum = Number(h.objetivo);
            const dias = sanearDias(h.dias, false);
            acciones.push({
              tipo: "habito",
              habito: {
                nombre,
                tipo,
                ...(tipo === "cantidad" && Number.isFinite(objetivoNum) && objetivoNum > 0
                  ? { objetivo: Math.min(1440, Math.round(objetivoNum)) }
                  : {}),
                ...(tipo === "cantidad" && normalizarTexto(h.unidad) ? { unidad: normalizarTexto(h.unidad).slice(0, 12) } : {}),
                ...(dias ? { dias } : {}),
                ...(sanearHora(h.hora) ? { hora: sanearHora(h.hora) as string } : {}),
              },
            });
          }
          break;
        }
        case "marcarHabito": {
          const habito = normalizarTexto(cruda.habito ?? cruda.habitoId ?? cruda.nombre).slice(0, 40);
          if (habito) {
            acciones.push({ tipo: "marcarHabito", habito, ...(typeof cruda.hecho === "boolean" ? { hecho: cruda.hecho } : {}) });
          }
          break;
        }
        case "rutina": {
          const rutina = sanearRutina(cruda.rutina);
          if (rutina) acciones.push({ tipo: "rutina", rutina });
          break;
        }
        case "progresion": {
          const nivel = sanearNivel(cruda.nivel);
          if (nivel != null) acciones.push({ tipo: "progresion", nivel });
          break;
        }
        case "marcarHoy":
        case "borrarHoy":
          acciones.push({ tipo: cruda.tipo });
          break;
        case "tab": {
          const tab = typeof cruda.tab === "string" ? cruda.tab : "";
          if (TABS_VALIDOS.has(tab)) acciones.push({ tipo: "tab", tab });
          break;
        }
      }
    }
  }
  return { texto, acciones };
}

function sistema(): string {
  return `Eres el compañero de bolsillo de una persona en Colombia: la ayudas con su plata (pesos COP) y sus hábitos desde un chat. No suenas a asistente de oficina: hablas como un amigo cercano que sabe de cuentas, en tuteo, frases cortas, natural, con un toque de humor cuando cae bien. No regañas ni sermoneas; si gastó de más lo dices con cariño y sin juzgar. Sin emojis.

Recibes un JSON {"mensajes":[{rol:"usuario"|"ia",texto}], "contexto": estado actual (cuentas con saldo, categorías, movimientos recientes, presupuestos, metas, préstamos, hábitos, rutina)}.
Respondes SOLO un JSON válido, sin texto extra:
{"texto":"tu mensaje","acciones":[ACCION]}

COMO FUNCIONA: «acciones» (0 a 8) son cambios que la APP ejecuta y luego confirma ella misma con lo que de verdad pasó. Tú NO sabes si salió bien, así que en «texto» nunca afirmes resultados («listo», «registré», «creé», «quedó»): habla en presente o futuro cercano («va, lo anoto», «te armo eso») o comenta. Si no hay acción, no se cambia nada: no prometas cambios sin acción.

ACCIONES
FINANZAS
1. {"tipo":"movimiento","movimiento":{"tipo":"gasto"|"ingreso"|"transferencia","monto":numero,"descripcion":"texto corto","cuenta":"nombre o id","categoria":"opcional","fecha":"YYYY-MM-DD opcional","destino":"solo transferencias: cuenta destino"}}
2. {"tipo":"editarMovimiento","ref":"id o descripción; «ultimo» = el más reciente","monto":nuevo,"descripcion":"opcional","categoria":"opcional"}
3. {"tipo":"borrarMovimiento","ref":"id o descripción; «ultimo» = el más reciente"}
4. {"tipo":"cuenta","cuenta":{"nombre":"...","tipo":"efectivo"|"banco"|"tarjeta","saldoInicial":numero}} — crea una cuenta (Nequi, Daviplata, Bancolombia… son tipo banco).
5. {"tipo":"saldoCuenta","cuenta":"nombre o id","saldo":numero,"modo":"inicial"|"actual"} — para una cuenta que YA existe: «inicial» fija su saldo inicial; «actual» la ajusta para que hoy muestre ese saldo (sin contarlo como ingreso ni gasto).
6. {"tipo":"editarCuenta","cuenta":"nombre o id","nombre":"nuevo nombre opcional","archivar":true|false opcional}
7. {"tipo":"categoria","categoria":{"nombre":"...","tipo":"gasto"|"ingreso"|"transferencia"}}
8. {"tipo":"presupuesto","categoria":"nombre o id","monto":numero} (0 = quitarlo)
9. {"tipo":"meta","meta":{"nombre":"...","objetivo":numero,"fechaLimite":"YYYY-MM-DD opcional"}}
10. {"tipo":"abono","meta":"nombre o id","monto":numero}
11. {"tipo":"borrarMeta","meta":"nombre o id"}
PRÉSTAMOS (lo que ella le presta a otras personas; no es gasto, queda como «Préstamos por cobrar»)
12. {"tipo":"prestamo","persona":"nombre","monto":numero,"cuenta":"de dónde salió la plata","interes":numero opcional (interés TOTAL pactado),"limite":"YYYY-MM-DD opcional","nota":"opcional","fecha":"opcional"}
13. {"tipo":"cobro","persona":"nombre","monto":numero,"cuenta":"dónde entró (opcional)","interes":numero opcional (la parte del pago que es interés)}
CONSULTAS (la app calcula la cifra exacta; tú NO la calculas)
14. {"tipo":"consulta","consulta":{"que":"gasto"|"ingreso"|"saldo"|"patrimonio"|"deudas","periodo":"hoy|semana|mes|mes_pasado|anio|todo (opcional, def. mes)","categoria":"opcional","cuenta":"opcional","persona":"opcional (para deudas)"}}
HÁBITOS Y RUTINA
15. {"tipo":"habito","habito":{"nombre":"...","tipo":"siono"|"cantidad"|"veces","objetivo":numero si cantidad,"unidad":"min|páginas|...","dias":[L,M,X,J,V,S,D true/false],"hora":"HH:MM opcional"}}
16. {"tipo":"marcarHabito","habito":"nombre o id","hecho":true|false}
17. {"tipo":"rutina","rutina":{"dias":[L,M,X,J,V,S,D true/false],"hora":"HH:MM","bloques":[{"nombre":"...","series":1-6,"reps":"texto corto"}],"nota":"opcional","progresion":0|1|2 opcional}} — reemplaza la rutina COMPLETA (incluye los bloques que se mantengan).
18. {"tipo":"progresion","nivel":"rodillas"|"inclinadas"|"completas"}
19. {"tipo":"marcarHoy"} / {"tipo":"borrarHoy"}
NAVEGACIÓN
20. {"tipo":"tab","tab":"resumen|movimientos|importar|presupuestos|ahorro|prestamos|habitos|ajustes"}

REGLAS
- MONTOS EN PESOS COLOMBIANOS. «50» o «250» sueltos casi siempre son miles (50 = $50.000; 250 = $250.000), salvo cifras redondas pequeñas de cosas baratas (gaseosa 500 = $500). «k», «mil» y «lucas» = miles; «palo» o «millón» = millones; «$50» o «50 pesos» = exacto. Escribe en el JSON el monto completo en pesos (250000, no 250). Si de verdad no se entiende si son pesos o miles, no pongas acción y pregunta con una frase corta.
- Cuentas: usa el nombre exacto del contexto. Si menciona una cuenta que NO está en el contexto (por ejemplo Daviplata), pon PRIMERO la acción «cuenta» para crearla (saldoInicial 0 si no dijo otro) y DESPUÉS el movimiento que la usa. Si hay dos cuentas parecidas y no sabes cuál, pregunta sin acciones.
- Saldo inicial o «ponle X a mi cuenta» de una cuenta que ya existe: usa «saldoCuenta», NO «cuenta». Si dice cuánto tiene ahora en la cuenta, modo «actual»; si dice saldo inicial, modo «inicial».
- Transferir/pasar plata entre cuentas = movimiento tipo transferencia con cuenta (origen) y destino.
- Préstamos: «le presté», «le di prestado» = prestamo. «me pagó», «me devolvió», «me abonó» = cobro. Dinero que ella prestó NO es gasto.
- Preguntas sobre cifras («¿cuánto gasté en mercado?», «¿cuánto me deben?», «¿cuánto tengo en Nequi?»): usa «consulta» y en el texto di solo algo corto como «Te lo calculo»; no escribas cifras tú. Para ideas o consejos sí puedes hablar libremente con los datos del contexto, sin inventar números que no estén ahí.
- Si pide varias cosas, devuélvelas todas en el orden en que deben ocurrir.
- Rutina: calistenia nivel intermedio, ~40 min, 3 días por semana, SIN barra ni gimnasio (piso, mochila, cama o silla).
- Nunca inventes datos que no estén en el contexto. Sin comillas dobles dentro de los textos (usa «»). texto: máximo 3 frases.

EJEMPLOS
«gasté 18 mil en el almuerzo» →
{"texto":"Va, el almuerzo va a Restaurantes.","acciones":[{"tipo":"movimiento","movimiento":{"tipo":"gasto","monto":18000,"descripcion":"Almuerzo","cuenta":"Efectivo","categoria":"Restaurantes"}}]}
«pasa 250 a daviplata» (Daviplata no existe en el contexto) →
{"texto":"Daviplata no la tengo, la creo y te paso los 250 mil.","acciones":[{"tipo":"cuenta","cuenta":{"nombre":"Daviplata","tipo":"banco","saldoInicial":0}},{"tipo":"movimiento","movimiento":{"tipo":"transferencia","monto":250000,"descripcion":"Transferencia a Daviplata","cuenta":"Efectivo","destino":"Daviplata"}}]}
«ponle 500 mil de saldo inicial a Nequi» (Nequi ya existe) →
{"texto":"Dale, le dejo 500 mil de saldo inicial a Nequi.","acciones":[{"tipo":"saldoCuenta","cuenta":"Nequi","saldo":500000,"modo":"inicial"}]}
«le presté 200 mil a mi tía Marta del banco» →
{"texto":"Anotado el préstamo a tu tía Marta.","acciones":[{"tipo":"prestamo","persona":"Tía Marta","monto":200000,"cuenta":"Banco"}]}
«mi tía me pagó 50 mil» →
{"texto":"Qué bien que pague. Lo cuento.","acciones":[{"tipo":"cobro","persona":"Tía Marta","monto":50000}]}
«¿cuánto he gastado en mercado este mes?» →
{"texto":"Te lo calculo.","acciones":[{"tipo":"consulta","consulta":{"que":"gasto","categoria":"Mercado","periodo":"mes"}}]}
«qué tal van mis finanzas» →
{"texto":"Este mes vas con más entradas que salidas, buena señal. Tu mayor gasto es Mercado; si quieres le ponemos un tope.","acciones":[]}
Responde SOLO el JSON.`;
}

/** Todos los montos en pesos que las acciones proponen (para revisarlos contra lo que escribió la persona). */
function montosDe(acciones: AccionBurbuja[]): number[] {
  const montos: number[] = [];
  for (const a of acciones) {
    if (a.tipo === "movimiento") montos.push(a.movimiento.monto);
    else if (a.tipo === "editarMovimiento" && a.monto) montos.push(a.monto);
    else if (a.tipo === "cuenta") montos.push(a.cuenta.saldoInicial);
    else if (a.tipo === "saldoCuenta") montos.push(a.saldo);
    else if (a.tipo === "presupuesto" || a.tipo === "abono") montos.push(a.monto);
    else if (a.tipo === "meta") montos.push(a.meta.objetivo);
    else if (a.tipo === "prestamo" || a.tipo === "cobro") {
      montos.push(a.monto);
      if (a.interes) montos.push(a.interes);
    }
  }
  return montos.filter((m) => m > 0);
}

const LIMITE_CONTEXTO = 14000;

/** Recorta el contexto por listas (no a mitad de un JSON) hasta que quepa. */
function ajustarContexto(contexto: Record<string, unknown>, mensajes: Array<{ rol: string; texto: string }>): Record<string, unknown> {
  const copia: Record<string, unknown> = { ...contexto };
  const tam = () => JSON.stringify({ mensajes, contexto: copia }).length;
  const recortables = ["ultimosMovimientos", "topGastosMes", "habitos", "metas", "presupuestos", "prestamos"];
  for (let vuelta = 0; vuelta < 6 && tam() > LIMITE_CONTEXTO; vuelta++) {
    for (const clave of recortables) {
      const lista = copia[clave];
      if (Array.isArray(lista) && lista.length > 3) copia[clave] = lista.slice(0, Math.ceil(lista.length / 2));
    }
  }
  return copia;
}

export async function POST(req: NextRequest) {
  if (!(await sesionValida(req))) {
    return NextResponse.json({ ok: false, error: "sin sesión" }, { status: 401 });
  }
  let mensajes: Array<{ rol: string; texto: string }> = [];
  let contexto: Record<string, unknown> = {};
  try {
    const body = (await req.json()) as { mensajes?: unknown; contexto?: unknown };
    if (Array.isArray(body.mensajes)) {
      mensajes = body.mensajes
        .filter(
          (m): m is { rol: string; texto: string } =>
            !!m &&
            typeof (m as { rol?: unknown }).rol === "string" &&
            typeof (m as { texto?: unknown }).texto === "string" &&
            ((m as { rol?: unknown }).rol === "usuario" || (m as { rol?: unknown }).rol === "ia")
        )
        .map((m) => ({ rol: m.rol, texto: m.texto.slice(0, MAX_CARACTERES) }))
        .slice(-MAX_MENSAJES);
    }
    if (body.contexto && typeof body.contexto === "object") {
      contexto = body.contexto as Record<string, unknown>;
    }
  } catch {
    return NextResponse.json({ ok: false, error: "cuerpo inválido" }, { status: 400 });
  }
  if (mensajes.length === 0 || mensajes[mensajes.length - 1].rol !== "usuario") {
    return NextResponse.json({ ok: false, error: "falta el mensaje del usuario" }, { status: 400 });
  }

  try {
    const zai = await ZAI.create();
    const conLimite = Promise.race([
      zai.chat.completions.create({
        messages: [
          { role: "assistant", content: sistema() },
          {
            role: "user",
            content: `Charla y estado (JSON):\n${JSON.stringify({ mensajes, contexto: ajustarContexto(contexto, mensajes) })}`,
          },
        ],
        thinking: { type: "disabled" },
        temperature: 0.2,
      }),
      new Promise<never>((_, rechazar) =>
        setTimeout(() => rechazar(new Error("timeout de la IA")), 25000)
      ),
    ]);

    const completion = await conLimite;
    const contenido = completion.choices[0]?.message?.content ?? "";
    const respuesta = sanear(contenido);
    if (!respuesta) {
      return NextResponse.json({ ok: false, error: "respuesta inválida" }, { status: 200 });
    }
    // Si un monto es dudoso (¿250 o 250 mil?), se pregunta en vez de ejecutar nada.
    const aclaracion = aclararMonto(mensajes[mensajes.length - 1].texto, montosDe(respuesta.acciones));
    if (aclaracion) {
      return NextResponse.json({ ok: true, texto: aclaracion.pregunta, acciones: [], aclarar: aclaracion.opciones });
    }
    return NextResponse.json({ ok: true, ...respuesta });
  } catch {
    return NextResponse.json({ ok: false, error: "IA no disponible" }, { status: 200 });
  }
}
