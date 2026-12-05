// POST /api/interpretar — IA que lee una frase libre y la convierte en
// movimiento (monto, tipo, categoría, cuentas). Backend con la API de z.ai.
// Cascada del quick-add: reglas locales → ESTA IA → manual. Si algo falla,
// responde { ok: false } y el cliente sigue con las reglas (silencioso).

import { NextRequest, NextResponse } from "next/server";
import { ZAI, sesionValida } from "@/lib/zai";
import { parseJSONIA } from "@/lib/json-ia";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface CuentaIn {
  id: string;
  nombre: string;
}
interface CategoriaIn {
  id: string;
  nombre: string;
  tipo: string;
}
interface LecturaIA {
  tipo: "gasto" | "ingreso" | "transferencia";
  monto: number | null;
  categoriaId: string | null;
  cuentaId: string | null;
  destinoId: string | null;
  descripcion: string | null;
}

/** Cache en memoria: mismas frases no vuelven a gastar llamadas. */
const cache = new Map<string, LecturaIA>();
const CACHE_MAX = 48;
const CACHE_TTL = 5 * 60 * 1000;
const entradas = new Map<string, number>();

function leerCache(clave: string): LecturaIA | null {
  const t = entradas.get(clave);
  if (t == null) return null;
  if (Date.now() - t > CACHE_TTL) {
    cache.delete(clave);
    entradas.delete(clave);
    return null;
  }
  return cache.get(clave) ?? null;
}

function guardarCache(clave: string, lectura: LecturaIA) {
  if (cache.size >= CACHE_MAX) {
    const primera = cache.keys().next().value;
    if (primera) {
      cache.delete(primera);
      entradas.delete(primera);
    }
  }
  cache.set(clave, lectura);
  entradas.set(clave, Date.now());
}

/** Sanea la respuesta: extrae el primer objeto JSON y valida cada campo. */
function interpretarRespuesta(
  crudo: string,
  cuentas: CuentaIn[],
  categorias: CategoriaIn[]
): LecturaIA | null {
  const obj = parseJSONIA(crudo);
  if (!obj) return null;

  const idsCuentas = new Set(cuentas.map((c) => c.id));
  const idsCats = new Set(categorias.map((c) => c.id));

  const tipoRaw = String(obj.tipo ?? "");
  const tipo: LecturaIA["tipo"] =
    tipoRaw === "ingreso" || tipoRaw === "transferencia" || tipoRaw === "gasto"
      ? tipoRaw
      : "gasto";

  let monto: number | null = null;
  if (typeof obj.monto === "number" && Number.isFinite(obj.monto)) {
    monto = Math.round(obj.monto);
  }
  if (monto != null && (monto < 1 || monto > 1e12)) monto = null;

  const categoriaId =
    typeof obj.categoriaId === "string" && idsCats.has(obj.categoriaId) ? obj.categoriaId : null;
  const cuentaId =
    typeof obj.cuentaId === "string" && idsCuentas.has(obj.cuentaId) ? obj.cuentaId : null;
  const destinoId =
    typeof obj.destinoId === "string" && idsCuentas.has(obj.destinoId) ? obj.destinoId : null;

  let descripcion: string | null = null;
  if (typeof obj.descripcion === "string" && obj.descripcion.trim()) {
    descripcion = obj.descripcion.trim().slice(0, 80);
  }

  return { tipo, monto, categoriaId, cuentaId, destinoId, descripcion };
}

