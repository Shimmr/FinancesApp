// Sugerencias locales (gratis y sin red). La IA solo se llama cuando estas
// reglas no alcanzan (meta y hábito con nombres raros, categorías de importación).

import type { AnimMeta, Movimiento, TipoHabito } from "./tipos";

const norm = (t: string) =>
  t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();

const redondear = (v: number, paso: number) => Math.max(paso, Math.round(v / paso) * paso);

export function fechaEnMeses(meses: number, desde = new Date()): string {
  const d = new Date(desde.getFullYear(), desde.getMonth() + meses, desde.getDate());
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// ── Meta nueva ───────────────────────────────────────────────

export interface SugerenciaMeta {
  objetivo: number;
  meses: number;
  anim: AnimMeta;
}

const METAS: Array<[RegExp, SugerenciaMeta]> = [
  [/viaj|vacacion|paseo|tiquete|cartagena|san andres/, { objetivo: 2_400_000, meses: 8, anim: 4 }],
  [/portatil|computador|laptop|\bpc\b|tablet/, { objetivo: 2_500_000, meses: 6, anim: 1 }],
  [/celular|telefono|iphone|samsung/, { objetivo: 1_800_000, meses: 5, anim: 2 }],
  [/emergencia|fondo|colchon|imprevisto/, { objetivo: 3_000_000, meses: 6, anim: 5 }],
  [/moto/, { objetivo: 9_000_000, meses: 18, anim: 6 }],
  [/carro|vehiculo|camioneta/, { objetivo: 40_000_000, meses: 36, anim: 6 }],
  [/casa|apartamento|inmueble|lote/, { objetivo: 20_000_000, meses: 36, anim: 7 }],
  [/regalo|cumple|navidad|aniversario/, { objetivo: 400_000, meses: 3, anim: 3 }],
  [/matricula|semestre|universidad|curso|estudio/, { objetivo: 2_000_000, meses: 6, anim: 7 }],
  [/bici|bicicleta/, { objetivo: 1_200_000, meses: 4, anim: 2 }],
];

export function sugerirMeta(nombre: string): SugerenciaMeta | null {
  const n = norm(nombre);
  if (n.length < 3) return null;
  return METAS.find(([re]) => re.test(n))?.[1] ?? null;
}

// ── Abono ────────────────────────────────────────────────────

export function sugerirAbono(p: { objetivo: number; ahorrado: number; fechaLimite?: string }): { monto: number; meses: number } | null {
  const falta = p.objetivo - p.ahorrado;
  if (falta <= 0) return null;
  let meses = 6;
  if (p.fechaLimite) {
    const dias = (new Date(p.fechaLimite + "T12:00:00").getTime() - Date.now()) / 86_400_000;
    meses = Math.max(1, Math.ceil(dias / 30));
  }
  const monto = Math.min(falta, redondear(falta / meses, 5_000));
  return monto >= 5_000 ? { monto, meses } : null;
}

// ── Presupuesto ──────────────────────────────────────────────

/** Promedio mensual de gasto de la categoría en los últimos 90 días (+5 %, a 10 mil). */
export function sugerirPresupuesto(movs: Movimiento[], categoriaId: string): number | null {
  const desde = Date.now() - 90 * 86_400_000;
  const total = movs
    .filter((m) => m.tipo === "gasto" && m.categoriaId === categoriaId && new Date(m.fecha + "T12:00:00").getTime() >= desde)
    .reduce((a, m) => a + m.monto, 0);
  const prom = (total / 3) * 1.05;
  return prom >= 20_000 ? redondear(prom, 10_000) : null;
}

// ── Hábito ───────────────────────────────────────────────────

export interface SugerenciaHabito {
  tipo: TipoHabito;
  objetivo: number;
  unidad: string;
  hora: string;
  dias: boolean[];
}

const TODOS = [true, true, true, true, true, true, true];
const HABITOS: Array<[RegExp, SugerenciaHabito]> = [
  [/medit|respira/, { tipo: "cantidad", objetivo: 10, unidad: "min", hora: "07:00", dias: TODOS }],
  [/leer|lectura|libro/, { tipo: "cantidad", objetivo: 20, unidad: "páginas", hora: "21:00", dias: TODOS }],
  [/agua|hidrat/, { tipo: "cantidad", objetivo: 8, unidad: "vasos", hora: "", dias: TODOS }],
  [/estudi|repas|tarea/, { tipo: "cantidad", objetivo: 60, unidad: "min", hora: "16:00", dias: [true, true, true, true, true, false, false] }],
  [/codigo|programar|programacion/, { tipo: "cantidad", objetivo: 45, unidad: "min", hora: "19:00", dias: [true, true, true, true, true, false, false] }],
  [/entren|ejercicio|gimnasio|calistenia|correr|caminar/, { tipo: "veces", objetivo: 3, unidad: "", hora: "06:30", dias: [true, false, true, false, true, false, false] }],
  [/dormir|sueno|acostar/, { tipo: "siono", objetivo: 0, unidad: "", hora: "22:30", dias: TODOS }],
  [/ahorr|alcanc/, { tipo: "siono", objetivo: 0, unidad: "", hora: "", dias: TODOS }],
];

export function sugerirHabito(nombre: string): SugerenciaHabito | null {
  const n = norm(nombre);
  if (n.length < 4) return null;
  return HABITOS.find(([re]) => re.test(n))?.[1] ?? null;
}
