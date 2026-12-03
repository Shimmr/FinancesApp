// Sección Ahorro: 3 diseños elegibles (tarjetas · compacta · álbum con
// animación protagonista), abono en 2 toques, selector con previsualización
// en vivo y celebración al completar la meta. Persistido en ajustes.vistaAhorro.

"use client";

import { useMemo, useState } from "react";
import { Check, ChevronDown, GalleryVertical, LayoutGrid, List, PartyPopper, PiggyBank, Plus, Sparkles, Trash2, Undo2, X } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";
import { useToast } from "@/hooks/use-toast";
import { useApp } from "@/store/app";
import { estadoMeta, type EstadoMeta } from "@/lib/calculos";
import { fechaCorta, fmtCOP, fmtCOPCompacto, fmtMiles } from "@/lib/formato";
import { Anillo, BotonAcento, Chip, GlassCard, TituloSeccion, Vacio } from "./ui-compartido";
import { AnimMetaVisual, CelebracionMeta, OPCIONES_ANIM, useSinAnimaciones } from "./animaciones-meta";
import { SelectorEstilo, type OpcionEstilo } from "./graficos";
import { cn } from "@/lib/utils";
import type { AnimMeta, VistaAhorro } from "@/lib/tipos";

const CHIPS_ABONO = [50_000, 100_000, 300_000];

const OPCIONES_VISTA: ReadonlyArray<OpcionEstilo<VistaAhorro>> = [
  { id: "tarjetas", nombre: "Tarjetas", icono: LayoutGrid },
  { id: "compacta", nombre: "Compacta", icono: List },
  { id: "album", nombre: "Álbum", icono: GalleryVertical },
];

const EASE_SUAVE: [number, number, number, number] = [0.22, 1, 0.36, 1];


/** Barra fina que crece al montar y con cada abono. */
function BarraAnimada({ pct, color, sinAnim, className }: { pct: number; color?: string; sinAnim: boolean; className?: string }) {
  const avance = Math.max(0, Math.min(100, pct));
  return (
    <div
      role="progressbar"
      aria-valuenow={Math.round(avance)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn("h-1.5 w-full overflow-hidden rounded-full bg-[color:var(--f-fondo-embed)]", className)}
    >
      <motion.div
        className="h-full rounded-full"
        style={{ background: color ?? "var(--f-acento)" }}
        initial={sinAnim ? false : { width: 0 }}
        animate={{ width: `${avance}%` }}
        transition={sinAnim ? { duration: 0 } : { duration: 0.7, ease: EASE_SUAVE }}
      />
    </div>
  );
}

function MiniStat({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 rounded-[calc(var(--f-radio)*0.6)] px-2.5 py-2" style={{ background: "var(--f-fondo-embed)" }}>
      <span className="text-[10px] font-bold uppercase tracking-wide text-[var(--f-tinta2)]">{etiqueta}</span>
      <span className="cifras truncate text-sm font-bold text-[var(--f-tinta)]">{valor}</span>
    </div>
  );
}

/** Mini-form de abono: se monta fresco al abrirse, Enter guarda y X cierra. */
function FormAbonoRapido({
  metaNombre,
  onGuardar,
  onCerrar,
}: {
  metaNombre: string;
  onGuardar: (monto: number) => void;
  onCerrar: () => void;
}) {
  const [montoTxt, setMontoTxt] = useState("");
  const monto = Number(montoTxt.replace(/[^\d]/g, ""));
  return (
    <form
      aria-label={`Abono rápido a ${metaNombre}`}
      className="flex w-full items-center gap-2"
      onSubmit={(ev) => {
        ev.preventDefault();
        if (monto > 0) onGuardar(monto);
      }}
    >
      <input
        autoFocus
        inputMode="numeric"
        value={montoTxt ? fmtMiles(Number(montoTxt)) : ""}
        onChange={(ev) => setMontoTxt(ev.target.value.replace(/[^\d]/g, ""))}
        placeholder="0"
        aria-label={`Monto a abonar a ${metaNombre}`}
        className="cifras h-11 min-w-0 flex-1 rounded-[calc(var(--f-radio)*0.75)] border border-[color:var(--f-borde)] bg-[var(--f-fondo-embed)] px-3.5 text-sm font-semibold text-[var(--f-tinta)] placeholder:text-[color:var(--f-tinta2)]/60 focus:border-[color:var(--f-acento)] focus:outline-none"
      />
      <button
        type="submit"
        disabled={monto <= 0}
        aria-label={`Guardar abono a ${metaNombre}`}
        className="h-11 shrink-0 rounded-full px-4 text-sm font-bold text-[#05141c] transition-transform duration-150 hover:scale-[1.02] active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--f-acento)] disabled:cursor-not-allowed disabled:opacity-50"
        style={{ background: "var(--f-acento)" }}
      >
        OK
      </button>
      <button
        type="button"
        onClick={onCerrar}
        aria-label="Cancelar abono"
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[color:var(--f-borde)] text-[var(--f-tinta2)] transition-colors hover:text-[var(--f-tinta)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--f-acento)]"
      >
        <X className="h-4 w-4" aria-hidden />
      </button>
    </form>
  );
}

// ── Tarjeta de meta (compacta, horizontal, expandible) ───────────────

