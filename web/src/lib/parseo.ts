// Parseo inteligente de montos para el quick-add.
// «domicilio 23» → $23.000 · «café 3,5k» → $3.500 · «salario 2,5m» → $2.500.000
// «gaseosa 500» → $500 · «1.234.567» → tal cual.
// Todo en COP: la gente escribe «23» por 23 mil y «1,5m» por 1,5 millones.
// Para pesos exactos: «$50», «50 pesos» o «50 cop» (nunca se toman por miles).
// Jerga: «3 lucas» = 3.000 · «2 palos» = 2.000.000.

/** Sufijos admitidos tras el número: k/m/mil/millón/millones, jerga (lucas, palos) y pesos exactos. */
export const RE_SUFIJO = "(?:k|m|mil|mill(?:[óo]n(?:es)?)?|lucas?|palos?|pesos?|cop)";

/** Trozo final del texto que puede contener el monto. */
const RE_FINAL = new RegExp(`(\\d[\\d.,]*)\\s*(${RE_SUFIJO})?\\s*$`, "i");

/** Igual que RE_FINAL pero incluye separadores previos (para limpiar la descripción). */
const RE_FINAL_COMPLETO = new RegExp(`[\\s,;:¿¡(\\-]*\\$?\\s*(\\d[\\d.,]*)\\s*(${RE_SUFIJO})?\\s*$`, "i");

export interface MontoParseado {
  /** Interpretación principal. */
  monto: number;
  /** Otra lectura razonable del mismo texto (para «¿no era eso?»). */
  alternativo: number | null;
  /** Texto del número tal cual quedó escrito. */
  crudo: string;
}

/** Valor numérico de la parte de dígitos: puntos de miles o coma decimal. */
export function valorNumerico(num: string): number | null {
  const limpio = num.replace(/\.$/, "");
  if (/^\d+$/.test(limpio)) return parseInt(limpio, 10);
  if (limpio.includes(",")) {
    // Coma decimal: los puntos (si hay) son separadores de miles.
    const sinMiles = limpio.replace(/\./g, "");
    const v = parseFloat(sinMiles.replace(",", "."));
    return Number.isNaN(v) ? null : v;
  }
  if (limpio.includes(".")) {
    const grupos = limpio.split(".");
    // «1.234.567» o «195.000»: grupos de 3 → miles.
    if (grupos.slice(1).every((g) => g.length === 3)) return parseInt(grupos.join(""), 10);
    // «1.5» / «2.25»: punto decimal a la vieja (raro pero válido).
    if (grupos.length === 2 && grupos[1].length <= 2) return parseFloat(limpio);
    return null;
  }
  return null;
}

/** Multiplicador del sufijo (k/m/mil/millones). */
export function valorSufijo(sfx?: string): number | null {
  if (!sfx) return 1;
  const s = sfx.trim().toLowerCase();
  if (s === "k" || s === "mil" || s.startsWith("luca")) return 1000;
  if (s === "m" || s.startsWith("mill") || s.startsWith("palo")) return 1_000_000;
  if (s.startsWith("peso") || s === "cop") return 1; // pesos exactos
  return null;
}

/**
 * Interpretación de un número sin sufijo, con heurística COP:
 * - «23» o «23,5» → 23.000 / 23.500 (se escribe en miles).
 * - «500» (cien redondo) → 500 literal (gasto pequeño), alternativa 500.000.
 * - «120» → 120.000 (casi siempre es miles), alternativa 120.
 * - ≥ 1.000 → tal cual.
 */
export function interpretarSinSufijo(v: number): { monto: number; alternativo: number | null } {
  const redondeado = Math.round(v);
  if (v >= 1000) return { monto: redondeado, alternativo: null };
  if (v < 100) return { monto: Math.round(v * 1000), alternativo: redondeado };
  if (v % 100 === 0) return { monto: redondeado, alternativo: redondeado * 1000 };
  return { monto: Math.round(v * 1000), alternativo: redondeado };
}

/** Parseo completo del monto al final de un texto libre (o del campo de monto). */
export function parsearMontoDetalle(texto: string): MontoParseado | null {
  const terminaEnPeso = /\$\s*$/.test(texto.trim());
  const t = texto.trim().replace(/\$$/, "").trim();
  if (!t) return null;
  const m = t.match(RE_FINAL);
  if (!m || !m[1]) return null;
  const crudo = m[1];
  const sufijo = m[2];

  // «pizza30k» vale, pero «casa3» (número pegado sin sufijo) no: es parte de la palabra.
  const idx = m.index ?? 0;
  const charPrev = idx > 0 ? t[idx - 1] : "";
  const pegadoAPalabra = /[a-zñA-ZÑ]/.test(charPrev);
  if (pegadoAPalabra && !sufijo) return null;

  const base = valorNumerico(crudo);
  if (base == null) return null;
  const mult = valorSufijo(sufijo);
  if (mult == null) return null;

  if (sufijo) {
    return { monto: Math.round(base * mult), alternativo: null, crudo: crudo + sufijo };
  }
  // «$50» o «50$»: con el signo es el valor exacto, no «50 mil».
  if (terminaEnPeso || t.slice(0, idx).trimEnd().endsWith("$")) {
    return { monto: Math.round(base), alternativo: null, crudo };
  }
  const { monto, alternativo } = interpretarSinSufijo(base);
  return { monto, alternativo, crudo };
}

/** Atajo: solo el monto principal (o null). */
export function parsearMonto(texto: string): number | null {
  return parsearMontoDetalle(texto)?.monto ?? null;
}

/** Quita el monto del final de la descripción: «domicilio 23» → «domicilio». */
export function limpiarDescripcion(texto: string): string {
  const t = texto.trim();
  if (!t) return "";
  const m = t.match(RE_FINAL_COMPLETO);
  if (!m || m.index == null) return t;
  return t.slice(0, m.index).trim();
}