const SISTEMA = `Eres el intérprete de frases de una app de finanzas personal en Colombia. El usuario escribe una frase corta describiendo un movimiento de dinero y tú devuelves SOLO un JSON válido, sin explicaciones ni texto extra.

Formato exacto:
{"tipo":"gasto|ingreso|transferencia","monto":NUMERO_O_NULL,"categoriaId":"id_o_null","cuentaId":"id_o_null","destinoId":"id_o_null","descripcion":"frase_sin_monto"}

Reglas:
- Moneda: pesos colombianos (COP). Heurística: un número chico solo («23», «23,5») son miles → 23000, 23500. «3,5k» = 3500. «2,5m» o «2,5 millones» = 2500000. «500» redondo en un gasto pequeño (tinto, bus, vuélto) = 500 literal. Números con puntos de miles van tal cual.
- tipo: «pagué», «compré», «me costó», «salí a» → gasto. «me pagaron», «salario», «mesada», «vendí», «gané», «ingresó» → ingreso. «traspaso», «transferí», «pasar de X a Y», «giro», «envié» → transferencia.
- categoriaId: el mejor id de la lista de categorías entregada; null si ninguno encaja.
- cuentaId / destinoId: SOLO si la frase menciona una cuenta de la lista (nombre, tipo o apodo claro: «nequi» → Nequi, «efectivo»/«plata en mano» → Efectivo, «tarjeta» → Tarjeta). En transferencias: cuentaId = de dónde sale la plata, destinoId = a dónde llega. Si no se menciona, null.
- descripcion: la frase original sin el monto ni sufijos (k/m), máx 60 caracteres, sin comillas.
- Si la frase no permite saber el monto, "monto": null.
Responde SOLO el JSON.`;

export async function POST(req: NextRequest) {
  if (!(await sesionValida(req))) {
    return NextResponse.json({ ok: false, error: "sin sesión" }, { status: 401 });
  }
  let texto = "";
  let cuentas: CuentaIn[] = [];
  let categorias: CategoriaIn[] = [];
  try {
    const body = (await req.json()) as {
      texto?: unknown;
      cuentas?: unknown;
      categorias?: unknown;
    };
    texto = String(body.texto ?? "")
      .slice(0, 140)
      .trim();
    if (Array.isArray(body.cuentas)) {
      cuentas = body.cuentas
        .filter((c): c is CuentaIn => !!c && typeof (c as CuentaIn).id === "string")
        .map((c) => ({ id: c.id, nombre: String(c.nombre ?? "").slice(0, 40) }));
    }
    if (Array.isArray(body.categorias)) {
      categorias = body.categorias
        .filter((c): c is CategoriaIn => !!c && typeof (c as CategoriaIn).id === "string")
        .map((c) => ({
          id: c.id,
          nombre: String(c.nombre ?? "").slice(0, 40),
          tipo: String(c.tipo ?? "").slice(0, 20),
        }));
    }
  } catch {
    return NextResponse.json({ ok: false, error: "cuerpo inválido" }, { status: 400 });
  }

  if (texto.length < 3) {
    return NextResponse.json({ ok: false, error: "frase muy corta" }, { status: 400 });
  }

  const clave = `${texto}|${cuentas.map((c) => c.id).join(",")}`;
  const enCache = leerCache(clave);
  if (enCache) {
    return NextResponse.json({ ok: true, lectura: enCache, cache: true });
  }

  try {
    const zai = await ZAI.create();
    const listaCuentas = cuentas.length
      ? cuentas.map((c) => `${c.id} (${c.nombre})`).join(", ")
      : "(ninguna)";
    const listaCats = categorias.length
      ? categorias.map((c) => `${c.id} (${c.nombre}, ${c.tipo})`).join(", ")
      : "(ninguna)";

    const conLimite = Promise.race([
      zai.chat.completions.create({
        messages: [
          { role: "assistant", content: SISTEMA },
          {
            role: "user",
            content: `Frase: "${texto}"\n\nCuentas del usuario: ${listaCuentas}\nCategorías: ${listaCats}`,
          },
        ],
        thinking: { type: "disabled" },
      }),
      new Promise<never>((_, rechazar) =>
        setTimeout(() => rechazar(new Error("timeout de la IA")), 9000)
      ),
    ]);

    const completion = await conLimite;
    const contenido = completion.choices[0]?.message?.content ?? "";
    const lectura = interpretarRespuesta(contenido, cuentas, categorias);
    if (!lectura) {
      // Cascada: sin lectura válida → el cliente sigue con las reglas.
      return NextResponse.json({ ok: false }, { status: 200 });
    }
    guardarCache(clave, lectura);
    return NextResponse.json({ ok: true, lectura });
  } catch {
    return NextResponse.json({ ok: false, error: "IA no disponible" }, { status: 200 });
  }
}
