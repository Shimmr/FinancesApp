// Almacén de zustand respaldado por el servidor, con cola sin conexión.
//
// El estado se parte en 3 documentos (finanzas, hábitos, ajustes) guardados en Nummus con control de versión.
// En este dispositivo se guarda siempre una copia del estado y la «base» (la última versión que el servidor
// confirmó). Si el servidor no responde, la app sigue funcionando con la copia local; lo que difiera de la base
// es lo pendiente, sobrevive a cerrar o recargar, y se envía al reconectar. Si mientras tanto otro dispositivo
// también cambió algo, se fusiona por registro (ver fusion.ts): se conservan los cambios de ambos y, si tocaron
// el mismo registro, gana el que se editó más tarde.

import type { StateStorage } from "zustand/middleware";
import { api, ApiError } from "@/lib/nummus";
import { canon, fusionar, type Cuerpo } from "@/lib/fusion";

const DOCS = {
  finanzas: ["cuentas", "categorias", "movimientos", "presupuestos", "metas", "prestamos", "abonosPrestamo", "memoriaCategorias"],
  habitos: ["habitos", "habitosLogs", "rutina", "rutinaHecha", "notasDiarias"],
  ajustes: ["ajustes", "ultimaIA", "consejosIA"],
} as const;
type Doc = keyof typeof DOCS;
const NOMBRES = Object.keys(DOCS) as Doc[];

const CLAVE_BASE = "nummus:base";
const CLAVE_EDITADO = "nummus:editado";
const ESPERA_MS = 800;
const REINTENTO_MS = 15_000;

interface RespuestaDoc {
  key: string;
  version: number;
  body: Cuerpo | null;
  updated_at: string | null;
}
/** Lo último que el servidor confirmó de un documento. */
interface Base {
  version: number;
  texto: string;
}
type Bases = Partial<Record<Doc, Base>>;
type Textos = Partial<Record<Doc, string>>;

export type EstadoSync = "guardado" | "guardando" | "sincronizando" | "sin-conexion" | "sesion";
type Resultado = "ok" | "conflicto" | "sin-conexion" | "sesion";

// ── estado del módulo ────────────────────────────────────────────────────────
let ultimoValor: string | null = null; // último JSON completo que escribió el store
let bases: Bases | null = null;
let editado: Partial<Record<Doc, number>> | null = null;
let temporizador: ReturnType<typeof setTimeout> | null = null;
let reintento: ReturnType<typeof setInterval> | null = null;
let ocupado = false;
let repetir = false;

let aplicar: ((estado: Record<string, unknown>) => void) | null = null;
let alEstado: ((e: EstadoSync) => void) | null = null;
let alFusion: (() => void) | null = null;
export const configurarSync = (h: {
  aplicar?: (estado: Record<string, unknown>) => void;
  alEstado?: (e: EstadoSync) => void;
  alFusion?: () => void;
}) => {
  aplicar = h.aplicar ?? null;
  alEstado = h.alEstado ?? null;
  alFusion = h.alFusion ?? null;
};

// ── almacenamiento local ─────────────────────────────────────────────────────
function leer<T>(clave: string): T | null {
  try {
    const t = window.localStorage.getItem(clave);
    return t ? (JSON.parse(t) as T) : null;
  } catch {
    return null;
  }
}
function escribir(clave: string, valor: string | null) {
  try {
    if (valor === null) window.localStorage.removeItem(clave);
    else window.localStorage.setItem(clave, valor);
  } catch {
    /* almacenamiento lleno o bloqueado */
  }
}
const getBases = (): Bases => (bases ??= leer<Bases>(CLAVE_BASE) ?? {});
const guardarBases = () => escribir(CLAVE_BASE, JSON.stringify(getBases()));
const getEditado = () => (editado ??= leer<Partial<Record<Doc, number>>>(CLAVE_EDITADO) ?? {});

/** ¿Este dispositivo ya se sincronizó alguna vez? (si no, no hay base y no se puede abrir sin conexión) */
export const haySincronizacionPrevia = () => Object.keys(getBases()).length > 0;

