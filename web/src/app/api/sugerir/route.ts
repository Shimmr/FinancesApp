// POST /api/sugerir — tres casos que las reglas locales no cubren. Se reparte
// según la urgencia:
//  · INMEDIATO (el usuario espera escribiendo): meta y habito → z.ai, que solo
//    recibe el NOMBRE escrito (sin valores).
//  · NO INMEDIATO (proceso por lotes): categorias de un extracto → IA LOCAL
//    (Ollama en tu servidor), porque son descripciones de movimientos y no salen
//    de tu red.
// Cascada: reglas → IA → manual. Falla en silencio con { ok: false }.
// Variables: OLLAMA_URL (def. http://127.0.0.1:11434) y OLLAMA_MODEL (def. qwen3:8b).

import { NextRequest, NextResponse } from "next/server";
import ZAI from "z-ai-web-dev-sdk";
import { parseJSONIA } from "@/lib/json-ia";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const cache = new Map<string, { t: number; v: unknown }>();
const TTL = 10 * 60 * 1000;

const SISTEMA = {
  meta: `Eres el asistente de una app de finanzas personales en Colombia (pesos COP). Dado el nombre de una meta de ahorro responde SOLO JSON: {"objetivo":ENTERO_COP,"meses":ENTERO_1_60,"anim":ENTERO_1_7}. Objetivo realista para una persona joven (50 mil a 50 millones). anim: 1-3 cerdito, 4 cohete (viajes), 5 frasco (fondos), 6 monedas (vehículos), 7 planta (estudio, casa).`,
  habito: `Eres el asistente de una app de hábitos. Dado el nombre de un hábito responde SOLO JSON: {"tipo":"siono|cantidad|veces","objetivo":ENTERO,"unidad":"min|páginas|vasos|…","hora":"HH:MM o vacío","dias":[7 booleanos lun→dom]}. siono = hecho o no; cantidad = objetivo por día con unidad; veces = veces por semana (objetivo 1-7, unidad vacía).`,
  categorias: `Clasificas filas de un extracto bancario colombiano. Recibes categorías (id y nombre) y filas (i y texto). Responde SOLO JSON: {"asignaciones":[{"i":NUMERO,"categoriaId":"id de la lista"}]}. Omite las filas dudosas; no inventes ids.`,
} as const;

const entero = (v: unknown, lo: number, hi: number): number | null => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n >= lo && n <= hi ? n : null;
};

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "cuerpo inválido" }, { status: 400 });
  }
  const tipo = body.tipo as keyof typeof SISTEMA;
  if (!(tipo in SISTEMA)) return NextResponse.json({ ok: false, error: "tipo inválido" }, { status: 400 });

  let entrada = "";
  let ids = new Set<string>();
  if (tipo === "categorias") {
    const cats = (Array.isArray(body.categorias) ? body.categorias : []).slice(0, 30)
      .filter((c): c is { id: string; nombre: string } => !!c && typeof (c as { id: unknown }).id === "string")
      .map((c) => ({ id: c.id.slice(0, 40), nombre: String(c.nombre ?? "").slice(0, 30) }));
    const filas = (Array.isArray(body.filas) ? body.filas : []).slice(0, 40)
      .map((f) => ({ i: entero((f as { i: unknown }).i, 0, 5000), d: String((f as { d: unknown }).d ?? "").replace(/\d{4,}/g, "").slice(0, 60) }))
      .filter((f) => f.i != null && f.d.trim().length >= 3);
    if (!cats.length || !filas.length) return NextResponse.json({ ok: false }, { status: 400 });
    ids = new Set(cats.map((c) => c.id));
    entrada = `Categorías: ${cats.map((c) => `${c.id} (${c.nombre})`).join(", ")}\nFilas: ${JSON.stringify(filas)}`;
  } else {
    const texto = String(body.texto ?? "").slice(0, 60).trim();
    if (texto.length < 3) return NextResponse.json({ ok: false, error: "texto corto" }, { status: 400 });
    entrada = `Nombre: "${texto}"`;
  }

  const clave = `${tipo}|${entrada}`;
  const previo = cache.get(clave);
  if (previo && Date.now() - previo.t < TTL) return NextResponse.json({ ok: true, ...(previo.v as object), cache: true });

  try {
    let contenido = "";
    if (tipo === "categorias") {
    const r = await fetch(`${process.env.OLLAMA_URL ?? "http://127.0.0.1:11434"}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(45_000),
      body: JSON.stringify({
        model: process.env.OLLAMA_MODEL ?? "qwen3:8b",
        stream: false,
        think: false,
        format: "json",
        keep_alive: 0, // libera la RAM al terminar (el servidor tiene 8 GB)
        options: { temperature: 0.2 },
        messages: [{ role: "system", content: SISTEMA[tipo] }, { role: "user", content: entrada }],
      }),
    });
    if (!r.ok) return NextResponse.json({ ok: false, error: "IA local no disponible" });
    contenido = ((await r.json()) as { message?: { content?: string } }).message?.content ?? "";
    } else {
      const zai = await ZAI.create();
      const resp = await Promise.race([
        zai.chat.completions.create({
          messages: [{ role: "system", content: SISTEMA[tipo] }, { role: "user", content: entrada }],
          thinking: { type: "disabled" },
        }),
        new Promise<never>((_, no) => setTimeout(() => no(new Error("timeout")), 12000)),
      ]);
      contenido = resp.choices[0]?.message?.content ?? "";
    }
    const j = parseJSONIA(contenido);
    if (!j) return NextResponse.json({ ok: false });

    let v: object | null = null;
    if (tipo === "meta") {
      const objetivo = entero(j.objetivo, 50_000, 50_000_000), meses = entero(j.meses, 1, 60), anim = entero(j.anim, 1, 7);
      if (objetivo && meses) v = { meta: { objetivo: Math.round(objetivo / 10_000) * 10_000 || objetivo, meses, anim: anim ?? 1 } };
    } else if (tipo === "habito") {
      const t = String(j.tipo);
      if (t === "siono" || t === "cantidad" || t === "veces") {
        const dias = Array.isArray(j.dias) && j.dias.length === 7 ? j.dias.map(Boolean) : [true, true, true, true, true, true, true];
        const hora = /^\d{2}:\d{2}$/.test(String(j.hora ?? "")) ? String(j.hora) : "";
        v = { habito: { tipo: t, objetivo: entero(j.objetivo, 0, 1000) ?? 0, unidad: String(j.unidad ?? "").slice(0, 14), hora, dias } };
      }
    } else if (Array.isArray(j.asignaciones)) {
      const asig = j.asignaciones
        .map((a) => ({ i: entero((a as { i: unknown }).i, 0, 5000), categoriaId: String((a as { categoriaId: unknown }).categoriaId ?? "") }))
        .filter((a) => a.i != null && ids.has(a.categoriaId));
      if (asig.length) v = { asignaciones: asig };
    }
    if (!v) return NextResponse.json({ ok: false });
    if (cache.size > 60) cache.delete(cache.keys().next().value as string);
    cache.set(clave, { t: Date.now(), v });
    return NextResponse.json({ ok: true, ...v });
  } catch {
    return NextResponse.json({ ok: false, error: "IA no disponible" });
  }
}
