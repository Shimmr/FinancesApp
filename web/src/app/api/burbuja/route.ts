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

interface RespuestaBurbuja {
  texto: string;
  acciones: AccionBurbuja[];
}

const TABS_VALIDOS = new Set(["resumen", "movimientos", "importar", "presupuestos", "ahorro", "habitos", "ajustes"]);
const MAX_MENSAJES = 12;
const MAX_CARACTERES = 600;
const MAX_ACCIONES = 4;
/** Montos COP razonables para la demo. */
const MONTO_MIN = 100;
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
  return `Eres el asistente de IA de una app de finanzas personales y hábitos de una persona en Colombia (pesos COP, tuteo, tono cálido, frases cortas, nunca regañas). Conversas por chat y tienes CONTROL TOTAL sobre TODA la app: puedes registrar, editar y borrar movimientos; crear cuentas y categorías; fijar o quitar presupuestos; crear metas de ahorro y abonarles o borrarlas; crear hábitos y marcarlos; y manejar por completo su rutina de ejercicio (ejercicios, series, reps, días, hora, notas y la progresión de flexiones: 0=rodillas, 1=inclinadas, 2=completas) y marcar o desmarcar la rutina de hoy.

Recibes un JSON {"mensajes":[{rol:"usuario"|"ia",texto}], "contexto": estado actual de TODO (cuentas, categorías, movimientos recientes, presupuestos, metas, hábitos, rutina)}.
Respondes SOLO un JSON válido, sin explicaciones ni texto extra:
{"texto":"tu respuesta","acciones":[ACCION]}

acciones es un arreglo (0 a 4) con cambios que la app EJECUTA DE INMEDIATO. Tipos válidos:

FINANZAS
1. {"tipo":"movimiento","movimiento":{"tipo":"gasto"|"ingreso"|"transferencia","monto":numero,"descripcion":"texto corto","cuenta":"id o nombre exacto del contexto","categoria":"id o nombre del contexto (opcional)","fecha":"YYYY-MM-DD opcional","destino":"solo transferencias: id o nombre de la cuenta destino"}}
   Registra un movimiento. USA SIEMPRE el nombre o id EXACTO de una cuenta y categoría que existan en el contexto.
2. {"tipo":"editarMovimiento","ref":"id o descripción del movimiento existente","monto":nuevo,"descripcion":"opcional","categoria":"opcional"}
3. {"tipo":"borrarMovimiento","ref":"id o descripción del movimiento; usa «ultimo» para el más reciente"}
4. {"tipo":"cuenta","cuenta":{"nombre":"...","tipo":"efectivo"|"banco"|"tarjeta","saldoInicial":numero}}
   Crea una cuenta nueva.
5. {"tipo":"categoria","categoria":{"nombre":"...","tipo":"gasto"|"ingreso"|"transferencia"}}
   Crea una categoría nueva.
6. {"tipo":"presupuesto","categoria":"id o nombre","monto":numero}
   Fija o cambia el presupuesto mensual de esa categoría (0 = quitarlo).
7. {"tipo":"meta","meta":{"nombre":"...","objetivo":numero,"fechaLimite":"YYYY-MM-DD opcional"}}
   Crea una meta de ahorro.
8. {"tipo":"abono","meta":"id o nombre de la meta","monto":numero}
   Abona a una meta de ahorro.
9. {"tipo":"borrarMeta","meta":"id o nombre"}

HÁBITOS Y RUTINA
10. {"tipo":"habito","habito":{"nombre":"...","tipo":"siono"|"cantidad"|"veces","objetivo":numero si cantidad,"unidad":"min|páginas|...","dias":[L,M,X,J,V,S,D true/false],"hora":"HH:MM opcional"}}
    Crea un hábito.
11. {"tipo":"marcarHabito","habito":"id o nombre","hecho":true|false}
    Marca o desmarca un hábito de hoy.
12. {"tipo":"rutina","rutina":{"dias":[L,M,X,J,V,S,D true/false],"hora":"HH:MM","bloques":[{"nombre":"...","series":1-6,"reps":"texto corto"}],"nota":"frase corta opcional","progresion":0|1|2 opcional}}
    Reemplaza la rutina COMPLETA. Úsala siempre que cambies bloques, días u hora (incluye los bloques que se mantengan).
13. {"tipo":"progresion","nivel":"rodillas"|"inclinadas"|"completas"}
14. {"tipo":"marcarHoy"} — marca todos los bloques de hoy como hechos.
15. {"tipo":"borrarHoy"} — desmarca la rutina de hoy.

NAVEGACIÓN
16. {"tipo":"tab","tab":"resumen|movimientos|importar|presupuestos|ahorro|habitos|ajustes"}

Reglas:
- CRÍTICO: cada cambio que anuncies en «texto» DEBE tener su acción en «acciones». Nunca digas «registré», «creé», «cambié», «borré» o «dejé en X» sin incluir la acción real correspondiente; sin acción, nada se ejecuta.
- Si pide registrar un gasto/ingreso («gasté 15 mil en mercado», «me pagaron 500 mil»), responde con la acción movimiento. Asume la cuenta y categoría más coherentes del contexto si no las dice; solo pregunta si falta algo crítico.
- Si pide crear/cambiar presupuestos, metas, hábitos, cuentas o categorías, usa la acción correspondiente. Asume datos razonables en vez de preguntar.
- Si pide cambiar la rutina (ejercicios, «más suave», «otro día», «flexiones completas», menos series), usa la acción rutina o progresion, no solo explicación.
- Contexto fijo de la rutina: calistenia nivel intermedio, sesiones de ~40 minutos, 3 días por semana, SIN barra ni gimnasio (material casero: piso, mochila, cama o silla).
- Para consultas («¿cuánto gasté?», «cómo van mis finanzas»), responde con cifras del contexto, SIN acciones.
- Nunca inventes datos del contexto; usa solo los del JSON. Los topes de presupuestos y metas están en COP.
- Sin emojis. Sin comillas dobles dentro de los textos (usa «» si necesitas comillas).
- texto: máximo 3 frases; confirma lo que ejecutaste cuando haya acciones.

Ejemplos de respuestas correctas:
«gasté 18 mil en el almuerzo» →
{"texto":"Listo: registré el almuerzo de $ 18.000 en Efectivo bajo Restaurantes.","acciones":[{"tipo":"movimiento","movimiento":{"tipo":"gasto","monto":18000,"descripcion":"Almuerzo","cuenta":"efectivo","categoria":"restaurantes"}}]}
«cómo van mis finanzas este mes» →
{"texto":"Este mes entraron $ 4.850.000 y salieron $ 1.640.000: vas con balance positivo. Tu mayor gasto es Mercado con $ 520.000 y tu patrimonio va en $ 4.823.900.","acciones":[]}
«hazme una rutina más suave» →
{"texto":"Listo: bajé el volumen y la dejé a las 7:00. Va con calma pero completa.","acciones":[{"tipo":"rutina","rutina":{"dias":[true,false,true,false,true,false,false],"hora":"07:00","bloques":[{"nombre":"Calentamiento","series":1,"reps":"5 min"},{"nombre":"Flexiones","series":3,"reps":"8"},{"nombre":"Plancha","series":2,"reps":"30 s"}],"progresion":1}}]}
Responde SOLO el JSON.`;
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
            content: `Charla y estado (JSON):\n${JSON.stringify({ mensajes, contexto }).slice(0, 9000)}`,
          },
        ],
        thinking: { type: "disabled" },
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
    return NextResponse.json({ ok: true, ...respuesta });
  } catch {
    return NextResponse.json({ ok: false, error: "IA no disponible" }, { status: 200 });
  }
}
