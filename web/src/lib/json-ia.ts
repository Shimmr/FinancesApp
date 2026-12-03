// Reparación de JSON producido por IA: los modelos a veces olvidan las
// últimas llaves, dejan una de más, cruzan cierres o dejan coma colgando.
// Uso compartido entre /api/interpretar y /api/asesor.

/** Recorre el JSON contando profundidad (respetando strings) y devuelve el
 *  índice justo después del cierre balanceado del objeto raíz, o -1 si se
 *  truncó. Si sobran cierres, corta antes del sobrante. */
export function limiteJSONBalanceado(texto: string): number {
  let prof = 0;
  let enCadena = false;
  let escape = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (enCadena) {
      if (escape) escape = false;
      else if (c === "\\") escape = true;
      else if (c === '"') enCadena = false;
      continue;
    }
    if (c === '"') {
      enCadena = true;
      continue;
    }
    if (c === "{" || c === "[") prof++;
    else if (c === "}" || c === "]") {
      prof--;
      if (prof === 0) return i + 1;
      if (prof < 0) return i;
    }
  }
  return -1;
}

/** Reparación de cierres: elimina todos los cierres (`}`/`]`) del final y
 *  los reescribe según la pila de aperturas. Arregla tanto el JSON truncado
 *  como el que cerró corchetes con objetos abiertos (cierres cruzados). */
export function repararCierres(texto: string): string | null {
  let i = texto.length - 1;
  while (i >= 0 && (texto[i] === "}" || texto[i] === "]" || /\s/.test(texto[i]))) i--;
  const nucleo = texto.slice(0, i + 1).replace(/[\s,:]+$/, "");
  const pila: string[] = [];
  let enCadena = false;
  let escape = false;
  for (let j = 0; j < nucleo.length; j++) {
    const c = nucleo[j];
    if (enCadena) {
      if (escape) escape = false;
      else if (c === "\\") escape = true;
      else if (c === '"') enCadena = false;
      continue;
    }
    if (c === '"') {
      enCadena = true;
      continue;
    }
    if (c === "{" || c === "[") pila.push(c === "{" ? "}" : "]");
    else if (c === "}" || c === "]") pila.pop();
  }
  if (enCadena) return null; // cortó dentro de un string: no reparable aquí
  return nucleo + pila.reverse().join("");
}

/** Extrae y repara el primer objeto JSON de un texto (vallas ``` incluidas).
 *  Devuelve null si no hay forma humana de leerlo. */
export function parseJSONIA(texto: string): Record<string, unknown> | null {
  const sinVallas = texto.replace(/```(?:json)?/gi, "").trim();
  const ini = sinVallas.indexOf("{");
  if (ini < 0) return null;
  const cuerpo = sinVallas.slice(ini).replace(/,\s*([}\]])/g, "$1").trim();

  // Caso 1: el objeto cierra balanceado (quizá con basura después: se ignora).
  const fin = limiteJSONBalanceado(cuerpo);
  if (fin > 0) {
    try {
      const obj = JSON.parse(cuerpo.slice(0, fin));
      if (obj && typeof obj === "object") return obj as Record<string, unknown>;
    } catch {
      // sigue con la reparación
    }
  }
  // Caso 2: cierres truncados/cruzados → se reescriben según las aperturas.
  const reparado = repararCierres(cuerpo);
  if (reparado) {
    try {
      const obj = JSON.parse(reparado);
      if (obj && typeof obj === "object") return obj as Record<string, unknown>;
    } catch {
      return null;
    }
  }
  return null;
}
