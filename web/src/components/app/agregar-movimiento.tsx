// Quick-add: el corazón de la app. Sumar un gasto = 2 toques.
// Sheet lateral (desktop) / inferior (móvil) con parseo inteligente,
// chips rápidos, repetir recientes, editar y borrar.

"use client";

import { useMemo, useRef, useState } from "react";
import { startOfMonth } from "date-fns";
import { ArrowLeftRight, Check, Repeat2, Sparkles, Trash2, TrendingDown, TrendingUp, Wallet } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";
import { useToast } from "@/hooks/use-toast";
import { useApp } from "@/store/app";
import { useUI } from "@/store/ui";
import { parsearMonto, parsearMontoDetalle, limpiarDescripcion } from "@/lib/parseo";
import { detectarCategoria, etiquetaFuente } from "@/lib/categorias";
import { fmtCOP, fmtCOPCompacto, fmtMiles, isoHoy, tiempoRelativo } from "@/lib/formato";
import { categoriasMasUsadas, saldoCuenta } from "@/lib/calculos";
import type { Cuenta, Movimiento, TipoMovimiento } from "@/lib/tipos";
import { cn } from "@/lib/utils";
import { BotonAcento, Chip, IconoCategoria, IconoCuenta } from "./ui-compartido";
import { cuentasElegibles } from "@/lib/prestamos";

const CHIPS_MONTO = [1_000, 5_000, 10_000, 50_000, 100_000];

const TIPOS: Array<{ id: TipoMovimiento; nombre: string; icono: typeof TrendingDown }> = [
  { id: "gasto", nombre: "Gasto", icono: TrendingDown },
  { id: "ingreso", nombre: "Ingreso", icono: TrendingUp },
  { id: "transferencia", nombre: "Transfer.", icono: ArrowLeftRight },
];

/** Lectura de la IA para la frase del usuario (cascada: reglas → IA → manual). */
interface LecturaIA {
  tipo: TipoMovimiento;
  monto: number | null;
  categoriaId?: string | null;
  cuentaId?: string | null;
  destinoId?: string | null;
  descripcion?: string | null;
}

/** Lecturas de IA recordadas por frase: no repetir llamadas al retrodeletrear. */
const cacheIA = new Map<string, LecturaIA>();
function recordarIA(texto: string, lectura: LecturaIA) {
  if (cacheIA.size >= 24) {
    const primera = cacheIA.keys().next().value;
    if (primera) cacheIA.delete(primera);
  }
  cacheIA.set(texto.trim().toLowerCase(), lectura);
}

export function AgregarMovimiento() {
  const esMovil = useIsMobile();
  const { sheetAbierto, cerrarSheet } = useUI();
  return (
    <Sheet open={sheetAbierto} onOpenChange={(abierto) => (abierto ? null : cerrarSheet())}>
      <SheetContent
        side={esMovil ? "bottom" : "right"}
        className="scrollbar-fina flex max-h-[92dvh] flex-col gap-0 overflow-y-auto border-[color:var(--f-borde)] bg-[color:var(--f-bg2)] text-[var(--f-tinta)] sm:max-w-md"
      >
        {/* El contenido se monta cada vez que se abre: estado limpio o modo edición. */}
        {sheetAbierto && <ContenidoForma />}
      </SheetContent>
    </Sheet>
  );
}

