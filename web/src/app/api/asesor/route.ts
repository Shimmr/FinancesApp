// POST /api/asesor — IA que revisa el resumen de los datos del usuario
// (finanzas o rutina de hábitos) y devuelve hallazgos + sugerencias
// accionables. Backend con la API de z.ai (modelo gratuito). Si algo falla,
// responde { ok: false } y el cliente usa sus reglas locales (modo básico).

import { NextRequest, NextResponse } from "next/server";
import { ZAI, sesionValida } from "@/lib/zai";
import { parseJSONIA } from "@/lib/json-ia";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Modo = "finanzas" | "rutina";
type Tono = "positivo" | "atencion" | "alerta";
const TABS_VALIDOS = new Set(["movimientos", "presupuestos", "ahorro", "habitos"]);

interface Hallazgo {
  titulo: string;
  detalle: string;
  tono: Tono;
}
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
}
interface Accion {
  tipo: "presupuesto" | "tab" | "rutina";
  categoriaId?: string;
  monto?: number;
  tab?: string;
  rutina?: RutinaPropuesta;
}
interface Sugerencia {
  titulo: string;
  detalle: string;
  accion?: Accion | null;
}
interface RespuestaAsesor {
  saludo: string;
  hallazgos: Hallazgo[];
  sugerencias: Sugerencia[];
}

interface Refs {
  categorias: Array<{ id: string; nombre: string }>;
}

/** Cache en memoria: mismos datos no vuelven a gastar llamadas. */
const cache = new Map<string, RespuestaAsesor>();
const entradas = new Map<string, number>();
const CACHE_MAX = 12;
const CACHE_TTL = 10 * 60 * 1000;

function hashSimple(texto: string): string {
  let h = 0;
  for (let i = 0; i < texto.length; i++) {
    h = (h * 31 + texto.charCodeAt(i)) | 0;
  }
  return String(h);
}

function leerCache(clave: string): RespuestaAsesor | null {
  const t = entradas.get(clave);
  if (t == null) return null;
  if (Date.now() - t > CACHE_TTL) {
    cache.delete(clave);
    entradas.delete(clave);
    return null;
  }
  return cache.get(clave) ?? null;
}

function guardarCache(clave: string, resp: RespuestaAsesor) {
  if (cache.size >= CACHE_MAX) {
    const primera = cache.keys().next().value;
    if (primera) {
      cache.delete(primera);
      entradas.delete(primera);
    }
  }
  cache.set(clave, resp);
  entradas.set(clave, Date.now());
}

/** Sanea una rutina propuesta por la IA: 7 días con al menos 1 activo,
 *  hora válida, 1-8 bloques con nombre/series/reps razonables. */