// ── conversión estado ⇄ documentos ───────────────────────────────────────────
function partir(valor: string | null): Textos | null {
  if (!valor) return null;
  try {
    const { state, version } = JSON.parse(valor) as { state: Record<string, unknown>; version?: number };
    const salida: Textos = {};
    for (const doc of NOMBRES) {
      const cuerpo: Cuerpo = { _v: version ?? 0 };
      for (const campo of DOCS[doc]) if (state[campo] !== undefined) cuerpo[campo] = state[campo];
      salida[doc] = canon(cuerpo);
    }
    return salida;
  } catch {
    return null;
  }
}

function armar(finales: Partial<Record<Doc, Cuerpo>>): { valor: string; estado: Record<string, unknown> } {
  const estado: Record<string, unknown> = {};
  let version = 0;
  for (const doc of NOMBRES) {
    const cuerpo = finales[doc];
    if (!cuerpo) continue;
    const { _v, ...campos } = cuerpo as { _v?: number } & Cuerpo;
    version = Math.max(version, typeof _v === "number" ? _v : 0);
    Object.assign(estado, campos);
  }
  return { valor: JSON.stringify({ state: estado, version }), estado };
}

const fechaServidor = (s: string | null) => (s ? Date.parse(s.replace(" ", "T") + "Z") : 0);

function hayPendientes(): boolean {
  const locales = partir(ultimoValor);
  if (!locales) return false;
  return NOMBRES.some((d) => locales[d] !== undefined && locales[d] !== getBases()[d]?.texto);
}

// ── decidir qué queda en cada documento ──────────────────────────────────────
function resolver(remotos: RespuestaDoc[], locales: Textos): Partial<Record<Doc, Cuerpo>> {
  const finales: Partial<Record<Doc, Cuerpo>> = {};
  remotos.forEach((remoto, i) => {
    const doc = NOMBRES[i];
    const base = getBases()[doc];
    const textoLocal = locales[doc];
    const local = textoLocal ? (JSON.parse(textoLocal) as Cuerpo) : null;
    if (!remoto.body) {
      if (local) finales[doc] = local; // el servidor aún no tiene este documento
      return;
    }
    if (base && remoto.version === base.version) {
      finales[doc] = local ?? remoto.body; // nadie más cambió nada: lo local pendiente simplemente se sube
      return;
    }
    const sucio = Boolean(base) && local !== null && textoLocal !== base!.texto;
    if (!sucio) {
      finales[doc] = remoto.body; // solo cambió el servidor (o este dispositivo es nuevo): se adopta
    } else {
      const ganaLocal = (getEditado()[doc] ?? 0) > fechaServidor(remoto.updated_at);
      finales[doc] = fusionar(JSON.parse(base!.texto) as Cuerpo, local!, remoto.body, ganaLocal);
    }
    getBases()[doc] = { version: remoto.version, texto: canon(remoto.body) };
  });
  guardarBases();
  return finales;
}

async function leerServidor(): Promise<RespuestaDoc[] | "sesion" | "sin-conexion"> {
  try {
    return await Promise.all(NOMBRES.map((d) => api<RespuestaDoc>(`/docs/${d}`)));
  } catch (e) {
    if (e instanceof ApiError && e.status < 500) return "sesion"; // 401 y similares
    return "sin-conexion";
  }
}

/** Trae lo del servidor, lo fusiona con lo local y lo aplica al store. */
async function fusionarConServidor(): Promise<Resultado> {
  const remotos = await leerServidor();
  if (remotos === "sesion" || remotos === "sin-conexion") return remotos;
  const locales = partir(ultimoValor);
  if (!locales) return "ok";
  const finales = resolver(remotos, locales);
  const cambio = NOMBRES.some((d) => finales[d] !== undefined && canon(finales[d]) !== locales[d]);
  if (cambio && aplicar) {
    aplicar(armar(finales).estado); // el store llama a setItem, que actualiza ultimoValor
    alFusion?.();
  }
  return "ok";
}

