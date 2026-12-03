// Pastilla discreta de sugerencia: ✨ + texto + un toque para aplicar.
// Nunca cambia nada sola. Hook useIA: llama a /api/sugerir con debounce,
// aborta peticiones viejas y guarda en caché por entrada.

"use client";

import { useEffect, useRef, useState } from "react";
import { Sparkles } from "lucide-react";

export function PastillaIA({ texto, onAplicar, cargando }: { texto?: string; onAplicar?: () => void; cargando?: boolean }) {
  if (cargando) {
    return (
      <span className="inline-flex min-h-9 items-center gap-1 self-start rounded-full border border-[color:var(--f-borde)] px-2.5 text-[11px] font-bold text-[var(--f-tinta2)]" aria-live="polite">
        <Sparkles className="h-3 w-3 animate-pulse" aria-hidden /> IA…
      </span>
    );
  }
  if (!texto) return null;
  return (
    <button
      type="button"
      onClick={onAplicar}
      className="inline-flex min-h-9 max-w-full items-center gap-1.5 self-start rounded-full border border-[color:var(--f-acento)]/40 px-2.5 py-1 text-left text-[11px] font-bold text-[color:var(--f-acento)] transition-colors hover:bg-[color:var(--f-acento-suave)] focus-visible:outline-2 focus-visible:outline-[color:var(--f-acento)]"
    >
      <Sparkles className="h-3 w-3 shrink-0" aria-hidden />
      <span className="min-w-0">{texto}</span>
      {onAplicar && <span className="shrink-0 underline underline-offset-2">Aplicar</span>}
    </button>
  );
}

const memoria = new Map<string, unknown>();

/** Pide a la IA solo si `activo` (las reglas locales no bastaron). */
export function useIA<T>(tipo: "meta" | "habito", texto: string, activo: boolean): { dato: T | null; cargando: boolean } {
  const [estado, setEstado] = useState<{ clave: string; dato: T | null } | null>(null);
  const [pendiente, setPendiente] = useState<string | null>(null);
  const ctl = useRef<AbortController | null>(null);
  const t = texto.trim();
  const clave = `${tipo}|${t.toLowerCase()}`;

  useEffect(() => {
    ctl.current?.abort();
    if (!activo || t.length < 5 || memoria.has(clave)) return;
    const c = new AbortController();
    ctl.current = c;
    const id = setTimeout(async () => {
      setPendiente(clave);
      try {
        const r = await fetch("/api/sugerir", {
          method: "POST", headers: { "Content-Type": "application/json" }, signal: c.signal,
          body: JSON.stringify({ tipo, texto: t }),
        });
        const j = await r.json();
        const dato = j?.ok ? ((j[tipo] as T) ?? null) : null;
        memoria.set(clave, dato);
        setEstado({ clave, dato });
      } catch {
        /* abortada o sin IA: silencio, se sigue con reglas/manual */
      } finally {
        setPendiente((p) => (p === clave ? null : p));
      }
    }, 900);
    return () => { clearTimeout(id); c.abort(); };
  }, [tipo, t, clave, activo]);

  const dato = (memoria.has(clave) ? (memoria.get(clave) as T | null) : estado?.clave === clave ? estado.dato : null) ?? null;
  return { dato: activo ? dato : null, cargando: activo && pendiente === clave };
}