function ContenidoForma() {
  const { toast } = useToast();
  const { editarId, cerrarSheet } = useUI();
  const cuentas = useApp((s) => s.cuentas);
  const categorias = useApp((s) => s.categorias);
  const movimientos = useApp((s) => s.movimientos);
  const memoria = useApp((s) => s.memoriaCategorias);
  const agregarMovimiento = useApp((s) => s.agregarMovimiento);
  const actualizarMovimiento = useApp((s) => s.actualizarMovimiento);
  const borrarMovimiento = useApp((s) => s.borrarMovimiento);
  const repetirMovimiento = useApp((s) => s.repetirMovimiento);

  const activas = cuentasElegibles(cuentas);
  const editando = editarId ? movimientos.find((m) => m.id === editarId) : undefined;

  // El sheet monta de cero en cada apertura: aquí nace el estado del formulario.
  const [tipo, setTipo] = useState<TipoMovimiento>(() => editando?.tipo ?? "gasto");
  const [descripcion, setDescripcion] = useState(editando?.descripcion ?? "");
  // null = el usuario no ha escrito monto: se detecta desde la descripción (derivado, sin efecto).
  // Puede contener «k»/«m»/«,» — se parsea en vivo.
  const [montoManual, setMontoManual] = useState<string | null>(
    editando ? fmtMiles(editando.monto) : null
  );
  // true = el usuario tocó el monto detectado para usar la lectura alternativa.
  const [usarAltMonto, setUsarAltMonto] = useState(false);
  const [categoriaId, setCategoriaId] = useState<string | undefined>(editando?.categoriaId);
  const [cuentaId, setCuentaId] = useState(editando?.cuentaId ?? activas[0]?.id ?? "");
  const [destinoId, setDestinoId] = useState(editando?.destinoId ?? activas[1]?.id ?? "");
  const [fecha, setFecha] = useState(editando?.fecha ?? isoHoy());
  const [otraAbierta, setOtraAbierta] = useState(false);
  const [confirmarBorrado, setConfirmarBorrado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [iaLectura, setIaLectura] = useState<LecturaIA | null>(null);
  const [iaCargando, setIaCargando] = useState(false);
  const inputDescRef = useRef<HTMLInputElement>(null);
  const iaTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const iaAbort = useRef<AbortController | null>(null);

  // Parseo inteligente: si el monto no se tocó, se detecta en la descripción.
  const detalleDesc = useMemo(() => parsearMontoDetalle(descripcion), [descripcion]);
  const montoDetectado = useMemo(() => {
    if (montoManual !== null) return null;
    if (!detalleDesc) return null;
    return usarAltMonto ? detalleDesc.alternativo ?? detalleDesc.monto : detalleDesc.monto;
  }, [montoManual, detalleDesc, usarAltMonto]);
  const montoManualNum = useMemo(
    // El campo «Monto» es exacto: lo que escribes es lo que se guarda (sin la lectura «23 = 23 mil»).
    () => (montoManual != null && montoManual !== "" ? Number(montoManual) || null : null),
    [montoManual]
  );
  const montoIA =
    montoManual === null && montoDetectado == null ? (iaLectura?.monto ?? null) : null;
  const montoNum = montoManual != null ? montoManualNum ?? 0 : montoDetectado ?? montoIA ?? 0;
  // El monto detectado en la descripción se limpia al guardar («café 12k» → «café»).
  const montoVenidoDeDesc = montoManual === null && (montoDetectado != null || montoIA != null);

  // Detección de categoría: memoria → historial → palabras clave.
  // Solo sugiere; el chip activo sigue siendo la elección del usuario.
  const deteccion = useMemo(() => {
    if (tipo === "transferencia" || categoriaId) return null;
    return detectarCategoria(descripcion, tipo, categorias, memoria, movimientos);
  }, [tipo, categoriaId, categorias, memoria, movimientos, descripcion]);

  const catsDelTipo = useMemo(
    () => categorias.filter((c) => c.tipo === (tipo === "transferencia" ? "transferencia" : tipo)),
    [categorias, tipo]
  );

  // Categoría por IA: solo si las reglas locales no detectaron nada.
  const categoriaIA = useMemo(() => {
    if (tipo === "transferencia" || categoriaId || deteccion) return undefined;
    const id = iaLectura?.categoriaId;
    return id && catsDelTipo.some((c) => c.id === id) ? id : undefined;
  }, [tipo, categoriaId, deteccion, iaLectura, catsDelTipo]);
  const categoriaFinal = categoriaId ?? deteccion?.categoriaId ?? categoriaIA;
  const categoriaSugerida = deteccion?.categoriaId ?? categoriaIA;
  const masUsadas = useMemo(() => {
    if (tipo !== "gasto" && tipo !== "ingreso") return [];
    const frecuentes = categoriasMasUsadas(movimientos, categorias, 4, 30).filter((c) => c.tipo === tipo);
    return frecuentes.length > 0 ? frecuentes : catsDelTipo.slice(0, 4);
  }, [movimientos, categorias, tipo, catsDelTipo]);

  // Chips de categoría: las de siempre + la sugerida (local o IA) al frente.
  const catsMostradas = useMemo(() => {
    const lista = [...masUsadas];
    if (categoriaSugerida && !lista.some((c) => c.id === categoriaSugerida)) {
      const cat = catsDelTipo.find((c) => c.id === categoriaSugerida);
      if (cat) lista.unshift(cat);
    }
    return lista;
  }, [masUsadas, categoriaSugerida, catsDelTipo]);

  const recientes = useMemo(() => {
    const hoy = isoHoy();
    return [...movimientos]
      .filter((m) => m.fecha <= hoy)
      .sort((a, b) => (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : 0))
      .slice(0, 3);
  }, [movimientos]);

  function cambiarTipo(t: TipoMovimiento) {
    setTipo(t);
    setCategoriaId(undefined);
    setOtraAbierta(false);
    if (t === "transferencia") {
      setCuentaId(activas[0]?.id ?? "");
      setDestinoId(activas[1]?.id ?? "");
    }
  }

  // ── IA de parseo (cascada: reglas locales → IA → manual) ──
  // Se llama solo cuando hace falta y con debounce; si falla, es silenciosa.
  function cambiarDescripcion(v: string) {
    setDescripcion(v);
    setIaLectura(null);
    if (iaTimer.current) clearTimeout(iaTimer.current);
    iaAbort.current?.abort();
    const texto = v.trim();
    if (texto.length < 6) return;
    iaTimer.current = setTimeout(() => void pedirIA(texto), 900);
  }

  async function pedirIA(texto: string) {
    const montoLocal = parsearMontoDetalle(texto)?.monto ?? null;
    const detLocal = detectarCategoria(texto, tipo, categorias, memoria, movimientos);
    const hueleATransferencia = /traspas|transfer|pasar de|mover|giro|envi[ée]|mandar/i.test(texto);
    // Con monto + categoría resueltos por reglas y sin transferencia: no gastar IA.
    if ((montoLocal != null || montoManual !== null) && (detLocal || categoriaId) && !hueleATransferencia) {
      return;
    }
    const enCache = cacheIA.get(texto.trim().toLowerCase());
    if (enCache) {
      setIaLectura(enCache);
      return;
    }
    const ctrl = new AbortController();
    iaAbort.current = ctrl;
    setIaCargando(true);
    const tiempo = setTimeout(() => ctrl.abort(), 10_000);
    try {
      const res = await fetch("/api/interpretar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: ctrl.signal,
        body: JSON.stringify({
          texto,
          cuentas: activas.map((c) => ({ id: c.id, nombre: c.nombre })),
          categorias: categorias.map((c) => ({ id: c.id, nombre: c.nombre, tipo: c.tipo })),
        }),
      });
      const data = (await res.json()) as { ok: boolean; lectura?: LecturaIA };
      if (data.ok && data.lectura) {
        recordarIA(texto, data.lectura);
        setIaLectura(data.lectura);
      }
    } catch {
      /* silencioso: la cascada sigue con las reglas */
    } finally {
      clearTimeout(tiempo);
      setIaCargando(false);
    }
  }

  function guardar() {
    if (montoNum <= 0) {
      setError("Escribe el monto (o ponlo al final de la descripción: «domicilio 23»).");
      return;
    }
    if (!cuentaId || (tipo === "transferencia" && !destinoId)) {
      setError("Elige la cuenta.");
      return;
    }
    if (tipo === "transferencia" && cuentaId === destinoId) {
      setError("Origen y destino no pueden ser la misma cuenta.");
      return;
    }
    const descLimpia =
      montoIA != null && iaLectura?.descripcion
        ? iaLectura.descripcion.trim()
        : montoVenidoDeDesc
          ? limpiarDescripcion(descripcion.trim())
          : descripcion.trim();
    const descFinal =
      descLimpia ||
      (categoriaFinal
        ? (categorias.find((c) => c.id === categoriaFinal)?.nombre ?? "Movimiento")
        : "Movimiento");

    if (editando) {
      actualizarMovimiento(editando.id, {
        fecha,
        monto: montoNum,
        tipo,
        descripcion: descFinal,
        cuentaId,
        destinoId: tipo === "transferencia" ? destinoId : undefined,
        categoriaId: tipo === "transferencia" ? "transferencias" : categoriaFinal,
      });
      toast({ title: "Movimiento actualizado", description: `${descFinal} · ${fmtCOP(montoNum)}` });
    } else {
      agregarMovimiento({
        fecha,
        monto: montoNum,
        tipo,
        descripcion: descFinal,
        cuentaId,
        destinoId: tipo === "transferencia" ? destinoId : undefined,
        categoriaId: tipo === "transferencia" ? "transferencias" : categoriaFinal,
      });
      const s = useApp.getState();
      const mesIni = isoHoy(startOfMonth(new Date()));
      const esGasto = tipo === "gasto";
      const total = s.movimientos
        .filter((m) => (esGasto ? m.tipo === "gasto" : m.tipo === "ingreso") && m.fecha >= mesIni)
        .reduce((a, m) => a + m.monto, 0);
      const etiqueta = tipo === "gasto" ? "Gastos del mes" : tipo === "ingreso" ? "Ingresos del mes" : "Transferencia";
      toast({
        title: `Guardado · ${etiqueta}: ${fmtCOP(total)}`,
        description: `${descFinal} · ${fmtCOP(montoNum)}`,
      });
    }
    cerrarSheet();
  }

  function repetir(m: Movimiento) {
    repetirMovimiento(m.id);
    toast({ title: "Repetido con la fecha de hoy", description: `${m.descripcion} · ${fmtCOP(m.monto)}` });
    cerrarSheet();
  }

  function borrar() {
    if (!editando) return;
    borrarMovimiento(editando.id);
    toast({ title: "Movimiento borrado", description: editando.descripcion });
    cerrarSheet();
  }

  const saldosCuentas = useMemo(() => {
    const mapa = new Map<string, number>();
    for (const c of activas) mapa.set(c.id, saldoCuenta(c, movimientos));
    return mapa;
  }, [activas, movimientos]);

  if (editando?.prestamoId) {
    return (
      <>
        <SheetHeader className="pb-0 text-left">
          <SheetTitle className="fuente-titulo text-lg font-bold">Movimiento de un préstamo</SheetTitle>
          <SheetDescription className="text-xs text-[var(--f-tinta2)]">
            «{editando.descripcion}» se creó desde Préstamos. Para cambiarlo o borrarlo hazlo allí, así las cuentas siguen cuadrando.
          </SheetDescription>
        </SheetHeader>
        <div className="px-4 pt-2 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <BotonAcento type="button" onClick={cerrarSheet} className="w-full text-base">
            Entendido
          </BotonAcento>
        </div>
      </>
    );
  }

  return (
    <>
        <SheetHeader className="pb-0 text-left">
          <SheetTitle className="fuente-titulo text-lg font-bold">
            {editando ? "Editar movimiento" : "Nuevo movimiento"}
          </SheetTitle>
          <SheetDescription className="text-xs text-[var(--f-tinta2)]">
            {editando ? "Cambia lo que necesites y guarda." : "Dos toques y listo: describe, guarda."}
          </SheetDescription>
        </SheetHeader>

        <form
          className="flex flex-col gap-5 px-4 pt-2 pb-[calc(1rem+env(safe-area-inset-bottom))]"
          onSubmit={(e) => {
            e.preventDefault();
            guardar();
          }}
        >
          {/* Tipo */}
          <div role="radiogroup" aria-label="Tipo de movimiento" className="grid grid-cols-3 gap-1 rounded-full p-1" style={{ background: "var(--f-fondo-embed)" }}>
            {TIPOS.map((t) => {
              const activo = tipo === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="radio"
                  aria-checked={activo}
                  onClick={() => cambiarTipo(t.id)}
                  className={cn(
                    "flex min-h-11 items-center justify-center gap-1.5 rounded-full text-sm font-bold transition-all",
                    activo ? "text-[#05141c]" : "text-[var(--f-tinta2)] hover:text-[var(--f-tinta)]"
                  )}
                  style={activo ? { background: "var(--f-acento)" } : undefined}
                >
                  <t.icono className="h-4 w-4" aria-hidden />
                  {t.nombre}
                </button>
              );
            })}
          </div>

          {/* Descripción con parseo */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="desc-mov" className="text-xs font-bold uppercase tracking-wide text-[var(--f-tinta2)]">
              Descripción
            </label>
            <input
              id="desc-mov"
              ref={inputDescRef}
              value={descripcion}
              onChange={(e) => cambiarDescripcion(e.target.value)}
              placeholder={tipo === "gasto" ? "domicilio 23" : tipo === "ingreso" ? "salario 2.850.000" : "traspaso 200k"}
              className="min-h-11 w-full rounded-[calc(var(--f-radio)*0.75)] border border-[color:var(--f-borde)] bg-[color:var(--f-fondo-embed)] px-3.5 text-sm text-[var(--f-tinta)] placeholder:text-[color:var(--f-tinta2)]/60 focus:border-[color:var(--f-acento)] focus:outline-none"
              autoComplete="off"
            />
            {montoDetectado != null && montoManual === null && (
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-[color:var(--f-acento)]" aria-live="polite">
                <span>Monto detectado: {fmtCOP(montoDetectado)}</span>
                {detalleDesc?.alternativo != null && detalleDesc.alternativo !== montoDetectado && (
                  <button
                    type="button"
                    onClick={() => setUsarAltMonto(!usarAltMonto)}
                    className="rounded-full border border-[color:var(--f-acento)]/40 px-2 py-0.5 text-[11px] font-bold text-[color:var(--f-acento)] transition-colors hover:bg-[color:var(--f-acento)]/10"
                    aria-pressed={usarAltMonto}
                  >
                    {usarAltMonto
                      ? `Mejor ${fmtCOP(detalleDesc.monto)} →`
                      : `¿No era ${fmtCOP(detalleDesc.alternativo)}?`}
                  </button>
                )}
              </p>
            )}
            {montoIA != null && montoManual === null && (
              <p className="flex items-center gap-1.5 text-xs font-semibold text-[color:var(--f-acento)]" aria-live="polite">
                <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden />
                IA detectó: {fmtCOP(montoIA)}
              </p>
            )}
            <SugerenciasIA
              iaLectura={iaLectura}
              iaCargando={iaCargando}
              tipo={tipo}
              cuentaId={cuentaId}
              destinoId={destinoId}
              cuentas={activas}
              alAplicarTipo={(t, origen, destino) => {
                cambiarTipo(t);
                if (origen) setCuentaId(origen);
                if (destino) setDestinoId(destino);
              }}
              alAplicarCuenta={setCuentaId}
              alAplicarDestino={setDestinoId}
            />
          </div>

          {/* Monto */}
          <div className="flex flex-col gap-2">
            <label htmlFor="monto-mov" className="text-xs font-bold uppercase tracking-wide text-[var(--f-tinta2)]">
              Monto
            </label>
            <div className="flex items-center gap-2">
              <span className="fuente-titulo text-2xl font-bold text-[color:var(--f-acento)]">$</span>
              <input
                id="monto-mov"
                inputMode="numeric"
                value={montoManual != null && montoManual !== "" ? fmtMiles(montoNum) : ""}
                onChange={(e) => {
                  const digitos = e.target.value.replace(/[^\d]/g, "").slice(0, 12);
                  setMontoManual(digitos);
                }}
                placeholder="0"
                className="cifras fuente-titulo min-h-11 w-full border-b-2 border-[color:var(--f-borde)] bg-transparent px-1 text-3xl font-bold text-[var(--f-tinta)] placeholder:text-[color:var(--f-tinta2)]/40 focus:border-[color:var(--f-acento)] focus:outline-none"
                autoComplete="off"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {CHIPS_MONTO.map((c) => (
                <Chip key={c} onClick={() => setMontoManual(String(montoNum + c))}>
                  +{c >= 1000 ? `${c / 1000}k` : c}
                </Chip>
              ))}
            </div>
          </div>

          {/* Fecha */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="fecha-mov" className="text-xs font-bold uppercase tracking-wide text-[var(--f-tinta2)]">
              Fecha
            </label>
            <input
              id="fecha-mov"
              type="date"
              value={fecha}
              max={isoHoy()}
              onChange={(e) => setFecha(e.target.value)}
              className="min-h-11 w-40 rounded-[calc(var(--f-radio)*0.75)] border border-[color:var(--f-borde)] bg-[color:var(--f-fondo-embed)] px-3 text-sm text-[var(--f-tinta)] focus:border-[color:var(--f-acento)] focus:outline-none"
            />
          </div>

          {/* Categoría */}
          {tipo !== "transferencia" && catsDelTipo.length > 0 && (
            <div className="flex flex-col gap-2">
              <span className="text-xs font-bold uppercase tracking-wide text-[var(--f-tinta2)]">Categoría</span>
              <div className="flex flex-wrap gap-2">
                {catsMostradas.map((c) => (
                  <Chip
                    key={c.id}
                    activo={categoriaId === c.id}
                    color={c.color}
                    onClick={() => setCategoriaId(categoriaId === c.id ? undefined : c.id)}
                    title={categoriaSugerida === c.id && !categoriaId ? "Sugerida" : undefined}
                  >
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: c.color }} aria-hidden />
                    {c.nombre}
                    {categoriaSugerida === c.id && !categoriaId && (
                      <Sparkles className="h-3 w-3 text-[color:var(--f-acento)]" aria-hidden />
                    )}
                  </Chip>
                ))}
                <Chip activo={otraAbierta} onClick={() => setOtraAbierta(!otraAbierta)}>
                  Otra…
                </Chip>
              </div>
              {!categoriaId && (deteccion || categoriaIA) && (
                <p className="flex items-center gap-1.5 text-xs font-semibold text-[color:var(--f-acento)]" aria-live="polite">
                  <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  Sugerida: {catsDelTipo.find((c) => c.id === categoriaSugerida)?.nombre}
                  {deteccion ? ` · ${etiquetaFuente(deteccion.fuente)}` : " · por IA"}
                </p>
              )}
              {otraAbierta && (
                <div className="grid grid-cols-2 gap-2 rounded-[calc(var(--f-radio)*0.75)] p-2" style={{ background: "var(--f-fondo-embed)" }} role="group" aria-label="Todas las categorías">
                  {catsDelTipo.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setCategoriaId(c.id);
                        setOtraAbierta(false);
                      }}
                      aria-pressed={categoriaId === c.id}
                      className={cn(
                        "flex min-h-11 items-center gap-2 rounded-xl px-2.5 text-left text-sm font-semibold",
                        "border border-transparent transition-colors hover:border-[color:var(--f-acento)]/50",
                        categoriaId === c.id && "border-[color:var(--f-acento)]"
                      )}
                    >
                      <IconoCategoria categoria={c} className="h-4 w-4 shrink-0" />
                      <span className="truncate text-[var(--f-tinta)]">{c.nombre}</span>
                      {categoriaId === c.id && <Check className="ml-auto h-4 w-4 text-[color:var(--f-acento)]" aria-hidden />}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Cuentas */}
          <div className="flex flex-col gap-2">
            <span className="text-xs font-bold uppercase tracking-wide text-[var(--f-tinta2)]">
              {tipo === "transferencia" ? "Origen" : "Cuenta"}
            </span>
            <div className="flex flex-wrap gap-2">
              {activas.map((c) => {
                const saldo = saldosCuentas.get(c.id) ?? 0;
                return (
                  <Chip
                    key={c.id}
                    activo={cuentaId === c.id}
                    onClick={() => {
                      setCuentaId(c.id);
                      if (tipo === "transferencia" && destinoId === c.id) setDestinoId(activas.find((x) => x.id !== c.id)?.id ?? "");
                    }}
                    title={`${c.nombre} · saldo ${fmtCOP(saldo)}`}
                  >
                    <IconoCuenta cuenta={c} className="h-3.5 w-3.5" />
                    {c.nombre}
                    <span className="cifras text-[10px] font-normal text-[var(--f-tinta2)]">{fmtCOPCompacto(saldo)}</span>
                  </Chip>
                );
              })}
              {activas.length === 0 && (
                <p className="text-xs text-[var(--f-tinta2)]">Sin cuentas: crea una en Ajustes → Cuentas.</p>
              )}
            </div>
          </div>

          {tipo === "transferencia" && (
            <div className="flex flex-col gap-2">
              <span className="text-xs font-bold uppercase tracking-wide text-[var(--f-tinta2)]">Destino</span>
              <div className="flex flex-wrap gap-2">
                {activas.map((c) => {
                  const saldo = saldosCuentas.get(c.id) ?? 0;
                  return (
                    <Chip
                      key={c.id}
                      activo={destinoId === c.id}
                      onClick={() => setDestinoId(c.id)}
                      title={`${c.nombre} · saldo ${fmtCOP(saldo)}`}
                    >
                      <IconoCuenta cuenta={c} className="h-3.5 w-3.5" />
                      {c.nombre}
                      <span className="cifras text-[10px] font-normal text-[var(--f-tinta2)]">{fmtCOPCompacto(saldo)}</span>
                    </Chip>
                  );
                })}
              </div>
            </div>
          )}

          {/* Repetir recientes */}
          {!editando && recientes.length > 0 && (
            <div className="flex flex-col gap-2">
              <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[var(--f-tinta2)]">
                <Repeat2 className="h-3.5 w-3.5" aria-hidden /> Repetir con un toque
              </span>
              <div className="flex flex-col gap-1.5">
                {recientes.map((m) => {
                  const cat = categorias.find((c) => c.id === m.categoriaId);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => repetir(m)}
                      className="flex min-h-11 items-center gap-3 rounded-[calc(var(--f-radio)*0.75)] px-3 text-left transition-colors hover:bg-[color:var(--f-fondo-embed)]"
                      title={`Repetir ${m.descripcion} (${tiempoRelativo(m.fecha)})`}
                    >
                      <IconoCategoria categoria={cat} className="h-4 w-4 shrink-0" />
                      <span className="min-w-0 flex-1 truncate text-sm font-semibold text-[var(--f-tinta)]">{m.descripcion}</span>
                      <span
                        className={cn(
                          "cifras text-sm font-bold",
                          m.tipo === "gasto" ? "text-[color:var(--f-gasto)]" : m.tipo === "ingreso" ? "text-[color:var(--f-ingreso)]" : "text-[var(--f-tinta2)]"
                        )}
                      >
                        {m.tipo === "gasto" ? "−" : m.tipo === "ingreso" ? "+" : "⇄"}
                        {fmtCOP(m.monto)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {error && (
            <p role="alert" className="rounded-[calc(var(--f-radio)*0.75)] p-3 text-sm font-semibold" style={{ background: "color-mix(in srgb, var(--f-gasto) 14%, transparent)", color: "var(--f-gasto)" }}>
              {error}
            </p>
          )}

          {/* Guardar */}
          <BotonAcento type="submit" className="mt-1 w-full text-base">
            <Wallet className="h-5 w-5" aria-hidden />
            {editando ? "Guardar cambios" : "Guardar"}
          </BotonAcento>
          <p className="-mt-3 text-center text-xs text-[var(--f-tinta2)]">Enter también guarda</p>

          {/* Borrar (edición) */}
          {editando && (
            <div className="mt-2 border-t border-[color:var(--f-borde)] pt-3">
              {!confirmarBorrado ? (
                <button
                  type="button"
                  onClick={() => setConfirmarBorrado(true)}
                  className="flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-[color:var(--f-gasto)]/40 text-sm font-bold text-[color:var(--f-gasto)] transition-colors hover:bg-[color:var(--f-gasto)]/10"
                >
                  <Trash2 className="h-4 w-4" aria-hidden /> Borrar movimiento
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={borrar}
                    className="min-h-11 flex-1 rounded-full text-sm font-bold text-[color:var(--f-gasto)] transition-transform active:scale-95"
                    style={{ background: "color-mix(in srgb, var(--f-gasto) 22%, transparent)" }}
                  >
                    Sí, borrar
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmarBorrado(false)}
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

// Pastillas de la IA: sugerencias que se aplican con UN toque.
// La IA nunca cambia el formulario sola: el usuario decide cuáles tomar.
function SugerenciasIA({
  iaLectura,
  iaCargando,
  tipo,
  cuentaId,
  destinoId,
  cuentas,
  alAplicarTipo,
  alAplicarCuenta,
  alAplicarDestino,
}: {
  iaLectura: LecturaIA | null;
  iaCargando: boolean;
  tipo: TipoMovimiento;
  cuentaId: string;
  destinoId: string;
  cuentas: Cuenta[];
  alAplicarTipo: (t: TipoMovimiento, origen?: string, destino?: string) => void;
  alAplicarCuenta: (id: string) => void;
  alAplicarDestino: (id: string) => void;
}) {
  const nombre = (id?: string | null) => cuentas.find((c) => c.id === id)?.nombre ?? "";

  const pills: Array<{ texto: string; al: () => void }> = [];
  if (iaLectura) {
    if (iaLectura.tipo !== tipo) {
      if (iaLectura.tipo === "transferencia" && iaLectura.cuentaId && iaLectura.destinoId) {
        pills.push({
          texto: `¿Traspaso ${nombre(iaLectura.cuentaId)} → ${nombre(iaLectura.destinoId)}?`,
          al: () => alAplicarTipo("transferencia", iaLectura.cuentaId!, iaLectura.destinoId!),
        });
      } else {
        pills.push({
          texto: `¿${TIPOS.find((t) => t.id === iaLectura.tipo)?.nombre ?? "Otro"}?`,
          al: () => alAplicarTipo(iaLectura.tipo),
        });
      }
    }
    if (tipo === "transferencia") {
      if (iaLectura.destinoId && iaLectura.destinoId !== destinoId) {
        pills.push({
          texto: `Destino: ${nombre(iaLectura.destinoId)}`,
          al: () => alAplicarDestino(iaLectura.destinoId!),
        });
      }
      if (iaLectura.cuentaId && iaLectura.cuentaId !== cuentaId) {
        pills.push({
          texto: `Origen: ${nombre(iaLectura.cuentaId)}`,
          al: () => alAplicarCuenta(iaLectura.cuentaId!),
        });
      }
    } else if (iaLectura.cuentaId && iaLectura.cuentaId !== cuentaId) {
      pills.push({
        texto: `Cuenta: ${nombre(iaLectura.cuentaId)}`,
        al: () => alAplicarCuenta(iaLectura.cuentaId!),
      });
    }
  }

  if (!iaCargando && pills.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-1.5" aria-live="polite">
      {iaCargando && (
        <span className="inline-flex min-h-9 items-center gap-1 rounded-full border border-[color:var(--f-borde)] px-2.5 text-[11px] font-bold text-[var(--f-tinta2)]">
          <Sparkles className="h-3 w-3 animate-pulse" aria-hidden /> IA…
        </span>
      )}
      {pills.map((p) => (
        <button
          key={p.texto}
          type="button"
          onClick={p.al}
          className="inline-flex min-h-9 items-center gap-1 rounded-full border border-[color:var(--f-acento)]/40 px-2.5 text-[11px] font-bold text-[color:var(--f-acento)] transition-colors hover:bg-[color:var(--f-acento)]/10"
        >
          <Sparkles className="h-3 w-3 shrink-0" aria-hidden />
          {p.texto}
        </button>
      ))}
    </div>
  );
}
