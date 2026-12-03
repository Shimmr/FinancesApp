// Editores de la sección Hábitos: nuevo/editar hábito y rutina.

"use client";

import { useState } from "react";
import { Plus, Sparkles, Trash2, X } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";
import { useToast } from "@/hooks/use-toast";
import { useApp } from "@/store/app";
import type { BloqueRutina, Habito } from "@/lib/tipos";
import { DIAS_CORTOS } from "@/lib/formato";
import { BotonAcento, Chip, IconoHabito, NOMBRES_ICONOS_HABITO } from "./ui-compartido";
import { cn } from "@/lib/utils";

export const COLORES_HABITO = ["#22d3ee", "#34d399", "#fbbf24", "#fb7185", "#f472b6", "#a78bfa", "#8b5cf6", "#f97316"];

// ── Editor de rutina ────────────────────────────────────────────────

export function EditorRutina({ abierto, onCerrar }: { abierto: boolean; onCerrar: () => void }) {
  const esMovil = useIsMobile();
  return (
    <Sheet open={abierto} onOpenChange={(a) => (a ? null : onCerrar())}>
      <SheetContent
        side={esMovil ? "bottom" : "right"}
        className="scrollbar-fina flex max-h-[92dvh] flex-col gap-0 overflow-y-auto border-[color:var(--f-borde)] bg-[color:var(--f-bg2)] text-[var(--f-tinta)] sm:max-w-md"
      >
        {/* El contenido se monta cada vez que se abre: el estado arranca de la rutina actual. */}
        {abierto && <ContenidoRutina onCerrar={onCerrar} />}
      </SheetContent>
    </Sheet>
  );
}

