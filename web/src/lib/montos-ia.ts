// Evita que el asistente guarde «250» cuando la persona quiso decir 250 mil (o al revés).
// Lee los números del mensaje con las mismas reglas del quick-add (parseo.ts) y, si la IA propone un monto que solo
// es la lectura «rara» de un número sin unidad, en vez de ejecutarlo pregunta. Sin dependencias de React.

import { RE_SUFIJO, interpretarSinSufijo, valorNumerico, valorSufijo } from "./parseo.ts";

export interface LecturaMonto {
  /** Texto tal cual se escribió («250», «$250», «250k»). */
  texto: string;
  inicio: number;
  fin: number;
  /** Lectura principal en pesos. */
  valor: number;
  /** Otra lectura razonable (solo en números sin unidad). */
  alternativa: number | null;
  /** true = número sin «$», «k», «mil», «pesos»…: no se sabe si son pesos o miles. */
  ambiguo: boolean;
}

// $? número [sufijo] [$] — sin tocar fechas (2026-12-07), horas (7:30) ni números pegados a letras.
const RE_MONTO = new RegExp(`(\\$\\s*)?(?<![\\d/:.,-])(\\d[\\d.,]*)(?![\\d/:-])\\s*(${RE_SUFIJO})?(\\s*\\$)?(?![a-záéíóúñ])`, "gi");

export function lecturasDeMontos(texto: string): LecturaMonto[] {
  const salida: LecturaMonto[] = [];
  for (const m of texto.matchAll(RE_MONTO)) {
    const [completo, signoAntes, crudo, sufijo, signoDespues] = m;
    const base = valorNumerico(crudo.replace(/[.,]$/, ""));
    if (base == null || base <= 0) continue;
    const inicio = m.index ?? 0;
    const lectura = { texto: completo.trim(), inicio, fin: inicio + completo.length };
    if (sufijo) {
      const mult = valorSufijo(sufijo);
      if (mult == null) continue;
      salida.push({ ...lectura, valor: Math.round(base * mult), alternativa: null, ambiguo: false });
    } else if (signoAntes || signoDespues) {
      salida.push({ ...lectura, valor: Math.round(base), alternativa: null, ambiguo: false });
    } else {
      const { monto, alternativo } = interpretarSinSufijo(base);
      salida.push({ ...lectura, valor: monto, alternativa: alternativo, ambiguo: alternativo !== null });
    }
  }
  return salida;
}

export interface Aclaracion {
  pregunta: string;
  /** Cada opción reenvía el mensaje original con el número dicho sin ambigüedad. */
  opciones: Array<{ etiqueta: string; mensaje: string }>;
}

const peso = (n: number) => `$${Math.round(n).toLocaleString("es-CO")}`;

/**
 * Devuelve una pregunta si algún monto propuesto por la IA es la lectura «poco probable» de un número sin unidad
 * del mensaje (p. ej. el usuario escribió «250» y la IA propone 250, pero lo normal en COP es 250.000).
 */
export function aclararMonto(mensajeUsuario: string, montosPropuestos: number[]): Aclaracion | null {
  const lecturas = lecturasDeMontos(mensajeUsuario);
  for (const propuesto of montosPropuestos) {
    const duda = lecturas.find((l) => l.ambiguo && l.alternativa === propuesto && l.valor !== propuesto);
    if (!duda) continue;
    const reenviar = (valor: number) =>
      mensajeUsuario.slice(0, duda.inicio) + `${valor} pesos` + mensajeUsuario.slice(duda.fin);
    return {
      pregunta: `Ojo con el monto: «${duda.texto}» ¿son ${peso(duda.valor)} o ${peso(duda.alternativa as number)}?`,
      opciones: [
        { etiqueta: peso(duda.valor), mensaje: reenviar(duda.valor) },
        { etiqueta: peso(duda.alternativa as number), mensaje: reenviar(duda.alternativa as number) },
      ],
    };
  }
  return null;
}
