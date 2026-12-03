// Almacén de zustand respaldado por el servidor: el estado se parte en 3 documentos
// (finanzas, hábitos, ajustes) que se guardan en Nummus con control de versión.
// localStorage queda solo como copia para abrir sin conexión y para migrar datos antiguos.

import type { StateStorage } from "zustand/middleware";
import { api, ApiError } from "@/lib/nummus";

const DOCS = {
  finanzas: ["cuentas", "categorias", "movimientos", "presupuestos", "metas", "memoriaCategorias"],
  habitos: ["habitos", "habitosLogs", "rutina", "rutinaHecha", "notasDiarias"],
  ajustes: ["ajustes"],
} as const;
type Doc = keyof typeof DOCS;
const NOMBRES = Object.keys(DOCS) as Doc[];
const ESPERA_MS = 800;

interface RespuestaDoc {
  key: string;
  version: number;
  body: Record<string, unknown> | null;
}

export type EstadoSync = "guardado" | "guardando" | "sin-conexion" | "conflicto";

const versiones: Partial<Record<Doc, number>> = {};
const subido: Partial<Record<Doc, string>> = {};
const pendiente: Partial<Record<Doc, string>> = {};
let temporizador: ReturnType<typeof setTimeout> | null = null;
let subiendo = false;
let sincronizado = false; // solo se sube después de haber leído el servidor

let alConflicto: (() => void) | null = null;
let alEstado: ((e: EstadoSync) => void) | null = null;
export const configurarSync = (h: { alConflicto?: () => void; alEstado?: (e: EstadoSync) => void }) => {
  alConflicto = h.alConflicto ?? null;
  alEstado = h.alEstado ?? null;
};

function copiaLocal(nombre: string, valor: string | null) {
  try {
    if (valor === null) window.localStorage.removeItem(nombre);
    else window.localStorage.setItem(nombre, valor);
  } catch {
    /* almacenamiento lleno o bloqueado: el servidor es la fuente de verdad */
  }
}

function partir(valor: string): Partial<Record<Doc, string>> | null {
  try {
    const { state, version } = JSON.parse(valor) as { state: Record<string, unknown>; version?: number };
    const salida: Partial<Record<Doc, string>> = {};
    for (const doc of NOMBRES) {
      const cuerpo: Record<string, unknown> = { _v: version ?? 0 };
      for (const campo of DOCS[doc]) if (state[campo] !== undefined) cuerpo[campo] = state[campo];
      salida[doc] = JSON.stringify(cuerpo);
    }
    return salida;
  } catch {
    return null;
  }
}

function programar() {
  if (temporizador) clearTimeout(temporizador);
  temporizador = setTimeout(() => void vaciarPendientes(), ESPERA_MS);
}

/** Sube lo pendiente ya (al ocultar la página o al cerrar sesión). */
export async function vaciarPendientes(): Promise<void> {
  if (temporizador) clearTimeout(temporizador);
  temporizador = null;
  if (subiendo || !sincronizado) return;
  subiendo = true;
  try {
    for (;;) {
      const doc = NOMBRES.find((d) => pendiente[d] !== undefined && pendiente[d] !== subido[d]);
      if (!doc) break;
      const texto = pendiente[doc]!;
      alEstado?.("guardando");
      try {
        const r = await api<{ version: number }>(`/docs/${doc}`, {
          method: "PUT",
          body: { version: versiones[doc] ?? 0, body: JSON.parse(texto) },
          keepalive: texto.length < 60_000,
        });
        versiones[doc] = r.version;
        subido[doc] = texto;
        if (pendiente[doc] === texto) delete pendiente[doc];
      } catch (e) {
        if (e instanceof ApiError && e.status === 409) {
          for (const d of NOMBRES) delete pendiente[d];
          alEstado?.("conflicto");
          alConflicto?.();
        } else {
          alEstado?.("sin-conexion");
          temporizador = setTimeout(() => void vaciarPendientes(), 15_000);
        }
        return;
      }
    }
    alEstado?.("guardado");
  } finally {
    subiendo = false;
  }
}

export const almacenServidor: StateStorage = {
  async getItem(nombre) {
    sincronizado = false;
    let docs: RespuestaDoc[];
    try {
      docs = await Promise.all(NOMBRES.map((d) => api<RespuestaDoc>(`/docs/${d}`)));
    } catch (e) {
      if (e instanceof ApiError && e.status < 500) throw e; // 401 y demás: lo gestiona la pantalla de acceso
      alEstado?.("sin-conexion");
      return window.localStorage.getItem(nombre); // sin conexión: abre con la última copia
    }
    for (const nombreDoc of NOMBRES) delete pendiente[nombreDoc];
    docs.forEach((d, i) => {
      versiones[NOMBRES[i]] = d.version;
      subido[NOMBRES[i]] = d.body ? JSON.stringify(d.body) : undefined;
    });
    sincronizado = true;
    if (docs.every((d) => d.version === 0)) {
      // Servidor vacío: sube los datos que ya hubiera en este navegador (migración) o empieza de cero.
      const local = window.localStorage.getItem(nombre);
      const partes = local ? partir(local) : null;
      if (partes) {
        Object.assign(pendiente, partes);
        programar();
      }
      return local;
    }
    const estado: Record<string, unknown> = {};
    let version = 0;
    docs.forEach((d) => {
      if (!d.body) return;
      const { _v, ...campos } = d.body as { _v?: number } & Record<string, unknown>;
      version = Math.max(version, typeof _v === "number" ? _v : 0);
      Object.assign(estado, campos);
    });
    const valor = JSON.stringify({ state: estado, version });
    copiaLocal(nombre, valor);
    return valor;
  },

  setItem(nombre, valor) {
    copiaLocal(nombre, valor);
    const partes = partir(valor);
    if (!partes) return;
    for (const doc of NOMBRES) if (partes[doc] !== undefined) pendiente[doc] = partes[doc];
    if (sincronizado) programar();
  },

  removeItem(nombre) {
    copiaLocal(nombre, null);
  },
};
