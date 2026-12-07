// Service worker: guarda la «carcasa» de la app para poder abrirla aunque el servidor esté caído.
// Los datos nunca se guardan aquí: /n/* (API) y /api/* (IA) van siempre a la red; los datos pendientes
// los gestiona la cola sin conexión de la propia app (ver almacen-servidor.ts).

const VERSION = "finanzas-v1";
const ESTATICOS = `${VERSION}-estaticos`;
const PAGINAS = `${VERSION}-paginas`;
const MAX_ESTATICOS = 150;
const ESPERA_RED_MS = 4000;

self.addEventListener("install", (evento) => {
  evento.waitUntil(
    caches
      .open(PAGINAS)
      .then((c) => c.addAll(["/", "/manifest.webmanifest", "/icon-192.png"]))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    (async () => {
      for (const clave of await caches.keys()) if (!clave.startsWith(VERSION)) await caches.delete(clave);
      await self.clients.claim();
    })()
  );
});

async function recortar(nombre, maximo) {
  const cache = await caches.open(nombre);
  const claves = await cache.keys();
  for (const k of claves.slice(0, Math.max(0, claves.length - maximo))) await cache.delete(k);
}

// Archivos con hash en el nombre (_next/static): nunca cambian, se sirven de la copia si existe.
async function primeroCopia(req) {
  const copia = await caches.match(req);
  if (copia) return copia;
  const resp = await fetch(req);
  if (resp.ok) {
    const cache = await caches.open(ESTATICOS);
    await cache.put(req, resp.clone());
    recortar(ESTATICOS, MAX_ESTATICOS);
  }
  return resp;
}

// Páginas: primero la red (así llegan las versiones nuevas); si no responde, la última copia.
async function primeroRed(req) {
  try {
    const resp = await Promise.race([
      fetch(req),
      new Promise((_, rechazar) => setTimeout(() => rechazar(new Error("tiempo agotado")), ESPERA_RED_MS)),
    ]);
    if (resp.ok) {
      const cache = await caches.open(PAGINAS);
      cache.put(req, resp.clone());
    }
    return resp;
  } catch (e) {
    const copia = (await caches.match(req)) || (await caches.match("/"));
    if (copia) return copia;
    throw e;
  }
}

// Iconos y demás: la copia al instante y se refresca en segundo plano.
async function copiaYRefresco(req) {
  const copia = await caches.match(req);
  const red = fetch(req)
    .then(async (resp) => {
      if (resp.ok) (await caches.open(PAGINAS)).put(req, resp.clone());
      return resp;
    })
    .catch(() => null);
  return copia || (await red) || Response.error();
}

self.addEventListener("fetch", (evento) => {
  const req = evento.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/n/") || url.pathname.startsWith("/api/")) return;
  if (url.pathname.startsWith("/_next/static/")) return evento.respondWith(primeroCopia(req));
  if (req.mode === "navigate") return evento.respondWith(primeroRed(req));
  evento.respondWith(copiaYRefresco(req));
});
