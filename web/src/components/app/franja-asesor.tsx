// Franja del asesor por sección: un consejo corto calculado con reglas locales
// (sin IA, sin red). «Preguntar» abre la burbuja con la pregunta ya escrita.
// Se puede cerrar; no vuelve en la sesión. Solo aparece si hay algo útil.

"use client";

import { useMemo, useState } from "react";
import { Sparkles, X } from "lucide-react";
import { useApp } from "@/store/app";
import { useUI } from "@/store/ui";
import { estadoMeta, estadoPresupuestos, movsDesde } from "@/lib/calculos";
import { fmtCOP } from "@/lib/formato";
import { gastosPorConcepto } from "@/lib/contexto-ia";
import { sugerirAbono } from "@/lib/sugerencias";

type Seccion = "movimientos" | "presupuestos" | "ahorro";
const cerradas = new Set<string>();
const inicioMes = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`; };

export function FranjaAsesor({ seccion }: { seccion: Seccion }) {
  const movimientos = useApp((s) => s.movimientos);
  const categorias = useApp((s) => s.categorias);
  const presupuestos = useApp((s) => s.presupuestos);
  const metas = useApp((s) => s.metas);
  const abrirBurbuja = useUI((s) => s.abrirBurbuja);
  const [, refrescar] = useState(0);

  const consejo = useMemo((): { texto: string; pregunta: string } | null => {
    const mes = movsDesde(movimientos, inicioMes());
    if (seccion === "movimientos") {
      const c = gastosPorConcepto(mes).find((x) => x.veces >= 3 && x.total >= 30_000);
      return c ? { texto: `${c.veces} gastos en «${c.nombre}» suman ${fmtCOP(c.total)} este mes: los pequeños también pesan.`, pregunta: "¿En qué microgastos se me va la plata?" } : null;
    }
    if (seccion === "presupuestos") {
      const f = estadoPresupuestos(categorias, presupuestos, mes).filter((x) => x.pct >= 80).sort((a, b) => b.pct - a.pct)[0];
      if (!f) return null;
      return {
        texto: f.estado === "excedido" ? `${f.categoria.nombre} se pasó ${fmtCOP(f.exceso)} del límite.` : `${f.categoria.nombre} va al ${Math.round(f.pct)} %: quedan ${fmtCOP(Math.max(0, f.presupuesto - f.gastado))}.`,
        pregunta: `¿Cómo puedo bajar el gasto en ${f.categoria.nombre}?`,
      };
    }
    const m = metas.map(estadoMeta).find((e) => !e.completada);
    if (!m) return null;
    const s = sugerirAbono({ objetivo: m.meta.objetivo, ahorrado: m.ahorrado, fechaLimite: m.meta.fechaLimite });
    return s ? { texto: `${m.meta.nombre}: con ${fmtCOP(s.monto)} al mes llegas en ~${s.meses} ${s.meses === 1 ? "mes" : "meses"}.`, pregunta: `¿Cómo voy con mi meta ${m.meta.nombre}?` } : null;
  }, [seccion, movimientos, categorias, presupuestos, metas]);

  if (!consejo || cerradas.has(seccion)) return null;
  return (
    <div className="flex items-center gap-2 rounded-[var(--f-radio)] border border-[color:var(--f-acento)]/30 py-1 pl-3 pr-1 text-xs" style={{ background: "var(--f-acento-suave)" }} role="note">
      <Sparkles className="h-3.5 w-3.5 shrink-0 text-[color:var(--f-acento)]" aria-hidden />
      <p className="min-w-0 flex-1 font-semibold text-[var(--f-tinta)]">{consejo.texto}</p>
      <button type="button" onClick={() => abrirBurbuja(consejo.pregunta)} className="min-h-9 shrink-0 rounded-full px-2 font-bold text-[color:var(--f-acento)] underline underline-offset-2">Preguntar</button>
      <button type="button" onClick={() => { cerradas.add(seccion); refrescar((n) => n + 1); }} aria-label="Cerrar consejo" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--f-tinta2)]">
        <X className="h-3.5 w-3.5" aria-hidden />
      </button>
    </div>
  );
}
