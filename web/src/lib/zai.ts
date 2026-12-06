// Cliente mínimo de la API de z.ai (modelo gratuito glm-4.5-flash). Reemplaza al SDK de su entorno de
// desarrollo, que solo funciona allí. La clave viene de ZAI_API_KEY (archivo .env del servidor).

import type { NextRequest } from "next/server";

const BASE = process.env.ZAI_BASE_URL ?? "https://api.z.ai/api/paas/v4";
const MODELO = process.env.ZAI_MODEL ?? "glm-4.5-flash";
const NUMMUS = process.env.NUMMUS_URL ?? "http://127.0.0.1:8000";

interface Mensaje {
  role: "system" | "user" | "assistant";
  content: string;
}
interface Peticion {
  messages: Mensaje[];
  thinking?: { type: "enabled" | "disabled" };
  temperature?: number;
}
interface Respuesta {
  choices: { message?: { content?: string } }[];
}

const pausa = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function llamar(p: Peticion): Promise<Respuesta> {
  const clave = process.env.ZAI_API_KEY;
  if (!clave) {
    console.error("[z.ai] falta ZAI_API_KEY en el contenedor web");
    throw new Error("falta ZAI_API_KEY");
  }
  // Las rutas mandan el prompt del sistema como «assistant» (costumbre del SDK anterior): aquí es «system».
  const messages = p.messages.map((m, i) => (i === 0 && m.role === "assistant" ? { ...m, role: "system" as const } : m));
  const cuerpo = JSON.stringify({
    model: MODELO,
    messages,
    thinking: p.thinking ?? { type: "disabled" },
    temperature: p.temperature ?? 0.3,
    stream: false,
  });
  for (let intento = 0; ; intento++) {
    const r = await fetch(`${BASE}/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${clave}`, "Content-Type": "application/json" },
      body: cuerpo,
      signal: AbortSignal.timeout(20_000),
    });
    if (r.ok) return (await r.json()) as Respuesta;
    // El plan gratuito limita las peticiones simultáneas (429) y a veces falla un instante (5xx): un reintento.
    if (intento === 0 && (r.status === 429 || r.status >= 500)) {
      await pausa(1500);
      continue;
    }
    // Queda en los logs del contenedor (docker compose logs web), sin la clave.
    console.error(`[z.ai] respuesta ${r.status}: ${(await r.text()).slice(0, 300)}`);
    throw new Error(`z.ai ${r.status}`);
  }
}

export const ZAI = {
  async create() {
    return { chat: { completions: { create: llamar } } };
  },
};

/** Las rutas de IA gastan el cupo gratuito: solo responden a quien tiene la sesión iniciada en Nummus. */
export async function sesionValida(req: NextRequest): Promise<boolean> {
  const cookie = req.headers.get("cookie");
  if (!cookie) return false;
  try {
    const r = await fetch(`${NUMMUS}/api/auth/state`, { headers: { cookie }, cache: "no-store", signal: AbortSignal.timeout(3000) });
    return ((await r.json()) as { authenticated?: boolean }).authenticated === true;
  } catch {
    return false;
  }
}