/** Sube los documentos que difieren de la base. */
async function subirPendientes(): Promise<Resultado> {
  const locales = partir(ultimoValor);
  if (!locales) return "ok";
  for (const doc of NOMBRES) {
    const texto = locales[doc];
    const base = getBases()[doc];
    if (texto === undefined || base?.texto === texto) continue;
    try {
      const r = await api<{ version: number }>(`/docs/${doc}`, {
        method: "PUT",
        body: { version: base?.version ?? 0, body: JSON.parse(texto) },
        keepalive: texto.length < 60_000,
      });
      getBases()[doc] = { version: r.version, texto };
      guardarBases();
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) return "conflicto";
      if (e instanceof ApiError && e.status < 500) return "sesion";
      return "sin-conexion";
    }
  }
  return "ok";
}

// ── ciclo de sincronización ──────────────────────────────────────────────────
function activarReintento() {
  if (!reintento) reintento = setInterval(() => void sincronizarAhora(), REINTENTO_MS);
}
function desactivarReintento() {
  if (reintento) clearInterval(reintento);
  reintento = null;
}

async function ciclo(traer: boolean): Promise<void> {
  if (ocupado) {
    repetir = true;
    return;
  }
  ocupado = true;
  try {
    let primera = traer;
    for (let vuelta = 0; vuelta < 6; vuelta++) {
      repetir = false;
      if (primera) {
        alEstado?.("sincronizando");
        const f = await fusionarConServidor();
        primera = false;
        if (f !== "ok") return terminar(f);
      }
      if (hayPendientes()) alEstado?.("guardando");
      const r = await subirPendientes();
      if (r === "ok") {
        if (repetir || hayPendientes()) continue;
        desactivarReintento();
        alEstado?.("guardado");
        return;
      }
      if (r === "conflicto") {
        primera = true; // otro dispositivo cambió: fusionar y volver a intentar
        continue;
      }
      return terminar(r);
    }
  } finally {
    ocupado = false;
  }
}

function terminar(r: Resultado) {
  if (r === "sesion") alEstado?.("sesion");
  else if (r === "sin-conexion") {
    alEstado?.("sin-conexion");
    activarReintento();
  }
}

function programar() {
  if (temporizador) clearTimeout(temporizador);
  temporizador = setTimeout(() => void ciclo(false), ESPERA_MS);
}

/** Sube lo pendiente ya (al ocultar la página). */
export async function vaciarPendientes(): Promise<void> {
  if (temporizador) clearTimeout(temporizador);
  temporizador = null;
  if (hayPendientes()) await ciclo(false);
}

/** Reconectar: trae lo de otros dispositivos, fusiona y sube lo pendiente. */
export async function sincronizarAhora(): Promise<void> {
  if (temporizador) clearTimeout(temporizador);
  temporizador = null;
  await ciclo(true);
}

// ── el almacén ───────────────────────────────────────────────────────────────
export const almacenServidor: StateStorage = {
  async getItem(nombre) {
    const local = window.localStorage.getItem(nombre);
    const remotos = await leerServidor();
    if (remotos === "sesion") throw new ApiError(401, "Sesión no iniciada");
    if (remotos === "sin-conexion") {
      // Servidor caído: se abre con la copia local y se reintenta en segundo plano.
      ultimoValor = local;
      alEstado?.("sin-conexion");
      activarReintento();
      return local;
    }
    if (remotos.every((d) => d.version === 0)) {
      // Servidor vacío (instalación nueva o base restaurada): se suben los datos de este navegador, si hay.
      bases = {};
      guardarBases();
      ultimoValor = local;
      if (partir(local)) programar();
      return local;
    }
    const locales = partir(local) ?? {};
    const finales = resolver(remotos, locales);
    const { valor } = armar(finales);
    escribir(nombre, valor);
    ultimoValor = valor;
    if (hayPendientes()) programar();
    return valor;
  },

  setItem(nombre, valor) {
    escribir(nombre, valor);
    const nuevas = partir(valor);
    const previas = partir(ultimoValor);
    ultimoValor = valor;
    if (!nuevas) return;
    if (previas) {
      for (const doc of NOMBRES) if (previas[doc] !== nuevas[doc]) getEditado()[doc] = Date.now();
      escribir(CLAVE_EDITADO, JSON.stringify(getEditado()));
    }
    if (hayPendientes()) programar();
  },

  removeItem(nombre) {
    escribir(nombre, null);
  },
};