function ContenidoRutina({ onCerrar }: { onCerrar: () => void }) {
  const rutina = useApp((s) => s.rutina);
  const actualizarRutina = useApp((s) => s.actualizarRutina);
  const { toast } = useToast();

  const [dias, setDias] = useState(rutina.dias);
  const [hora, setHora] = useState(rutina.hora);
  const [bloques, setBloques] = useState<BloqueRutina[]>(rutina.bloques);
  const [nota, setNota] = useState(rutina.nota ?? "");

  function cambiarBloque(id: string, cambios: Partial<BloqueRutina>) {
    setBloques((bs) => bs.map((b) => (b.id === id ? { ...b, ...cambios } : b)));
  }

  function guardar() {
    actualizarRutina({ dias, hora, bloques, nota });
    toast({ title: "Rutina actualizada", description: `${bloques.length} bloques · ${hora}` });
    onCerrar();
  }

  return (
    <>
        <SheetHeader className="text-left">
          <SheetTitle className="fuente-titulo text-lg font-bold">Editar rutina y horario</SheetTitle>
          <SheetDescription className="flex items-center gap-1.5 text-xs text-[var(--f-tinta2)]">
            <Sparkles className="h-3.5 w-3.5 text-[color:var(--f-acento)]" aria-hidden />
            Pronto: la IA arma y ajusta tu rutina
          </SheetDescription>
        </SheetHeader>
        <form
          className="flex flex-col gap-5 px-4 pb-[calc(1rem+env(safe-area-inset-bottom))]"
          onSubmit={(e) => {
            e.preventDefault();
            guardar();
          }}
        >
          <div className="flex flex-col gap-2">
            <span className="text-xs font-bold uppercase tracking-wide text-[var(--f-tinta2)]">Días</span>
            <div className="flex flex-wrap gap-2">
              {DIAS_CORTOS.map((d, i) => (
                <Chip
                  key={d + i}
                  activo={dias[i]}
                  onClick={() => setDias(dias.map((v, j) => (j === i ? !v : v)))}
                  className="min-w-11 justify-center"
                >
                  {d}
                </Chip>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="hora-rutina" className="text-xs font-bold uppercase tracking-wide text-[var(--f-tinta2)]">
              Hora
            </label>
            <input
              id="hora-rutina"
              type="time"
              value={hora}
              onChange={(e) => setHora(e.target.value)}
              className="min-h-11 w-32 rounded-[calc(var(--f-radio)*0.75)] border border-[color:var(--f-borde)] bg-[color:var(--f-fondo-embed)] px-3 text-sm focus:border-[color:var(--f-acento)] focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-xs font-bold uppercase tracking-wide text-[var(--f-tinta2)]">Bloques</span>
            {bloques.map((b) => (
              <div key={b.id} className="flex flex-col gap-1.5 rounded-[calc(var(--f-radio)*0.75)] p-2.5" style={{ background: "var(--f-fondo-embed)" }}>
                <div className="flex items-center gap-2">
                  <input
                    value={b.nombre}
                    onChange={(e) => cambiarBloque(b.id, { nombre: e.target.value })}
                    aria-label="Nombre del bloque"
                    className="min-h-11 flex-1 rounded-[calc(var(--f-radio)*0.5)] border border-[color:var(--f-borde)] bg-[color:var(--f-bg2)] px-2.5 text-sm font-semibold focus:border-[color:var(--f-acento)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setBloques(bs => bs.filter((x) => x.id !== b.id))}
                    aria-label={`Quitar ${b.nombre}`}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[color:var(--f-gasto)] hover:bg-[color:var(--f-gasto)]/10"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    inputMode="numeric"
                    value={b.series}
                    onChange={(e) => cambiarBloque(b.id, { series: Number(e.target.value.replace(/[^\d]/g, "")) || 0 })}
                    aria-label="Series"
                    className="cifras min-h-11 w-16 rounded-[calc(var(--f-radio)*0.5)] border border-[color:var(--f-borde)] bg-[color:var(--f-bg2)] px-2 text-center text-sm focus:border-[color:var(--f-acento)] focus:outline-none"
                  />
                  <span className="text-sm text-[var(--f-tinta2)]">×</span>
                  <input
                    value={b.reps}
                    onChange={(e) => cambiarBloque(b.id, { reps: e.target.value })}
                    aria-label="Repeticiones"
                    className="min-h-11 w-24 rounded-[calc(var(--f-radio)*0.5)] border border-[color:var(--f-borde)] bg-[color:var(--f-bg2)] px-2 text-center text-sm focus:border-[color:var(--f-acento)] focus:outline-none"
                  />
                  <input
                    value={b.nota ?? ""}
                    onChange={(e) => cambiarBloque(b.id, { nota: e.target.value })}
                    placeholder="nota"
                    aria-label="Nota del bloque"
                    className="min-h-11 flex-1 rounded-[calc(var(--f-radio)*0.5)] border border-[color:var(--f-borde)] bg-[color:var(--f-bg2)] px-2.5 text-xs focus:border-[color:var(--f-acento)] focus:outline-none"
                  />
                </div>
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                setBloques((bs) => [
                  ...bs,
                  { id: `bloque-${Date.now().toString(36)}`, nombre: "Nuevo ejercicio", series: 3, reps: "10" },
                ])
              }
              className="flex min-h-11 items-center justify-center gap-2 rounded-full border border-dashed border-[color:var(--f-borde)] text-sm font-bold text-[var(--f-tinta2)] hover:border-[color:var(--f-acento)] hover:text-[color:var(--f-acento)]"
            >
              <Plus className="h-4 w-4" aria-hidden /> Agregar bloque
            </button>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="nota-rutina" className="text-xs font-bold uppercase tracking-wide text-[var(--f-tinta2)]">
              Nota
            </label>
            <textarea
              id="nota-rutina"
              value={nota}
              onChange={(e) => setNota(e.target.value)}
              rows={2}
              placeholder="Dominadas: test cuando tenga barra"
              className="rounded-[calc(var(--f-radio)*0.75)] border border-[color:var(--f-borde)] bg-[color:var(--f-fondo-embed)] p-3 text-sm focus:border-[color:var(--f-acento)] focus:outline-none"
            />
          </div>

          <BotonAcento type="submit" className="w-full">
            Guardar rutina
          </BotonAcento>
        </form>
    </>
  );
}

// ── Editor de hábito (nuevo / editar) ──────────────────────────────

export interface DatosHabito {
  nombre: string;
  icono: string;
  tipo: "siono" | "cantidad" | "veces";
  objetivo: number;
  unidad: string;
  dias: boolean[];
  hora: string;
  color: string;
  metaId: string;
  categoriaGastoId: string;
  mensaje: string;
}

const HABITO_VACIO: DatosHabito = {
  nombre: "",
  icono: "Dumbbell",
  tipo: "siono",
  objetivo: 20,
  unidad: "min",
  dias: [true, true, true, true, true, true, true],
  hora: "",
  color: COLORES_HABITO[0],
  metaId: "",
  categoriaGastoId: "",
  mensaje: "",
};

export function EditorHabito({
  abierto,
  onCerrar,
  habito,
}: {
  abierto: boolean;
  onCerrar: () => void;
  habito?: Habito;
}) {
  const esMovil = useIsMobile();
  return (
    <Sheet open={abierto} onOpenChange={(a) => (a ? null : onCerrar())}>
      <SheetContent
        side={esMovil ? "bottom" : "right"}
        className="scrollbar-fina flex max-h-[92dvh] flex-col gap-0 overflow-y-auto border-[color:var(--f-borde)] bg-[color:var(--f-bg2)] text-[var(--f-tinta)] sm:max-w-md"
      >
        {/* El contenido se monta cada vez que se abre: el estado arranca del hábito actual. */}
        {abierto && <ContenidoHabito onCerrar={onCerrar} habito={habito} />}
      </SheetContent>
    </Sheet>
  );
}

function ContenidoHabito({
  onCerrar,
  habito,
}: {
  onCerrar: () => void;
  habito?: Habito;
}) {
  const metas = useApp((s) => s.metas);
  const categorias = useApp((s) => s.categorias);
  const agregarHabito = useApp((s) => s.agregarHabito);
  const actualizarHabito = useApp((s) => s.actualizarHabito);
  const archivarHabito = useApp((s) => s.archivarHabito);
  const { toast } = useToast();

  const [d, setD] = useState<DatosHabito>(() =>
    habito
      ? {
          nombre: habito.nombre,
          icono: habito.icono,
          tipo: habito.tipo,
          objetivo: habito.objetivo ?? 20,
          unidad: habito.unidad ?? "min",
          dias: habito.dias,
          hora: habito.hora ?? "",
          color: habito.color,
          metaId: habito.metaId ?? "",
          categoriaGastoId: habito.categoriaGastoId ?? "",
          mensaje: habito.mensaje,
        }
      : HABITO_VACIO,
  );
  const [confirmarArchivo, setConfirmarArchivo] = useState(false);

  function guardar() {
    if (!d.nombre.trim()) return;
    const base = {
      nombre: d.nombre.trim(),
      icono: d.icono,
      tipo: d.tipo,
      dias: d.dias,
      hora: d.hora || undefined,
      color: d.color,
      metaId: d.metaId || undefined,
      categoriaGastoId: d.categoriaGastoId || undefined,
      mensaje: d.mensaje.trim() || "Cada día cuenta, aunque sea poquito.",
      objetivo: d.tipo === "siono" ? undefined : d.objetivo,
      unidad: d.tipo === "cantidad" ? d.unidad || "min" : undefined,
    };
    if (habito) {
      actualizarHabito(habito.id, base);
      toast({ title: "Hábito actualizado", description: base.nombre });
    } else {
      agregarHabito(base);
      toast({ title: "Hábito creado", description: base.nombre });
    }
    onCerrar();
  }

  return (
    <>
      <SheetHeader className="text-left">
          <SheetTitle className="fuente-titulo text-lg font-bold">{habito ? "Editar hábito" : "Nuevo hábito"}</SheetTitle>
          <SheetDescription className="text-xs text-[var(--f-tinta2)]">
            {habito ? "Ajusta lo que necesites y guarda." : "Elige tipo, color y horario: lo demás lo lleva la app."}
          </SheetDescription>
        </SheetHeader>
        <form
          className="flex flex-col gap-5 px-4 pb-[calc(1rem+env(safe-area-inset-bottom))]"
          onSubmit={(e) => {
            e.preventDefault();
            guardar();
          }}
        >
          <div className="flex flex-col gap-1.5">
            <label htmlFor="hab-nombre" className="text-xs font-bold uppercase tracking-wide text-[var(--f-tinta2)]">
              Nombre
            </label>
            <input
              id="hab-nombre"
              autoFocus
              value={d.nombre}
              onChange={(e) => setD({ ...d, nombre: e.target.value })}
              placeholder="Meditar 10 min"
              className="min-h-11 rounded-[calc(var(--f-radio)*0.75)] border border-[color:var(--f-borde)] bg-[color:var(--f-fondo-embed)] px-3.5 text-sm focus:border-[color:var(--f-acento)] focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-xs font-bold uppercase tracking-wide text-[var(--f-tinta2)]">Icono</span>
            <div className="grid grid-cols-6 gap-2" role="group" aria-label="Icono del hábito">
              {NOMBRES_ICONOS_HABITO.map((nombre) => (
                <button
                  key={nombre}
                  type="button"
                  onClick={() => setD({ ...d, icono: nombre })}
                  aria-label={nombre}
                  aria-pressed={d.icono === nombre}
                  className={cn(
                    "flex h-11 items-center justify-center rounded-[calc(var(--f-radio)*0.75)] transition-all",
                    d.icono === nombre ? "ring-2" : "hover:bg-[color:var(--f-fondo-embed)]"
                  )}
                  style={d.icono === nombre ? { background: "var(--f-fondo-embed)", color: d.color, boxShadow: `0 0 0 2px ${d.color}` } : { color: "var(--f-tinta2)" }}
                >
                  <IconoHabito nombre={nombre} className="h-5 w-5" />
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-xs font-bold uppercase tracking-wide text-[var(--f-tinta2)]">Tipo</span>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: "siono", nombre: "Sí / no" },
                  { id: "cantidad", nombre: "Cantidad diaria" },
                  { id: "veces", nombre: "Veces por semana" },
                ] as const
              ).map((t) => (
                <Chip key={t.id} activo={d.tipo === t.id} onClick={() => setD({ ...d, tipo: t.id })}>
                  {t.nombre}
                </Chip>
              ))}
            </div>
            {d.tipo === "cantidad" && (
              <div className="flex items-center gap-2">
                <input
                  inputMode="numeric"
                  value={d.objetivo}
                  onChange={(e) => setD({ ...d, objetivo: Number(e.target.value.replace(/[^\d]/g, "")) || 0 })}
                  aria-label="Objetivo diario"
                  className="cifras min-h-11 w-20 rounded-[calc(var(--f-radio)*0.75)] border border-[color:var(--f-borde)] bg-[color:var(--f-fondo-embed)] px-2 text-center text-sm focus:border-[color:var(--f-acento)] focus:outline-none"
                />
                <input
                  value={d.unidad}
                  onChange={(e) => setD({ ...d, unidad: e.target.value })}
                  placeholder="min / páginas / vasos"
                  aria-label="Unidad"
                  className="min-h-11 flex-1 rounded-[calc(var(--f-radio)*0.75)] border border-[color:var(--f-borde)] bg-[color:var(--f-fondo-embed)] px-3 text-sm focus:border-[color:var(--f-acento)] focus:outline-none"
                />
              </div>
            )}
            {d.tipo === "veces" && (
              <div className="flex items-center gap-2">
                <input
                  inputMode="numeric"
                  value={d.objetivo}
                  onChange={(e) => setD({ ...d, objetivo: Number(e.target.value.replace(/[^\d]/g, "")) || 0 })}
                  aria-label="Veces por semana"
                  className="cifras min-h-11 w-20 rounded-[calc(var(--f-radio)*0.75)] border border-[color:var(--f-borde)] bg-[color:var(--f-fondo-embed)] px-2 text-center text-sm focus:border-[color:var(--f-acento)] focus:outline-none"
                />
                <span className="text-sm text-[var(--f-tinta2)]">veces por semana</span>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-xs font-bold uppercase tracking-wide text-[var(--f-tinta2)]">Días</span>
            <div className="flex flex-wrap gap-2">
              {DIAS_CORTOS.map((dd, i) => (
                <Chip
                  key={dd + i}
                  activo={d.dias[i]}
                  onClick={() => setD({ ...d, dias: d.dias.map((v, j) => (j === i ? !v : v)) })}
                  className="min-w-11 justify-center"
                >
                  {dd}
                </Chip>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="hab-hora" className="text-xs font-bold uppercase tracking-wide text-[var(--f-tinta2)]">
                Hora (opcional)
              </label>
              <input
                id="hab-hora"
                type="time"
                value={d.hora}
                onChange={(e) => setD({ ...d, hora: e.target.value })}
                className="min-h-11 w-32 rounded-[calc(var(--f-radio)*0.75)] border border-[color:var(--f-borde)] bg-[color:var(--f-fondo-embed)] px-3 text-sm focus:border-[color:var(--f-acento)] focus:outline-none"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-bold uppercase tracking-wide text-[var(--f-tinta2)]">Color</span>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Color del hábito">
                {COLORES_HABITO.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setD({ ...d, color: c })}
                    aria-label={`Color ${c}`}
                    aria-pressed={d.color === c}
                    className="h-11 w-11 rounded-full transition-transform hover:scale-110"
                    style={{ background: c, boxShadow: d.color === c ? `0 0 0 3px var(--f-bg2), 0 0 0 5px ${c}` : undefined }}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="hab-meta" className="text-xs font-bold uppercase tracking-wide text-[var(--f-tinta2)]">
                Meta de ahorro enlazada
              </label>
              <select
                id="hab-meta"
                value={d.metaId}
                onChange={(e) => setD({ ...d, metaId: e.target.value })}
                className="min-h-11 rounded-[calc(var(--f-radio)*0.75)] border border-[color:var(--f-borde)] bg-[color:var(--f-fondo-embed)] px-3 text-sm focus:border-[color:var(--f-acento)] focus:outline-none"
              >
                <option value="">Ninguna</option>
                {metas.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nombre}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="hab-cat" className="text-xs font-bold uppercase tracking-wide text-[var(--f-tinta2)]">
                Categoría de gasto
              </label>
              <select
                id="hab-cat"
                value={d.categoriaGastoId}
                onChange={(e) => setD({ ...d, categoriaGastoId: e.target.value })}
                className="min-h-11 rounded-[calc(var(--f-radio)*0.75)] border border-[color:var(--f-borde)] bg-[color:var(--f-fondo-embed)] px-3 text-sm focus:border-[color:var(--f-acento)] focus:outline-none"
              >
                <option value="">Ninguna</option>
                {categorias
                  .filter((c) => c.tipo === "gasto")
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="hab-mensaje" className="text-xs font-bold uppercase tracking-wide text-[var(--f-tinta2)]">
              Mensaje amistoso
            </label>
            <textarea
              id="hab-mensaje"
              value={d.mensaje}
              onChange={(e) => setD({ ...d, mensaje: e.target.value })}
              rows={2}
              placeholder="Una frase que te anime a cumplirlo"
              className="rounded-[calc(var(--f-radio)*0.75)] border border-[color:var(--f-borde)] bg-[color:var(--f-fondo-embed)] p-3 text-sm focus:border-[color:var(--f-acento)] focus:outline-none"
            />
          </div>

          <BotonAcento type="submit" className="w-full">
            {habito ? "Guardar hábito" : "Crear hábito"}
          </BotonAcento>

          {habito && (
            <div className="border-t border-[color:var(--f-borde)] pt-3">
              {!confirmarArchivo ? (
                <button
                  type="button"
                  onClick={() => setConfirmarArchivo(true)}
                  className="flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-[color:var(--f-borde)] text-sm font-bold text-[var(--f-tinta2)]"
                >
                  <X className="h-4 w-4" aria-hidden /> Archivar hábito
                </button>
              ) : (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      archivarHabito(habito.id, true);
                      toast({ title: "Hábito archivado", description: habito.nombre });
                      onCerrar();
                    }}
                    className="min-h-11 flex-1 rounded-full text-sm font-bold text-[color:var(--f-gasto)]"
                    style={{ background: "color-mix(in srgb, var(--f-gasto) 20%, transparent)" }}
                  >
                    Sí, archivar
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmarArchivo(false)}
                    className="min-h-11 flex-1 rounded-full border border-[color:var(--f-borde)] text-sm font-bold text-[var(--f-tinta2)]"
                  >
                    No, quedarse
                  </button>
                </div>
              )}
            </div>
          )}
        </form>
    </>
  );
}