function sanearRutina(crudo: unknown): RutinaPropuesta | null {
  const a = (crudo ?? {}) as Record<string, unknown>;
  const dias = Array.isArray(a.dias)
    ? a.dias.slice(0, 7).map((d) => d === true)
    : [];
  while (dias.length < 7) dias.push(false);
  if (!dias.some(Boolean)) return null;
  const hora =
    typeof a.hora === "string" && /^\d{2}:\d{2}$/.test(a.hora)
      ? a.hora
      : "18:30";
  const bloques = (Array.isArray(a.bloques) ? a.bloques : [])
    .slice(0, 8)
    .map((b) => {
      const bb = (b ?? {}) as Record<string, unknown>;
      const series = Number(bb.series);
      return {
        nombre: typeof bb.nombre === "string" ? bb.nombre.trim().slice(0, 60) : "",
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
  const nota = typeof a.nota === "string" ? a.nota.trim().slice(0, 140) : undefined;
  return { dias, hora, bloques, nota: nota || undefined };
}

/** Sanea la respuesta: extrae el primer JSON y valida cada campo. */
function sanear(crudo: string, refs: Refs): RespuestaAsesor | null {
  const obj = parseJSONIA(crudo);
  if (!obj) return null;

  const idsCats = new Set(refs.categorias.map((c) => c.id));
  const recorte = (v: unknown, max: number) =>
    typeof v === "string" && v.trim() ? v.trim().slice(0, max) : "";

  const saludo = recorte(obj.saludo, 120);

  const hallazgos: Hallazgo[] = Array.isArray(obj.hallazgos)
    ? (obj.hallazgos as Record<string, unknown>[])
        .slice(0, 4)
        .map((h) => {
          const tonoRaw = String(h.tono ?? "");
          const tono: Tono =
            tonoRaw === "atencion" || tonoRaw === "alerta" ? tonoRaw : "positivo";
          return { titulo: recorte(h.titulo, 90), detalle: recorte(h.detalle, 220), tono };
        })
        .filter((h) => h.titulo && h.detalle)
    : [];

  const sugerencias: Sugerencia[] = Array.isArray(obj.sugerencias)
    ? (obj.sugerencias as Record<string, unknown>[])
        .slice(0, 4)
        .map((s) => {
          let accion: Accion | null = null;
          const a = s.accion as Record<string, unknown> | null | undefined;
          if (a && typeof a === "object") {
            if (a.tipo === "presupuesto") {
              const categoriaId = typeof a.categoriaId === "string" ? a.categoriaId : "";
              const monto =
                typeof a.monto === "number" && Number.isFinite(a.monto) ? Math.round(a.monto) : 0;
              if (idsCats.has(categoriaId) && monto >= 1000 && monto <= 500_000_000) {
                accion = { tipo: "presupuesto", categoriaId, monto };
              }
            } else if (a.tipo === "tab") {
              const tab = typeof a.tab === "string" ? a.tab : "";
              if (TABS_VALIDOS.has(tab)) accion = { tipo: "tab", tab };
            } else if (a.tipo === "rutina") {
              const rutina = sanearRutina(a.rutina);
              if (rutina) accion = { tipo: "rutina", rutina };
            }
          }
          return { titulo: recorte(s.titulo, 90), detalle: recorte(s.detalle, 220), accion };
        })
        .filter((s) => s.titulo && s.detalle)
    : [];

  if (hallazgos.length === 0 && sugerencias.length === 0) return null;
  return { saludo, hallazgos, sugerencias };
}

function sistema(modo: Modo): string {
  const enfoque =
    modo === "rutina"
      ? `El resumen es de sus HÁBITOS y su rutina de ejercicio: cumplimientos, rachas, días programados, bloques de la rutina y su completitud. Celebra rachas y detecta hábitos en riesgo.

Cuando convenga CREAR o AJUSTAR la rutina de ejercicio (no la tiene, va mal, o se ve sobrecargado), usa la acción rutina con la propuesta COMPLETA y concreta. Contexto del usuario: calistenia nivel intermedio, sesiones de ~40 minutos, 3 días por semana, SIN barra ni anclajes (el tirón lo hace con remo con mochila apoyada en la cama o en tablas; las dominadas son solo un test futuro). Solo material casero: nada de gimnasio, ni barra, ni pesas. Incluye 3 a 6 bloques: empuje (flexiones), pierna (sentadillas, zancadas), tirón (remo con mochila), core (plancha). Sé progresista: si su completitud es baja, propón menos volumen, no más.`
      : "El resumen es de sus FINANZAS de los últimos 30 días: ingresos, gastos, gastos por categoría (con presupuesto actual si existe), patrimonio y metas de ahorro. Sugiere presupuestos al alcance (acción ejecutable) y mejoras de ahorro realistas.";

  const accionRutina =
    modo === "rutina"
      ? `,{"tipo":"rutina","rutina":{"dias":[L,M,X,J,V,S,D con true/false],"hora":"HH:MM","bloques":[{"nombre":"...","series":NUM,"reps":"..."}],"nota":"frase corta"}}`
      : "";

  return `Eres el asesor amable de una app personal de finanzas y hábitos de una persona en Colombia (pesos COP, «plata» es como llama al dinero). ${enfoque}

Recibes un JSON con el resumen y devuelves SOLO un JSON válido, sin explicaciones ni texto extra:
{"saludo":"una frase corta y cálida","hallazgos":[{"titulo":"...","detalle":"...","tono":"positivo|atencion|alerta"}],"sugerencias":[{"titulo":"...","detalle":"...","accion":ACCION}]}
donde ACCION es null, o {"tipo":"presupuesto","categoriaId":"id de la lista","monto":NUMERO_COP}, o {"tipo":"tab","tab":"movimientos|presupuestos|ahorro|habitos"}${accionRutina}.

Reglas:
- Español de Colombia, tuteo, tono cálido y motivador; nunca regañes ni asustes. Frases cortas.
- Máximo 3 hallazgos y 3 sugerencias. Lo bueno primero: si hay logros (rachas, balance positivo, metas avanzando), empézalos.
- hallazgos = lo que YA pasa según los datos. tono "positivo" para logros, "atencion" para algo mejorable, "alerta" solo con problema real (gastos>ingresos, presupuesto excedido).
- sugerencias = pasos concretos de rutina, presupuesto, ahorro o hábitos. "accion" SOLO cuando la app pueda ejecutarla: presupuesto (monto en COP redondeado a miles de pesos, basado en su gasto real de esa categoría), tab (para llevarlo a la sección) o rutina (propuesta completa de entrenamiento con días, hora y bloques; series entre 1 y 6; reps texto corto como "12", "8-10" o "40 s"). Consejos sin acción ejecutable van con accion null.
- categoriaId DEBE existir en la lista entregada; nunca inventes ids ni cifras: usa solo las del JSON.
- En la acción rutina: dias son 7 booleanos lunes→domingo con al menos uno en true; hora entre 05:00 y 22:00.
- Sin emojis. Sin comillas dobles dentro de los textos (usa «» si necesitas comillas).
Responde SOLO el JSON.`;
}

export async function POST(req: NextRequest) {
  if (!(await sesionValida(req))) {
    return NextResponse.json({ ok: false, error: "sin sesión" }, { status: 401 });
  }
  let modo: Modo = "finanzas";
  let datos: Record<string, unknown> = {};
  let refs: Refs = { categorias: [] };
  try {
    const body = (await req.json()) as {
      modo?: unknown;
      datos?: unknown;
      refs?: unknown;
    };
    if (body.modo === "rutina") modo = "rutina";
    if (body.datos && typeof body.datos === "object") {
      datos = body.datos as Record<string, unknown>;
    }
    if (body.refs && typeof body.refs === "object") {
      const r = body.refs as { categorias?: unknown };
      if (Array.isArray(r.categorias)) {
        refs = {
          categorias: r.categorias
            .filter((c): c is { id: string; nombre: string } => !!c && typeof (c as { id?: unknown }).id === "string")
            .map((c) => ({ id: c.id, nombre: String(c.nombre ?? "").slice(0, 40) })),
        };
      }
    }
  } catch {
    return NextResponse.json({ ok: false, error: "cuerpo inválido" }, { status: 400 });
  }

  const clave = `${modo}|${hashSimple(JSON.stringify(datos))}|${refs.categorias.map((c) => c.id).join(",")}`;
  const enCache = leerCache(clave);
  if (enCache) {
    return NextResponse.json({ ok: true, asesor: enCache, cache: true });
  }

  try {
    const zai = await ZAI.create();
    const listaCats = refs.categorias.length
      ? refs.categorias.map((c) => `${c.id} (${c.nombre})`).join(", ")
      : "(ninguna)";

    const conLimite = Promise.race([
      zai.chat.completions.create({
        messages: [
          { role: "assistant", content: sistema(modo) },
          {
            role: "user",
            content: `Resumen (JSON):\n${JSON.stringify(datos).slice(0, 4000)}\n\nCategorías válidas para presupuesto: ${listaCats}`,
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
    const asesor = sanear(contenido, refs);
    if (!asesor) {
      // Cascada: sin lectura válida → el cliente usa sus reglas locales.
      return NextResponse.json({ ok: false }, { status: 200 });
    }
    guardarCache(clave, asesor);
    return NextResponse.json({ ok: true, asesor });
  } catch {
    return NextResponse.json({ ok: false, error: "IA no disponible" }, { status: 200 });
  }
}
