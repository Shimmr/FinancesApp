// Fusión de tres vías por registro: une lo que cambió este dispositivo (local) con lo que cambió otro (remoto),
// tomando como punto de partida la última versión que ambos conocían (base).
//  · Si solo uno de los dos tocó un registro, se conserva su cambio (incluido borrarlo).
//  · Si ambos tocaron el mismo registro, gana el lado más reciente (ganaLocal).
// Sin dependencias, para poder probarla sola.

export type Cuerpo = Record<string, unknown>;
type Registro = Record<string, unknown>;

/** Cómo se identifica cada registro de las listas conocidas. */
const CLAVE_LISTA: Record<string, (r: Registro) => string> = {
  cuentas: (r) => String(r.id),
  categorias: (r) => String(r.id),
  movimientos: (r) => String(r.id),
  metas: (r) => String(r.id),
  prestamos: (r) => String(r.id),
  abonosPrestamo: (r) => String(r.id),
  habitos: (r) => String(r.id),
  presupuestos: (r) => String(r.categoriaId),
  habitosLogs: (r) => `${r.habitoId}|${r.fecha}`,
};

/** JSON con las claves de los objetos ordenadas: dos valores iguales dan siempre el mismo texto. */
export function canon(v: unknown): string {
  return JSON.stringify(v, (_k, x) =>
    x && typeof x === "object" && !Array.isArray(x)
      ? Object.fromEntries(Object.entries(x as Registro).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
      : x
  );
}

const igual = (a: unknown, b: unknown) => canon(a) === canon(b);
const esObjeto = (x: unknown): x is Registro => typeof x === "object" && x !== null && !Array.isArray(x);

/** Un valor suelto: b = base, l = local, r = remoto. */
function atomico(b: unknown, l: unknown, r: unknown, ganaLocal: boolean, hayBase: boolean): unknown {
  if (igual(l, r)) return l;
  if (hayBase) {
    if (igual(l, b)) return r; // solo cambió el remoto
    if (igual(r, b)) return l; // solo cambió el local
  } else {
    if (l === undefined) return r;
    if (r === undefined) return l;
  }
  return ganaLocal ? l : r; // los dos lo tocaron
}

function fusionarLista(
  clave: (r: Registro) => string,
  b: Registro[] | undefined,
  l: Registro[] | undefined,
  r: Registro[] | undefined,
  ganaLocal: boolean,
  hayBase: boolean
): Registro[] {
  const mapa = (xs: Registro[] | undefined) => new Map((xs ?? []).map((x) => [clave(x), x] as const));
  const mb = mapa(b);
  const ml = mapa(l);
  const mr = mapa(r);
  const orden: string[] = [];
  const visto = new Set<string>();
  for (const xs of [r ?? [], l ?? []]) {
    for (const x of xs) {
      const k = clave(x);
      if (!visto.has(k)) {
        visto.add(k);
        orden.push(k);
      }
    }
  }
  const salida: Registro[] = [];
  for (const k of orden) {
    const v = atomico(mb.get(k), ml.get(k), mr.get(k), ganaLocal, hayBase) as Registro | undefined;
    if (v !== undefined) salida.push(v);
  }
  return salida;
}

function fusionarMapa(b: Registro | undefined, l: Registro | undefined, r: Registro | undefined, ganaLocal: boolean, hayBase: boolean): Registro {
  const salida: Registro = {};
  for (const k of new Set([...Object.keys(r ?? {}), ...Object.keys(l ?? {})])) {
    const v = atomico(b?.[k], l?.[k], r?.[k], ganaLocal, hayBase);
    if (v !== undefined) salida[k] = v;
  }
  return salida;
}

export function fusionar(base: Cuerpo | null, local: Cuerpo, remoto: Cuerpo, ganaLocal: boolean): Cuerpo {
  const hayBase = base !== null;
  const salida: Cuerpo = {};
  for (const campo of new Set([...Object.keys(remoto), ...Object.keys(local)])) {
    const b = base?.[campo];
    const l = local[campo];
    const r = remoto[campo];
    if (campo === "_v") {
      salida._v = Math.max(Number(l ?? 0), Number(r ?? 0));
      continue;
    }
    const clave = CLAVE_LISTA[campo];
    const listas = [b, l, r].every((x) => x === undefined || Array.isArray(x));
    const objetos = [b, l, r].every((x) => x === undefined || esObjeto(x));
    let v: unknown;
    if (clave && listas) v = fusionarLista(clave, b as Registro[] | undefined, l as Registro[] | undefined, r as Registro[] | undefined, ganaLocal, hayBase);
    else if (objetos && (l !== undefined || r !== undefined)) v = fusionarMapa(b as Registro | undefined, l as Registro | undefined, r as Registro | undefined, ganaLocal, hayBase);
    else v = atomico(b, l, r, ganaLocal, hayBase);
    if (campo === "movimientos" && Array.isArray(v)) v = sinImportadosRepetidos(v as Registro[]);
    if (v !== undefined) salida[campo] = v;
  }
  return salida;
}

/** El mismo extracto importado en dos dispositivos desactualizados crea los mismos movimientos con ids distintos:
 *  se reconocen por su «hash» (las compras idénticas del mismo archivo ya traen un sufijo distinto). */
function sinImportadosRepetidos(movimientos: Registro[]): Registro[] {
  const vistos = new Set<string>();
  return movimientos.filter((m) => {
    if (typeof m.hash !== "string" || !m.hash) return true;
    if (vistos.has(m.hash)) return false;
    vistos.add(m.hash);
    return true;
  });
}