function TarjetaMeta({ estado, onRetirar, amplia }: { estado: EstadoMeta; onRetirar: () => void; amplia?: boolean }) {
  const { meta } = estado;
  const agregarAbono = useApp((s) => s.agregarAbono);
  const borrarMeta = useApp((s) => s.borrarMeta);
  const { toast } = useToast();
  const sinAnim = useSinAnimaciones();

  const [expandido, setExpandido] = useState(false);
  const [formAbierto, setFormAbierto] = useState(false);
  const [borrando, setBorrando] = useState(false);
  const [celebrar, setCelebrar] = useState(false);
  const [repeticion, setRepeticion] = useState(0);

  const idPanel = `detalles-meta-${meta.id}`;
  const animOk: Exclude<AnimMeta, 0> | null = meta.anim === 0 ? null : meta.anim;
  const tamVisual = amplia ? 128 : 96;

  const estadisticas = useMemo(() => {
    const positivos = meta.abonos.filter((a) => a.monto > 0).map((a) => a.monto);
    const mayor = positivos.length > 0 ? Math.max(...positivos) : 0;
    const promedio = positivos.length > 0 ? positivos.reduce((a, b) => a + b, 0) / positivos.length : 0;
    return { total: meta.abonos.length, mayor, promedio };
  }, [meta.abonos]);

  const historial = useMemo(
    () => [...meta.abonos].sort((a, b) => (a.fecha < b.fecha ? 1 : -1)).slice(0, 8),
    [meta.abonos]
  );

  function alternarPanel() {
    if (expandido) setBorrando(false);
    setExpandido((e) => !e);
  }

  /** Registra el abono; si completa la meta, suelta la celebración. */
  function guardarAbono(monto: number) {
    const completa = !estado.completada && estado.ahorrado + monto >= meta.objetivo;
    agregarAbono(meta.id, monto);
    toast({
      title: completa ? "¡Meta cumplida!" : "Abono guardado",
      description: completa
        ? `${fmtCOP(monto)} a ${meta.nombre} · objetivo de ${fmtCOP(meta.objetivo)} alcanzado`
        : `${fmtCOP(monto)} a ${meta.nombre}`,
    });
    if (completa && animOk && !sinAnim) {
      setRepeticion((r) => r + 1);
      setCelebrar(true);
    }
    setFormAbierto(false);
  }

  function repetirCelebracion() {
    setRepeticion((r) => r + 1);
    setCelebrar(true);
  }

  function confirmarBorrado() {
    borrarMeta(meta.id);
    toast({ title: "Meta borrada", description: `${meta.nombre} salió de tu lista de metas.` });
  }

  const textoPie = estado.completada
    ? "¡Meta cumplida!"
    : `Faltan ${fmtCOP(estado.falta)}${
        estado.fechaEstimada ? ` · listo cerca del ${fechaCorta(estado.fechaEstimada)}` : ""
      }`;

  return (
    <GlassCard className="relative flex flex-col">
      {/* Celebración al completar: héroe dentro de la tarjeta, una vez */}
      <AnimatePresence>
        {celebrar && animOk && !sinAnim && (
          <motion.div
            key={`celebracion-${repeticion}`}
            role="status"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: EASE_SUAVE }}
            className="overflow-hidden"
          >
            <div
              className="mb-3 flex flex-col items-center gap-1.5 rounded-[calc(var(--f-radio)*0.75)] border px-3 py-4 text-center"
              style={{
                borderColor: "color-mix(in srgb, var(--f-acento) 45%, transparent)",
                background: "var(--f-fondo-embed)",
                boxShadow: "0 0 28px -12px var(--f-acento)",
              }}
            >
              <CelebracionMeta anim={animOk} tamano={150} alTerminar={() => setCelebrar(false)} />
              <p className="fuente-titulo text-lg font-bold text-[var(--f-tinta)]">¡Meta cumplida!</p>
              <p className="cifras text-sm text-[var(--f-tinta2)]">
                {meta.nombre} · objetivo de {fmtCOP(meta.objetivo)} alcanzado
              </p>
              <button
                type="button"
                onClick={() => setCelebrar(false)}
                className="mt-1 min-h-11 rounded-full px-5 text-sm font-bold text-[#05141c] transition-transform duration-150 hover:scale-[1.02] active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--f-acento)]"
                style={{ background: "var(--f-acento)" }}
              >
                Seguir
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Fila principal: tocar expande/contrae los detalles */}
      <button
        type="button"
        onClick={alternarPanel}
        aria-expanded={expandido}
        aria-controls={idPanel}
        className="mb-2.5 flex w-full items-center gap-3 rounded-[calc(var(--f-radio)*0.75)] text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--f-acento)]"
      >
        <AnimMetaVisual anim={meta.anim} pct={estado.pct} tamano={tamVisual} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="flex min-w-0 items-center gap-1.5">
            <span className={cn("fuente-titulo min-w-0 truncate font-bold text-[var(--f-tinta)]", amplia ? "text-xl sm:text-2xl" : "text-base sm:text-lg")}>{meta.nombre}</span>
            <ChevronDown
              className={cn("h-4 w-4 shrink-0 text-[var(--f-tinta2)] transition-transform duration-200", expandido && "rotate-180")}
              aria-hidden
            />
          </span>
          <span className={cn("cifras flex min-w-0 items-baseline font-bold", amplia ? "text-base sm:text-lg" : "text-sm")} style={{ color: "var(--f-ingreso)" }}>
            <span className="min-w-0 truncate">{fmtCOP(estado.ahorrado)}</span>
            <span className="min-w-0 truncate font-normal text-[var(--f-tinta2)]"> de {fmtCOP(meta.objetivo)}</span>
          </span>
        </span>
        <Anillo
          pct={estado.pct}
          size={amplia ? 68 : 56}
          grosor={6}
          color={estado.completada ? "var(--f-ingreso)" : "var(--f-acento)"}
          className="shrink-0"
        >
          {estado.completada ? (
            <Check className="h-4 w-4" style={{ color: "var(--f-ingreso)" }} aria-hidden />
          ) : (
            <span className="cifras text-[11px] font-bold text-[var(--f-tinta)]">{Math.round(estado.pct)}%</span>
          )}
        </Anillo>
      </button>

      {/* Barra fina que crece al montar y con cada abono */}
      <BarraAnimada
        pct={estado.pct}
        color={estado.completada ? "var(--f-ingreso)" : "var(--f-acento)"}
        sinAnim={sinAnim}
        className="mb-2.5"
      />

      {/* Pie: estimación + abono en 2 toques */}
      <div className="flex flex-col gap-2">
        <p
          className={cn("truncate text-xs", estado.completada && "font-bold")}
          style={estado.completada ? { color: "var(--f-ingreso)" } : undefined}
        >
          {textoPie}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {estado.completada ? (
            animOk &&
            !sinAnim && (
              <button
                type="button"
                onClick={repetirCelebracion}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-sm font-bold text-[color:var(--f-acento)] transition-transform duration-150 hover:scale-[1.02] active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--f-acento)]"
                style={{ background: "var(--f-fondo-embed)" }}
              >
                <Sparkles className="h-4 w-4" aria-hidden /> Repetir celebración
              </button>
            )
          ) : formAbierto ? (
            <FormAbonoRapido metaNombre={meta.nombre} onGuardar={guardarAbono} onCerrar={() => setFormAbierto(false)} />
          ) : (
            <button
              type="button"
              onClick={() => setFormAbierto(true)}
              aria-label={`Abonar a ${meta.nombre}`}
              className="inline-flex h-11 items-center gap-1.5 rounded-full border border-[color:var(--f-borde)] px-4 text-sm font-bold text-[color:var(--f-acento)] transition-colors hover:border-[color:var(--f-acento)]/60 hover:bg-[color:var(--f-fondo-embed)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--f-acento)]"
            >
              <Plus className="h-4 w-4" aria-hidden /> Abonar
            </button>
          )}
        </div>
      </div>

      {/* Panel de detalles expandible */}
      <AnimatePresence initial={false}>
        {expandido && (
          <motion.div
            id={idPanel}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: sinAnim ? 0 : 0.28, ease: EASE_SUAVE }}
            className="overflow-hidden"
          >
            <div className="mt-3 flex flex-col gap-3 border-t border-[color:var(--f-borde)] pt-3">
              <div className="grid grid-cols-3 gap-2">
                <MiniStat etiqueta="Abonos" valor={String(estadisticas.total)} />
                <MiniStat etiqueta="Mayor abono" valor={estadisticas.mayor > 0 ? fmtCOPCompacto(estadisticas.mayor) : "—"} />
                <MiniStat etiqueta="Promedio" valor={estadisticas.promedio > 0 ? fmtCOPCompacto(estadisticas.promedio) : "—"} />
              </div>
              <p className="text-xs text-[var(--f-tinta2)]">
                {estado.abonosPorMes > 0
                  ? `Al ritmo actual: unas ${fmtCOP(estado.abonosPorMes)}/mes${
                      estado.fechaEstimada && !estado.completada ? ` · listo cerca del ${fechaCorta(estado.fechaEstimada)}` : ""
                    }`
                  : "Aún sin ritmo: el primer abono pone la estimación en marcha."}
                {meta.fechaLimite ? ` · Límite: ${fechaCorta(meta.fechaLimite)}` : ""}
              </p>
              <div className="flex flex-col gap-1">
                <p className="text-xs font-bold uppercase tracking-wide text-[var(--f-tinta2)]">Historial</p>
                {historial.length === 0 ? (
                  <p className="text-xs text-[var(--f-tinta2)]">Sin abonos todavía: los que hagas quedan aquí.</p>
                ) : (
                  <div className="scrollbar-fina flex max-h-36 flex-col gap-1 overflow-y-auto pr-1">
                    {historial.map((a) => (
                      <div key={a.id} className="flex items-center gap-2 text-sm">
                        <span
                          className={cn(
                            "cifras shrink-0 whitespace-nowrap font-bold",
                            a.monto >= 0 ? "text-[color:var(--f-ingreso)]" : "text-[color:var(--f-gasto)]"
                          )}
                        >
                          {a.monto >= 0 ? "+" : "−"}
                          {fmtCOP(Math.abs(a.monto))}
                        </span>
                        <span className="shrink-0 text-xs text-[var(--f-tinta2)]">{fechaCorta(a.fecha)}</span>
                        {a.nota && <span className="min-w-0 flex-1 truncate text-xs text-[var(--f-tinta2)]">· {a.nota}</span>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {estado.ahorrado > 0 && (
                  <button
                    type="button"
                    onClick={onRetirar}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[color:var(--f-borde)] px-4 text-sm font-bold text-[var(--f-tinta2)] transition-colors hover:border-[color:var(--f-acento)]/60 hover:text-[var(--f-tinta)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--f-acento)]"
                  >
                    <Undo2 className="h-4 w-4" aria-hidden /> Retirar
                  </button>
                )}
                {borrando ? (
                  <>
                    <button
                      type="button"
                      onClick={confirmarBorrado}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--f-gasto)]"
                      style={{
                        borderColor: "var(--f-gasto)",
                        color: "var(--f-gasto)",
                        background: "color-mix(in srgb, var(--f-gasto) 12%, transparent)",
                      }}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden /> Sí, borrar
                    </button>
                    <button
                      type="button"
                      onClick={() => setBorrando(false)}
                      className="inline-flex min-h-11 items-center rounded-full px-3 text-sm font-bold text-[var(--f-tinta2)] transition-colors hover:text-[var(--f-tinta)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--f-acento)]"
                    >
                      Mejor no
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setBorrando(true)}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[color:var(--f-borde)] px-4 text-sm font-bold text-[var(--f-tinta2)] transition-colors hover:border-[color:var(--f-gasto)]/50 hover:text-[color:var(--f-gasto)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--f-acento)]"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden /> Borrar meta
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </GlassCard>
  );
}

// ── Vista «compacta»: filas delgadas, mucha densidad ────────────────

function FilaMetaCompacta({ estado, onRetirar }: { estado: EstadoMeta; onRetirar: () => void }) {
  const { meta } = estado;
  const agregarAbono = useApp((s) => s.agregarAbono);
  const { toast } = useToast();
  const sinAnim = useSinAnimaciones();

  const [expandido, setExpandido] = useState(false);
  const [formAbierto, setFormAbierto] = useState(false);

  function guardarAbono(monto: number) {
    const completa = !estado.completada && estado.ahorrado + monto >= meta.objetivo;
    agregarAbono(meta.id, monto);
    toast({
      title: completa ? "¡Meta cumplida!" : "Abono guardado",
      description: `${fmtCOP(monto)} a ${meta.nombre}`,
    });
    setFormAbierto(false);
  }

  const historial = useMemo(
    () => [...meta.abonos].sort((a, b) => (a.fecha < b.fecha ? 1 : -1)).slice(0, 3),
    [meta.abonos]
  );

  return (
    <div className="flex flex-col gap-1.5 border-b border-[color:var(--f-borde)] pb-2.5 last:border-b-0 last:pb-0">
      <button
        type="button"
        onClick={() => setExpandido((e) => !e)}
        aria-expanded={expandido}
        className="flex w-full items-center gap-3 rounded-[calc(var(--f-radio)*0.75)] text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--f-acento)]"
      >
        <AnimMetaVisual anim={meta.anim} pct={estado.pct} tamano={44} />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="fuente-titulo min-w-0 truncate text-sm font-bold text-[var(--f-tinta)]">{meta.nombre}</span>
          <span className="cifras truncate text-xs text-[var(--f-tinta2)]">
            <span className="font-bold" style={{ color: "var(--f-ingreso)" }}>{fmtCOPCompacto(estado.ahorrado)}</span>
            {" de "}
            {fmtCOPCompacto(meta.objetivo)}
          </span>
        </span>
        <span className="cifras shrink-0 text-sm font-bold" style={{ color: estado.completada ? "var(--f-ingreso)" : "var(--f-tinta)" }}>
          {estado.completada ? <Check className="h-4 w-4" aria-hidden /> : `${Math.round(estado.pct)}%`}
        </span>
        <ChevronDown
          className={cn("h-4 w-4 shrink-0 text-[var(--f-tinta2)] transition-transform duration-200", expandido && "rotate-180")}
          aria-hidden
        />
      </button>
      <BarraAnimada
        pct={estado.pct}
        color={estado.completada ? "var(--f-ingreso)" : "var(--f-acento)"}
        sinAnim={sinAnim}
        className="h-1"
      />
      {formAbierto && (
        <FormAbonoRapido metaNombre={meta.nombre} onGuardar={guardarAbono} onCerrar={() => setFormAbierto(false)} />
      )}
      <AnimatePresence initial={false}>
        {expandido && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.24, ease: EASE_SUAVE }}
            className="overflow-hidden"
          >
            <div className="flex flex-col gap-2 pt-1">
              <p className="text-xs text-[var(--f-tinta2)]">
                {estado.completada ? "¡Meta cumplida!" : `Faltan ${fmtCOP(estado.falta)}`}
                {estado.fechaEstimada && !estado.completada ? ` · listo cerca del ${fechaCorta(estado.fechaEstimada)}` : ""}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {!estado.completada && !formAbierto && (
                  <Chip onClick={() => setFormAbierto(true)}>
                    <Plus className="h-3.5 w-3.5" aria-hidden /> Abonar
                  </Chip>
                )}
                {estado.ahorrado > 0 && <Chip onClick={onRetirar}>Retirar</Chip>}
              </div>
              {historial.length > 0 && (
                <div className="flex flex-col gap-0.5">
                  {historial.map((a) => (
                    <div key={a.id} className="flex items-center gap-2 text-xs">
                      <span className={cn("cifras font-bold", a.monto >= 0 ? "text-[color:var(--f-ingreso)]" : "text-[color:var(--f-gasto)]")}>
                        {a.monto >= 0 ? "+" : "−"}{fmtCOPCompacto(Math.abs(a.monto))}
                      </span>
                      <span className="text-[var(--f-tinta2)]">{fechaCorta(a.fecha)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── Vista «álbum»: la animación es protagonista, tarjeta vertical ────

function TarjetaAlbum({ estado, onRetirar, protagonista }: { estado: EstadoMeta; onRetirar: () => void; protagonista?: boolean }) {
  const { meta } = estado;
  const agregarAbono = useApp((s) => s.agregarAbono);
  const borrarMeta = useApp((s) => s.borrarMeta);
  const { toast } = useToast();
  const sinAnim = useSinAnimaciones();

  const [expandido, setExpandido] = useState(false);
  const [formAbierto, setFormAbierto] = useState(false);
  const [borrando, setBorrando] = useState(false);
  const [celebrar, setCelebrar] = useState(false);
  const [repeticion, setRepeticion] = useState(0);
  const animOk: Exclude<AnimMeta, 0> | null = meta.anim === 0 ? null : meta.anim;

  function guardarAbono(monto: number) {
    const completa = !estado.completada && estado.ahorrado + monto >= meta.objetivo;
    agregarAbono(meta.id, monto);
    toast({
      title: completa ? "¡Meta cumplida!" : "Abono guardado",
      description: completa
        ? `${fmtCOP(monto)} a ${meta.nombre} · objetivo de ${fmtCOP(meta.objetivo)} alcanzado`
        : `${fmtCOP(monto)} a ${meta.nombre}`,
    });
    if (completa && animOk && !sinAnim) {
      setRepeticion((r) => r + 1);
      setCelebrar(true);
    }
    setFormAbierto(false);
  }

  const historial = useMemo(
    () => [...meta.abonos].sort((a, b) => (a.fecha < b.fecha ? 1 : -1)).slice(0, 4),
    [meta.abonos]
  );

  return (
    <GlassCard className={cn("relative flex flex-col items-center gap-3 text-center", protagonista ? "w-full max-w-md self-center p-6" : "p-4")}>
      <AnimatePresence>
        {celebrar && animOk && !sinAnim && (
          <motion.div
            key={`celebracion-${repeticion}`}
            role="status"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: EASE_SUAVE }}
            className="w-full overflow-hidden"
          >
            <div
              className="mb-2 flex flex-col items-center gap-1.5 rounded-[calc(var(--f-radio)*0.75)] border px-3 py-4"
              style={{
                borderColor: "color-mix(in srgb, var(--f-acento) 45%, transparent)",
                background: "var(--f-fondo-embed)",
                boxShadow: "0 0 28px -12px var(--f-acento)",
              }}
            >
              <CelebracionMeta anim={animOk} tamano={140} alTerminar={() => setCelebrar(false)} />
              <p className="fuente-titulo text-lg font-bold text-[var(--f-tinta)]">¡Meta cumplida!</p>
              <button
                type="button"
                onClick={() => setCelebrar(false)}
                className="mt-1 min-h-11 rounded-full px-5 text-sm font-bold text-[#05141c]"
                style={{ background: "var(--f-acento)" }}
              >
                Seguir
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimMetaVisual anim={meta.anim} pct={estado.pct} tamano={protagonista ? 170 : 130} className="mx-auto" />

      <div className="flex w-full flex-col items-center gap-1">
        <p className={cn("fuente-titulo w-full truncate font-bold text-[var(--f-tinta)]", protagonista ? "text-xl" : "text-base")}>{meta.nombre}</p>
        <p className="cifras text-sm text-[var(--f-tinta2)]">
          <span className="font-bold" style={{ color: "var(--f-ingreso)" }}>{fmtCOP(estado.ahorrado)}</span>
          {" de "}
          {fmtCOP(meta.objetivo)}
        </p>
      </div>

      <Anillo pct={estado.pct} size={56} grosor={6} color={estado.completada ? "var(--f-ingreso)" : "var(--f-acento)"}>
        {estado.completada ? (
          <Check className="h-4 w-4" style={{ color: "var(--f-ingreso)" }} aria-hidden />
        ) : (
          <span className="cifras text-[11px] font-bold text-[var(--f-tinta)]">{Math.round(estado.pct)}%</span>
        )}
      </Anillo>

      <BarraAnimada
        pct={estado.pct}
        color={estado.completada ? "var(--f-ingreso)" : "var(--f-acento)"}
        sinAnim={sinAnim}
        className="w-full"
      />

      <p className="text-xs text-[var(--f-tinta2)]">
        {estado.completada
          ? "¡Meta cumplida!"
          : `Faltan ${fmtCOP(estado.falta)}${estado.fechaEstimada ? ` · ${fechaCorta(estado.fechaEstimada)}` : ""}`}
      </p>

      <div className="w-full">
        {estado.completada ? (
          animOk &&
          !sinAnim && (
            <Chip onClick={() => { setRepeticion((r) => r + 1); setCelebrar(true); }}>
              <Sparkles className="h-3.5 w-3.5" aria-hidden /> Repetir celebración
            </Chip>
          )
        ) : formAbierto ? (
          <FormAbonoRapido metaNombre={meta.nombre} onGuardar={guardarAbono} onCerrar={() => setFormAbierto(false)} />
        ) : (
          <button
            type="button"
            onClick={() => setFormAbierto(true)}
            aria-label={`Abonar a ${meta.nombre}`}
            className="inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-full border border-[color:var(--f-borde)] px-4 text-sm font-bold text-[color:var(--f-acento)] transition-colors hover:border-[color:var(--f-acento)]/60 hover:bg-[color:var(--f-fondo-embed)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--f-acento)]"
          >
            <Plus className="h-4 w-4" aria-hidden /> Abonar
          </button>
        )}
      </div>

      {/* Detalles expandibles */}
      <button
        type="button"
        onClick={() => setExpandido((e) => !e)}
        aria-expanded={expandido}
        className="inline-flex min-h-9 items-center gap-1 text-xs font-bold text-[var(--f-tinta2)] transition-colors hover:text-[var(--f-tinta)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--f-acento)]"
      >
        {expandido ? "Ocultar detalles" : "Detalles"}
        <ChevronDown className={cn("h-3.5 w-3.5 transition-transform duration-200", expandido && "rotate-180")} aria-hidden />
      </button>
      <AnimatePresence initial={false}>
        {expandido && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.24, ease: EASE_SUAVE }}
            className="w-full overflow-hidden"
          >
            <div className="flex w-full flex-col gap-2 border-t border-[color:var(--f-borde)] pt-2 text-left">
              {historial.length === 0 ? (
                <p className="text-xs text-[var(--f-tinta2)]">Sin abonos todavía: los que hagas quedan aquí.</p>
              ) : (
                <div className="flex flex-col gap-0.5">
                  {historial.map((a) => (
                    <div key={a.id} className="flex items-center gap-2 text-xs">
                      <span className={cn("cifras shrink-0 font-bold", a.monto >= 0 ? "text-[color:var(--f-ingreso)]" : "text-[color:var(--f-gasto)]")}>
                        {a.monto >= 0 ? "+" : "−"}{fmtCOPCompacto(Math.abs(a.monto))}
                      </span>
                      <span className="shrink-0 text-[var(--f-tinta2)]">{fechaCorta(a.fecha)}</span>
                      {a.nota && <span className="min-w-0 flex-1 truncate text-[var(--f-tinta2)]">· {a.nota}</span>}
                    </div>
                  ))}
                </div>
              )}
              <div className="flex flex-wrap items-center gap-2">
                {estado.ahorrado > 0 && (
                  <Chip onClick={onRetirar}>
                    <Undo2 className="h-3.5 w-3.5" aria-hidden /> Retirar
                  </Chip>
                )}
                {borrando ? (
                  <>
                    <Chip onClick={() => borrarMeta(meta.id)}>Sí, borrar</Chip>
                    <Chip onClick={() => setBorrando(false)}>Mejor no</Chip>
                  </>
                ) : (
                  <Chip onClick={() => setBorrando(true)}>
                    <Trash2 className="h-3.5 w-3.5" aria-hidden /> Borrar
                  </Chip>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </GlassCard>
  );
}

// ── Selector de animación con previsualización en vivo ───────────────

function SelectorAnimacion({ valor, onChange }: { valor: AnimMeta; onChange: (a: AnimMeta) => void }) {
  const sinAnim = useSinAnimaciones();
  const [verCelebracion, setVerCelebracion] = useState(false);
  const animCeleb: Exclude<AnimMeta, 0> | null = valor === 0 ? null : valor;
  const seleccion = OPCIONES_ANIM.find((o) => o.anim === valor) ?? OPCIONES_ANIM[0];

  return (
    <div className="flex flex-col gap-2">
      <div role="radiogroup" aria-label="Animación de la meta" className="grid grid-cols-4 gap-2">
        {OPCIONES_ANIM.map((op) => (
          <button
            key={op.anim}
            type="button"
            role="radio"
            aria-checked={valor === op.anim}
            title={op.nombre}
            onClick={() => {
              onChange(op.anim);
              setVerCelebracion(false);
            }}
            className={cn(
              "relative flex min-h-11 flex-col items-center gap-1.5 rounded-[calc(var(--f-radio)*0.75)] border p-2 pb-2.5 transition-all duration-200",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--f-acento)]",
              valor === op.anim
                ? "border-[color:var(--f-acento)] bg-[color:var(--f-fondo-embed)] ring-2 ring-[color:var(--f-acento)]/50"
                : "border-[color:var(--f-borde)] hover:border-[color:var(--f-acento)]/60 hover:bg-[color:var(--f-fondo-embed)]/50"
            )}
          >
            <AnimMetaVisual anim={op.anim} pct={62} tamano={52} />
            <span className="text-center text-[10px] font-bold leading-tight text-[var(--f-tinta2)]">{op.nombre}</span>
            {valor === op.anim && (
              <span
                aria-hidden
                className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full"
                style={{ background: "var(--f-acento)", color: "#05141c" }}
              >
                <Check className="h-3 w-3" strokeWidth={3} />
              </span>
            )}
          </button>
        ))}
      </div>
      <p className="text-xs text-[var(--f-tinta2)]">
        {animCeleb ? `Al llegar a la meta: celebración con ${seleccion.celebracion}.` : "Al llegar a la meta: aviso sencillo, sin animación."}
      </p>
      {animCeleb && !sinAnim && (
        <div>
          <Chip activo={verCelebracion} aria-pressed={verCelebracion} onClick={() => setVerCelebracion((v) => !v)}>
            <PartyPopper className="h-4 w-4" aria-hidden /> Ver celebración
          </Chip>
        </div>
      )}
      <AnimatePresence initial={false}>
        {verCelebracion && animCeleb && !sinAnim && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: EASE_SUAVE }}
            className="overflow-hidden"
          >
            <div
              className="relative flex flex-col items-center gap-1.5 rounded-[calc(var(--f-radio)*0.75)] border p-3 pt-4"
              style={{
                borderColor: "color-mix(in srgb, var(--f-acento) 45%, transparent)",
                background: "var(--f-fondo-embed)",
              }}
            >
              <CelebracionMeta anim={animCeleb} tamano={128} alTerminar={() => setVerCelebracion(false)} />
              <p className="text-xs text-[var(--f-tinta2)]">Así se verá el día que la cumplas (una sola vez).</p>
              <button
                type="button"
                onClick={() => setVerCelebracion(false)}
                aria-label="Cerrar previsualización de la celebración"
                className="absolute right-1 top-1 flex h-11 w-11 items-center justify-center rounded-full text-[var(--f-tinta2)] transition-colors hover:text-[var(--f-tinta)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--f-acento)]"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── Sección ──────────────────────────────────────────────────────────

export function SeccionAhorro() {
  const metas = useApp((s) => s.metas);
  const agregarAbono = useApp((s) => s.agregarAbono);
  const crearMeta = useApp((s) => s.crearMeta);
  const vista = useApp((s) => s.ajustes.vistaAhorro ?? "tarjetas");
  const fijarVista = useApp((s) => s.fijarVistaAhorro);
  const { toast } = useToast();
  const esMovil = useIsMobile();

  const [metaRetiro, setMetaRetiro] = useState<string | null>(null);
  const [montoTxt, setMontoTxt] = useState("");
  const [nota, setNota] = useState("");
  const [nuevaMetaAbierta, setNuevaMetaAbierta] = useState(false);
  const [nmNombre, setNmNombre] = useState("");
  const [nmValor, setNmValor] = useState("");
  const [nmFecha, setNmFecha] = useState("");
  const [nmAnim, setNmAnim] = useState<AnimMeta>(1);

  const estados = useMemo(() => metas.map((m) => estadoMeta(m)), [metas]);
  const metaRetiroActual = metas.find((m) => m.id === metaRetiro);

  function registrarRetiro() {
    if (!metaRetiro) return;
    const monto = Number(montoTxt.replace(/[^\d]/g, ""));
    if (monto <= 0) return;
    agregarAbono(metaRetiro, -monto, nota.trim() || undefined);
    toast({
      title: "Retiro registrado",
      description: `${metaRetiroActual?.nombre ?? "Meta"} · −${fmtCOP(monto)}`,
    });
    setMetaRetiro(null);
    setMontoTxt("");
    setNota("");
  }

  function guardarMeta() {
    const valor = Number(nmValor.replace(/[^\d]/g, ""));
    if (!nmNombre.trim() || valor <= 0) return;
    crearMeta({ nombre: nmNombre.trim(), objetivo: valor, fechaLimite: nmFecha || undefined, anim: nmAnim });
    toast({ title: "Meta creada", description: `${nmNombre.trim()} · objetivo ${fmtCOP(valor)}` });
    setNuevaMetaAbierta(false);
    setNmNombre("");
    setNmValor("");
    setNmFecha("");
    setNmAnim(1);
  }

  return (
    <div className="flex flex-col gap-4">
      <TituloSeccion
        derecha={
          <div className="flex items-center gap-2">
            <SelectorEstilo opciones={OPCIONES_VISTA} valor={vista} onChange={fijarVista} etiqueta="Diseño de ahorro" />
            <BotonAcento onClick={() => setNuevaMetaAbierta(true)} className="px-4 py-2 text-sm">
              <Plus className="h-4 w-4" aria-hidden /> Nueva meta
            </BotonAcento>
          </div>
        }
      >
        Ahorro
      </TituloSeccion>

      {estados.length === 0 ? (
        <Vacio
          titulo="Aún sin metas"
          texto="¿Un portátil, un viaje, el fondo de emergencias? Crea tu primera meta y mira cómo crece con cada abono."
          icono={<PiggyBank className="h-7 w-7" aria-hidden />}
          accion={
            <button
              type="button"
              onClick={() => setNuevaMetaAbierta(true)}
              className="min-h-11 rounded-full px-5 text-sm font-bold text-[#05141c]"
              style={{ background: "var(--f-acento)" }}
            >
              Crear mi primera meta
            </button>
          }
        />
      ) : vista === "compacta" ? (
        <GlassCard className="flex flex-col">
          {estados.map((e) => (
            <FilaMetaCompacta key={e.meta.id} estado={e} onRetirar={() => setMetaRetiro(e.meta.id)} />
          ))}
        </GlassCard>
      ) : vista === "album" ? (
        <div
          className={cn(
            "grid gap-4",
            estados.length === 1 ? "mx-auto w-full max-w-md" : "sm:grid-cols-2 xl:grid-cols-3"
          )}
        >
          {estados.map((e) => (
            <TarjetaAlbum
              key={e.meta.id}
              estado={e}
              protagonista={estados.length === 1}
              onRetirar={() => setMetaRetiro(e.meta.id)}
            />
          ))}
        </div>
      ) : (
        /* «Tarjetas»: con 1 meta ocupa todo el ancho y la animación crece. */
        <div className={cn("grid gap-4", estados.length === 1 ? "grid-cols-1" : "md:grid-cols-2")}>
          {estados.map((e) => (
            <TarjetaMeta
              key={e.meta.id}
              estado={e}
              amplia={estados.length === 1}
              onRetirar={() => setMetaRetiro(e.meta.id)}
            />
          ))}
        </div>
      )}

      {/* Sheet de retiro (el abono va inline en la tarjeta, en 2 toques) */}
      <Sheet
        open={metaRetiro != null}
        onOpenChange={(abierto) => {
          if (!abierto) setMetaRetiro(null);
        }}
      >
        <SheetContent
          side={esMovil ? "bottom" : "right"}
          className="flex flex-col gap-0 border-[color:var(--f-borde)] bg-[color:var(--f-bg2)] text-[var(--f-tinta)] sm:max-w-sm"
        >
          <SheetHeader className="text-left">
            <SheetTitle className="fuente-titulo text-lg font-bold">Retirar de {metaRetiroActual?.nombre ?? ""}</SheetTitle>
            <SheetDescription className="text-xs text-[var(--f-tinta2)]">
              La plata sale de la meta y vuelve a la cuenta.
            </SheetDescription>
          </SheetHeader>
          <form
            className="flex flex-col gap-4 px-4 pb-[calc(1rem+env(safe-area-inset-bottom))]"
            onSubmit={(ev) => {
              ev.preventDefault();
              registrarRetiro();
            }}
          >
            <div className="flex items-center gap-2 pt-1">
              <span className="fuente-titulo text-2xl font-bold text-[color:var(--f-acento)]">$</span>
              <input
                autoFocus
                inputMode="numeric"
                value={montoTxt ? fmtMiles(Number(montoTxt)) : ""}
                onChange={(ev) => setMontoTxt(ev.target.value.replace(/[^\d]/g, ""))}
                placeholder="0"
                aria-label="Monto a retirar"
                className="cifras fuente-titulo min-h-11 w-full border-b-2 border-[color:var(--f-borde)] bg-transparent px-1 text-3xl font-bold focus:border-[color:var(--f-acento)] focus:outline-none"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {CHIPS_ABONO.map((c) => (
                <Chip key={c} onClick={() => setMontoTxt(String((Number(montoTxt) || 0) + c))}>
                  +{c / 1000}k
                </Chip>
              ))}
            </div>
            <input
              value={nota}
              onChange={(ev) => setNota(ev.target.value)}
              placeholder="Nota (opcional): «toqué el fondo»"
              aria-label="Nota del retiro"
              className="min-h-11 w-full rounded-[calc(var(--f-radio)*0.75)] border border-[color:var(--f-borde)] bg-[var(--f-fondo-embed)] px-3.5 text-sm text-[var(--f-tinta)] placeholder:text-[color:var(--f-tinta2)]/60 focus:border-[color:var(--f-acento)] focus:outline-none"
            />
            <BotonAcento type="submit" className="w-full">
              <Undo2 className="h-5 w-5" aria-hidden /> Registrar retiro
            </BotonAcento>
          </form>
        </SheetContent>
      </Sheet>

      {/* Sheet nueva meta con selector de animación en vivo */}
      <Sheet open={nuevaMetaAbierta} onOpenChange={setNuevaMetaAbierta}>
        <SheetContent
          side={esMovil ? "bottom" : "right"}
          className="scrollbar-fina flex max-h-[92dvh] flex-col gap-0 overflow-y-auto border-[color:var(--f-borde)] bg-[color:var(--f-bg2)] text-[var(--f-tinta)] sm:max-w-sm"
        >
          <SheetHeader className="text-left">
            <SheetTitle className="fuente-titulo text-lg font-bold">Nueva meta de ahorro</SheetTitle>
            <SheetDescription className="text-xs text-[var(--f-tinta2)]">
              Ponle nombre y monto: la barra hace el resto.
            </SheetDescription>
          </SheetHeader>
          <form
            className="flex flex-col gap-4 px-4 pb-[calc(1rem+env(safe-area-inset-bottom))]"
            onSubmit={(ev) => {
              ev.preventDefault();
              guardarMeta();
            }}
          >
            <Campo label="Nombre">
              <input
                autoFocus
                value={nmNombre}
                onChange={(ev) => setNmNombre(ev.target.value)}
                placeholder="Portátil nuevo"
                className="min-h-11 w-full rounded-[calc(var(--f-radio)*0.75)] border border-[color:var(--f-borde)] bg-[var(--f-fondo-embed)] px-3.5 text-sm focus:border-[color:var(--f-acento)] focus:outline-none"
              />
            </Campo>
            <Campo label="Objetivo">
              <div className="flex items-center gap-2">
                <span className="fuente-titulo text-2xl font-bold text-[color:var(--f-acento)]">$</span>
                <input
                  inputMode="numeric"
                  value={nmValor ? fmtMiles(Number(nmValor)) : ""}
                  onChange={(ev) => setNmValor(ev.target.value.replace(/[^\d]/g, ""))}
                  placeholder="1.800.000"
                  aria-label="Objetivo de la meta"
                  className="cifras fuente-titulo min-h-11 w-full border-b-2 border-[color:var(--f-borde)] bg-transparent px-1 text-2xl font-bold focus:border-[color:var(--f-acento)] focus:outline-none"
                />
              </div>
            </Campo>
            <Campo label="Fecha límite (opcional)">
              <input
                type="date"
                value={nmFecha}
                onChange={(ev) => setNmFecha(ev.target.value)}
                className="min-h-11 w-40 rounded-[calc(var(--f-radio)*0.75)] border border-[color:var(--f-borde)] bg-[var(--f-fondo-embed)] px-3 text-sm focus:border-[color:var(--f-acento)] focus:outline-none"
              />
            </Campo>
            <Campo label="Animación de la meta">
              <SelectorAnimacion valor={nmAnim} onChange={setNmAnim} />
            </Campo>
            <BotonAcento type="submit" className="w-full">
              <Sparkles className="h-5 w-5" aria-hidden /> Crear meta
            </BotonAcento>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  );
}

function Campo({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs font-bold uppercase tracking-wide text-[var(--f-tinta2)]">{label}</span>
      {children}
    </div>
  );
}
