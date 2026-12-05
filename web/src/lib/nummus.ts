// Cliente del servidor Nummus (FastAPI). Next lo reenvía desde /n/* (ver next.config.ts), así que
// el navegador habla siempre con el mismo origen y la cookie de sesión viaja sola.

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public datos?: unknown
  ) {
    super(message);
  }
}

interface Opciones {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
  keepalive?: boolean;
}

export async function api<T>(ruta: string, opciones: Opciones = {}): Promise<T> {
  const tieneCuerpo = opciones.body !== undefined;
  const esForm = opciones.body instanceof FormData; // el navegador pone solo el Content-Type de los formularios
  const r = await fetch(`/n${ruta}`, {
    method: opciones.method ?? "GET",
    headers: tieneCuerpo && !esForm ? { "Content-Type": "application/json" } : undefined,
    body: !tieneCuerpo ? undefined : esForm ? (opciones.body as FormData) : JSON.stringify(opciones.body),
    credentials: "same-origin",
    cache: "no-store",
    keepalive: opciones.keepalive,
  });
  const texto = await r.text();
  let datos: unknown = null;
  try {
    datos = texto ? JSON.parse(texto) : null;
  } catch {
    datos = null;
  }
  if (!r.ok) {
    const detalle = (datos as { detail?: unknown } | null)?.detail;
    throw new ApiError(r.status, typeof detalle === "string" ? detalle : `Error ${r.status}`, datos);
  }
  return datos as T;
}
