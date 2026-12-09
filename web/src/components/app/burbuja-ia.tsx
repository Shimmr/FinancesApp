// Burbuja IA: chat flotante con el ASISTENTE de la app. Visible en todas
// las pestañas. La IA tiene control total sobre TODO: finanzas (registrar,
// editar y borrar movimientos, cuentas, categorías, presupuestos, metas de
// ahorro y abonos) y hábitos (crear/marcar hábitos, rutina completa con
// progresión de flexiones), préstamos y consultas. La IA PROPONE y la app
// ejecuta y COMPRUEBA: bajo cada mensaje se muestra lo que de verdad pasó
// (hecho, fallo o dato consultado), nunca lo que la IA afirma. Si la IA no
// responde, un modo básico local atiende los pedidos más comunes.

"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { eachDayOfInterval, startOfMonth, subDays } from "date-fns";
import { Check, Info, Loader2, RotateCcw, Send, Sparkles, TriangleAlert, X } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { useApp } from "@/store/app";
import { useUI } from "@/store/ui";
import { useToast } from "@/hooks/use-toast";
import {
  estadoMeta,
  gastoPorCategoria,
  patrimonio,
  rachaHabito,
  saldoCuenta,
  totales,
} from "@/lib/calculos";
import { detectarCategoria } from "@/lib/categorias";
import { fmtCOP, isoHoy } from "@/lib/formato";
import { cn } from "@/lib/utils";
import type { BloqueRutina, Categoria, Cuenta, Habito, Meta, Movimiento, TabApp } from "@/lib/tipos";
import { agruparPorPersona, cuentasElegibles } from "@/lib/prestamos";
import { afirmaHaberHecho, asegurarCuenta, ejecutarNueva, type ApiIA, type Resultado } from "@/lib/ia-ejecutar";

type NivelProgresion = 0 | 1 | 2;
type TipoMovimiento = "ingreso" | "gasto" | "transferencia";

interface MensajeChat {
  rol: "usuario" | "ia";
  texto: string;
  /** Etiquetas de acciones que la app ejecutó tras este mensaje. */
  aplicadas?: string[];
  /** Lo que de verdad pasó con cada acción que propuso la IA (la app lo comprueba, la IA no). */
  resultados?: Resultado[];
  /** Si un monto era dudoso: opciones para responder con un toque. */
  aclarar?: Array<{ etiqueta: string; mensaje: string }>;
  /** Datos tal como estaban antes de aplicar las acciones, para poder deshacerlas. */
  foto?: Record<string, unknown>;
}

const CAMPOS_FOTO = [
  "cuentas",
  "categorias",
  "movimientos",
  "presupuestos",
  "metas",
  "memoriaCategorias",
  "habitos",
  "habitosLogs",
  "rutina",
  "rutinaHecha",
  "notasDiarias",
] as const;

function tomarFoto(): Record<string, unknown> {
  const estado = useApp.getState() as unknown as Record<string, unknown>;
  return Object.fromEntries(CAMPOS_FOTO.map((c) => [c, estado[c]]));
}

/** Motivo del último fallo de una acción (aplicarAccion devuelve null y deja aquí el porqué). */
let ultimoFallo = "";
function fallar(motivo: string): null {
  ultimoFallo = motivo;
  return null;
}

const NIVELES = ["Rodillas", "Inclinadas", "Completas"] as const;
const DIAS = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"] as const;

const SALUDO =
  "¡Hola! Soy tu asistente de finanzas y hábitos. Tengo control total: puedo registrar gastos e ingresos, editarlos o borrarlos, crear cuentas, categorías y presupuestos, armar metas de ahorro, cuidar tus hábitos y manejar tu rutina completa. ¿Qué necesitas?";

const INICIO_RAPIDO = [
  "Registra un gasto de 15.000 en mercado",
  "¿Cómo van mis finanzas este mes?",
  "Crea una meta de 500.000",
  "Marca la rutina de hoy",
];

/** Colores/iconos para lo que la IA crea (categorías, hábitos). */
const PALETA = ["#2fa78e", "#d1693f", "#3f9aa8", "#b8618f", "#7a62b3", "#d9a441", "#4aa37c", "#c98a5a"];
const ICONOS_HABITO_IA = ["Footprints", "Brain", "BookOpen", "Droplets", "Sun", "Music", "Languages", "Moon"];

function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

function hashCorto(s: string): number {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function PuntosPensando() {
  return (
    <span className="inline-flex items-center gap-1" aria-label="Pensando">
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="h-1.5 w-1.5 rounded-full bg-[var(--f-acento)]"
          animate={{ opacity: [0.25, 1, 0.25] }}
          transition={{ duration: 1.1, repeat: Infinity, delay: i * 0.18, ease: "easeInOut" }}
        />
      ))}
    </span>
  );
}

export function BurbujaIA() {
  const abierto = useUI((s) => s.burbujaAbierta);
  const setAbierto = useUI.getState().setBurbujaAbierta;
  const preguntaPendiente = useUI((s) => s.preguntaBurbuja);
  const [mensajes, setMensajes] = useState<MensajeChat[]>([{ rol: "ia", texto: SALUDO }]);
  const [entrada, setEntrada] = useState("");
  const [pensando, setPensando] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Estado de finanzas + hábitos.
  const cuentas = useApp((s) => s.cuentas);
  const categorias = useApp((s) => s.categorias);
  const movimientos = useApp((s) => s.movimientos);
  const presupuestos = useApp((s) => s.presupuestos);
  const metas = useApp((s) => s.metas);
  const prestamos = useApp((s) => s.prestamos);
  const abonosPrestamo = useApp((s) => s.abonosPrestamo);
  const memoriaCategorias = useApp((s) => s.memoriaCategorias);
  const rutina = useApp((s) => s.rutina);
  const rutinaHecha = useApp((s) => s.rutinaHecha);
  const habitos = useApp((s) => s.habitos);
  const habitosLogs = useApp((s) => s.habitosLogs);

  // Acciones que la IA puede ejecutar.
  const agregarMovimiento = useApp((s) => s.agregarMovimiento);
  const actualizarMovimiento = useApp((s) => s.actualizarMovimiento);
  const borrarMovimientoStore = useApp((s) => s.borrarMovimiento);
  const agregarCuenta = useApp((s) => s.agregarCuenta);
  const agregarCategoria = useApp((s) => s.agregarCategoria);
  const fijarPresupuesto = useApp((s) => s.fijarPresupuesto);
  const quitarPresupuesto = useApp((s) => s.quitarPresupuesto);
  const agregarAbono = useApp((s) => s.agregarAbono);
  const crearMeta = useApp((s) => s.crearMeta);
  const borrarMetaStore = useApp((s) => s.borrarMeta);
  const agregarHabito = useApp((s) => s.agregarHabito);
  const marcarDiaHabito = useApp((s) => s.marcarDiaHabito);
  const actualizarRutina = useApp((s) => s.actualizarRutina);
  const alternarBloque = useApp((s) => s.alternarBloque);
  const registrarEjecucionIA = useApp((s) => s.registrarEjecucionIA);
  const setTab = useUI((s) => s.setTab);
  const { toast } = useToast();

  // Baja el scroll al último mensaje.
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [mensajes, pensando, abierto]);

  // Pregunta enviada desde otra parte de la app (franja del asesor).
  useEffect(() => {
    if (!abierto || !preguntaPendiente || pensando) return;
    useUI.getState().consumirPreguntaBurbuja();
    void enviar(preguntaPendiente);
  }, [abierto, preguntaPendiente]);

  // ── Resolución de referencias (id o nombre) ───────────────────────
  // OJO: leen de useApp.getState() (estado SIEMPRE fresco) para que varias
  // acciones de una misma respuesta se encadenen bien (p. ej. crear meta y
  // abonarle en el mismo mensaje).

  function buscarCuenta(ref: string): Cuenta | undefined {
    const n = norm(ref);
    if (!n) return undefined;
    const activas = cuentasElegibles(useApp.getState().cuentas);
    return (
      activas.find((c) => c.id === ref || norm(c.nombre) === n) ??
      activas.find((c) => {
        const cn = norm(c.nombre);
        return cn.includes(n) || n.includes(cn);
      })
    );
  }

  function buscarCategoria(ref: string, tipo?: TipoMovimiento): Categoria | undefined {
    const n = norm(ref);
    if (!n) return undefined;
    const categorias = useApp.getState().categorias;
    const base = tipo ? categorias.filter((c) => c.tipo === tipo) : categorias;
    return (
      base.find((c) => c.id === ref || norm(c.nombre) === n) ??
      base.find((c) => {
        const cn = norm(c.nombre);
        return cn.includes(n) || n.includes(cn);
      }) ??
      (tipo ? categorias.find((c) => c.id === ref || norm(c.nombre) === n) : undefined)
    );
  }

  function buscarMeta(ref: string): Meta | undefined {
    const n = norm(ref);
    if (!n) return undefined;
    const metas = useApp.getState().metas;
    return (
      metas.find((m) => m.id === ref || norm(m.nombre) === n) ??
      metas.find((m) => {
        const mn = norm(m.nombre);
        return mn.includes(n) || n.includes(mn);
      })
    );
  }

  function buscarHabito(ref: string): Habito | undefined {
    const n = norm(ref);
    if (!n) return undefined;
    const vivos = useApp.getState().habitos.filter((h) => !h.archivado);
    return (
      vivos.find((h) => h.id === ref || norm(h.nombre) === n) ??
      vivos.find((h) => {
        const hn = norm(h.nombre);
        return hn.includes(n) || n.includes(hn);
      })
    );
  }

  /** «ultimo» → el más reciente; si no, id o descripción que contenga el texto. */
  function buscarMovimiento(ref: string): Movimiento | undefined {
    const n = norm(ref);
    if (!n) return undefined;
    const movimientos = useApp.getState().movimientos;
    const ordenados = [...movimientos].sort((a, b) =>
      a.fecha === b.fecha ? (a.id < b.id ? 1 : -1) : a.fecha < b.fecha ? 1 : -1
    );
    if (n === "ultimo" || n === "el ultimo" || n === "ultimo movimiento") return ordenados[0];
    const porId = movimientos.find((m) => m.id === ref);
    if (porId) return porId;
    const porDescripcion = ordenados.find((m) => norm(m.descripcion).includes(n));
    return porDescripcion ?? undefined;
  }

  // ── Instantánea del estado completo que se le envía a la IA ──────

  const contexto = useMemo(() => {
    const hoy = isoHoy(new Date());
    const dow = (new Date().getDay() + 6) % 7;
    const mesIni = isoHoy(startOfMonth(new Date()));
    const movsMes = movimientos.filter((m) => m.fecha >= mesIni);
    const t = totales(movsMes);
    const gastosCat = [...gastoPorCategoria(movsMes).entries()]
      .map(([id, total]) => ({ cat: categorias.find((c) => c.id === id), total }))
      .filter((g): g is { cat: Categoria; total: number } => !!g.cat)
      .sort((a, b) => b.total - a.total);
    const ultimos = [...movimientos]
      .sort((a, b) => (a.fecha === b.fecha ? (a.id < b.id ? 1 : -1) : a.fecha < b.fecha ? 1 : -1))
      .slice(0, 8);

    const hechosHoy = rutinaHecha[hoy] ?? [];
    const dias30 = eachDayOfInterval({ start: subDays(new Date(), 30), end: new Date() });
    let programados = 0;
    let hechos = 0;
    for (const d of dias30) {
      const iso = isoHoy(d);
      const dow30 = (d.getDay() + 6) % 7;
      if (rutina.dias[dow30] && rutina.bloques.length > 0) {
        programados++;
        if ((rutinaHecha[iso]?.length ?? 0) > 0) hechos++;
      }
    }

    return {
      hoy,
      diaSemana: DIAS[dow],
      moneda: "COP",
      totalesMes: {
        ingresos: t.ingresos,
        gastos: t.gastos,
        balance: t.balance,
        patrimonio: patrimonio(cuentas, movimientos),
      },
      cuentas: cuentasElegibles(cuentas)
        .map((c) => ({ id: c.id, nombre: c.nombre, tipo: c.tipo, saldo: saldoCuenta(c, movimientos) })),
      // Lo que te deben (por persona): para «¿cuánto me debe mi tía?» y para reconocer nombres en los cobros.
      prestamos: agruparPorPersona(prestamos, abonosPrestamo, hoy)
        .filter((p) => p.totalPendiente > 0.005)
        .map((p) => ({ persona: p.nombre, pendiente: p.totalPendiente, vencidos: p.vencidos })),
      categorias: categorias.map((c) => ({ id: c.id, nombre: c.nombre, tipo: c.tipo })),
      presupuestos: presupuestos
        .map((p) => {
          const cat = categorias.find((c) => c.id === p.categoriaId);
          const gastado = gastosCat.find((g) => g.cat.id === p.categoriaId)?.total ?? 0;
          return { categoria: cat?.nombre ?? p.categoriaId, monto: p.monto, gastado };
        })
        .sort((a, b) => b.monto - a.monto),
      topGastosMes: gastosCat.slice(0, 5).map((g) => ({ categoria: g.cat.nombre, monto: g.total })),
      ultimosMovimientos: ultimos.map((m) => ({
        id: m.id,
        fecha: m.fecha,
        tipo: m.tipo,
        descripcion: m.descripcion,
        monto: m.monto,
        cuenta: cuentas.find((c) => c.id === m.cuentaId)?.nombre ?? m.cuentaId,
        categoria: m.categoriaId ? categorias.find((c) => c.id === m.categoriaId)?.nombre ?? null : null,
      })),
      metas: metas.map((m) => {
        const e = estadoMeta(m);
        return {
          id: m.id,
          nombre: m.nombre,
          objetivo: m.objetivo,
          ahorrado: e.ahorrado,
          pct: Math.round(e.pct),
          fechaLimite: m.fechaLimite ?? null,
        };
      }),
      habitos: habitos
        .filter((h) => !h.archivado)
        .map((h) => ({
          id: h.id,
          nombre: h.nombre,
          racha: rachaHabito(h, habitosLogs),
          hechoHoy: habitosLogs.some((l) => l.habitoId === h.id && l.fecha === hoy),
        })),
      rutina: {
        dias: DIAS.filter((_, i) => rutina.dias[i]),
        hora: rutina.hora,
        bloques: rutina.bloques.map((b) => ({
          nombre: b.nombre,
          series: b.series,
          reps: b.reps,
          hechoHoy: hechosHoy.includes(b.id),
        })),
        nota: rutina.nota ?? null,
        progresionFlexiones: NIVELES[rutina.progresionFlexiones ?? 1].toLowerCase(),
        bloquesHechosHoy: `${hechosHoy.length}/${rutina.bloques.length}`,
      },
      completitudRutina30: programados > 0 ? Math.round((hechos / programados) * 100) : null,
    };
  }, [cuentas, categorias, movimientos, presupuestos, metas, prestamos, abonosPrestamo, habitos, habitosLogs, rutina, rutinaHecha]);

  // ── Aplicación de acciones ────────────────────────────────────────

  /** Aplica una acción de la IA y devuelve su etiqueta (o null si no aplica). */
  /** Lo que el ejecutor necesita de la app (siempre lee el estado más reciente). */
  const apiIA = (): ApiIA => {
    const e = () => useApp.getState();
    return {
      estado: () => {
        const st = e();
        return { cuentas: st.cuentas, categorias: st.categorias, movimientos: st.movimientos, prestamos: st.prestamos, abonosPrestamo: st.abonosPrestamo };
      },
      hoy: () => isoHoy(),
      saldoCuenta: (c) => saldoCuenta(c, e().movimientos),
      agregarCuenta: (c) => e().agregarCuenta(c),
      actualizarCuenta: (id, cambios) => e().actualizarCuenta(id, cambios),
      archivarCuenta: (id, archivar) => e().archivarCuenta(id, archivar),
      crearPrestamo: (d) => e().crearPrestamo(d),
      registrarAbonoPrestamo: (id, d) => e().registrarAbonoPrestamo(id, d),
    };
  };

  /** Ejecuta una acción y devuelve lo que realmente pasó (nunca falla en silencio). */
  function ejecutar(acc: Record<string, unknown>): Resultado {
    const nueva = ejecutarNueva(acc, apiIA());
    if (nueva) return nueva;
    ultimoFallo = "";
    const etiqueta = aplicarAccion(acc);
    if (etiqueta) return { ok: true, texto: etiqueta, cambio: true };
    return { ok: false, texto: ultimoFallo || `No pude hacer eso (${String(acc.tipo)}).`, cambio: false };
  }

  function aplicarAccion(acc: Record<string, unknown>): string | null {
    const hoy = isoHoy(new Date());

    // ── Finanzas: movimientos ──
    if (acc.tipo === "movimiento" && acc.movimiento && typeof acc.movimiento === "object") {
      const m = acc.movimiento as {
        tipo?: unknown;
        monto?: unknown;
        descripcion?: unknown;
        cuenta?: unknown;
        categoria?: unknown;
        fecha?: unknown;
        destino?: unknown;
      };
      const tipo = m.tipo as TipoMovimiento;
      if (tipo !== "gasto" && tipo !== "ingreso" && tipo !== "transferencia") return fallar("No pude registrar el movimiento: faltaba algún dato o no encontré lo que mencionas.");
      const monto = Math.round(Number(m.monto));
      if (!Number.isFinite(monto) || monto < 1 || monto > 1_000_000_000) return fallar(`No pude registrar el movimiento: el monto (${String(m.monto)}) no es válido.`);
      const descripcion = String(m.descripcion ?? "").trim().slice(0, 60);
      if (!descripcion) return fallar("No pude registrar el movimiento: faltaba algún dato o no encontré lo que mencionas.");
      const resuelta = asegurarCuenta(String(m.cuenta ?? "") || (cuentasElegibles(useApp.getState().cuentas)[0]?.nombre ?? ""), apiIA());
      if (!resuelta.cuenta) return fallar(`No pude registrar el movimiento: ${resuelta.error ?? "no encontré la cuenta"}.`);
      const cuenta = resuelta.cuenta;
      const avisoCuenta = resuelta.creada ? `Creé la cuenta «${cuenta.nombre}» (no existía). ` : "";

      // Categoría: la que diga la IA (id o nombre) o detección automática.
      const estado = useApp.getState();
      let categoriaId: string | undefined;
      if (typeof m.categoria === "string" && m.categoria.trim()) {
        categoriaId = buscarCategoria(m.categoria, tipo)?.id;
      }
      if (!categoriaId) {
        const deteccion = detectarCategoria(descripcion, tipo, estado.categorias, estado.memoriaCategorias, estado.movimientos);
        categoriaId = deteccion?.categoriaId;
      }

      // Fecha: hoy por defecto; admite «ayer» o ISO.
      let fecha = hoy;
      if (typeof m.fecha === "string") {
        const f = norm(m.fecha);
        if (f === "ayer") fecha = isoHoy(subDays(new Date(), 1));
        else if (/^\d{4}-\d{2}-\d{2}$/.test(m.fecha)) fecha = m.fecha;
      }

      let destinoId: string | undefined;
      let avisoDestino = "";
      if (tipo === "transferencia") {
        const nombreDestino = typeof m.destino === "string" ? m.destino.trim() : "";
        if (!nombreDestino) return fallar("No pude registrar la transferencia: no me dijiste a qué cuenta va.");
        const destino = asegurarCuenta(nombreDestino, apiIA());
        if (!destino.cuenta) return fallar(`No pude registrar la transferencia: ${destino.error ?? "no encontré la cuenta destino"}.`);
        if (destino.cuenta.id === cuenta.id) return fallar("No pude registrar la transferencia: la cuenta de origen y la de destino son la misma.");
        destinoId = destino.cuenta.id;
        if (destino.creada) avisoDestino = `Creé la cuenta «${destino.cuenta.nombre}» (no existía). `;
      }

      agregarMovimiento({
        fecha,
        monto,
        tipo,
        descripcion,
        cuentaId: cuenta.id,
        ...(tipo === "transferencia" && destinoId ? { destinoId } : {}),
        ...(categoriaId ? { categoriaId } : {}),
      });
      const etiqueta =
        tipo === "gasto" ? "Gasto" : tipo === "ingreso" ? "Ingreso" : "Transferencia";
      toast({
        title: `${etiqueta} registrado`,
        description: `${descripcion} · ${fmtCOP(monto)} · ${cuenta.nombre}`,
      });
      const destinoNombre = destinoId ? useApp.getState().cuentas.find((c) => c.id === destinoId)?.nombre : undefined;
      return `${avisoCuenta}${avisoDestino}${etiqueta} de ${fmtCOP(monto)} registrado${destinoNombre ? `: ${cuenta.nombre} → ${destinoNombre}` : ` en ${cuenta.nombre}`}`;
    }

    if (acc.tipo === "editarMovimiento") {
      const mov = buscarMovimiento(String(acc.ref ?? ""));
      if (!mov) return fallar("No pude editar el movimiento: faltaba algún dato o no encontré lo que mencionas.");
      const cambios: { monto?: number; descripcion?: string; categoriaId?: string } = {};
      const monto = Math.round(Number(acc.monto));
      if (Number.isFinite(monto) && monto >= 100) cambios.monto = monto;
      if (typeof acc.descripcion === "string" && acc.descripcion.trim()) cambios.descripcion = acc.descripcion.trim().slice(0, 60);
      if (typeof acc.categoria === "string" && acc.categoria.trim()) {
        const cat = buscarCategoria(acc.categoria, mov.tipo);
        if (cat) cambios.categoriaId = cat.id;
      }
      if (Object.keys(cambios).length === 0) return fallar("No pude editar el movimiento: faltaba algún dato o no encontré lo que mencionas.");
      actualizarMovimiento(mov.id, cambios);
      toast({ title: "Movimiento actualizado", description: mov.descripcion });
      return "Movimiento actualizado";
    }

    if (acc.tipo === "borrarMovimiento") {
      const mov = buscarMovimiento(String(acc.ref ?? ""));
      if (!mov) return fallar("No pude borrar el movimiento: faltaba algún dato o no encontré lo que mencionas.");
      borrarMovimientoStore(mov.id);
      toast({ title: "Movimiento borrado", description: `${mov.descripcion} · ${fmtCOP(mov.monto)}` });
      return "Movimiento borrado";
    }

    // ── Finanzas: estructura ──
    if (acc.tipo === "cuenta" && acc.cuenta && typeof acc.cuenta === "object") {
      const c = acc.cuenta as { nombre?: unknown; tipo?: unknown; saldoInicial?: unknown };
      const nombre = String(c.nombre ?? "").trim().slice(0, 30);
      if (!nombre || useApp.getState().cuentas.some((x) => norm(x.nombre) === norm(nombre))) return fallar("No pude hacer eso: faltaba algún dato o no encontré lo que mencionas.");
      const tipo = c.tipo === "efectivo" || c.tipo === "tarjeta" ? c.tipo : "banco";
      const saldo = Math.max(0, Math.round(Number(c.saldoInicial)) || 0);
      agregarCuenta({ nombre, tipo, saldoInicial: saldo });
      toast({ title: "Cuenta creada", description: `${nombre} · ${fmtCOP(saldo)}` });
      return `Cuenta «${nombre}» creada`;
    }

    if (acc.tipo === "categoria" && acc.categoria && typeof acc.categoria === "object") {
      const c = acc.categoria as { nombre?: unknown; tipo?: unknown };
      const nombre = String(c.nombre ?? "").trim().slice(0, 30);
      if (!nombre) return fallar("No pude crear la categoría: faltaba algún dato o no encontré lo que mencionas.");
      const tipo = c.tipo === "ingreso" || c.tipo === "transferencia" ? c.tipo : "gasto";
      const color = PALETA[hashCorto(nombre) % PALETA.length];
      agregarCategoria({ nombre, tipo, color });
      toast({ title: "Categoría creada", description: `${nombre} · ${tipo}` });
      return `Categoría «${nombre}» creada`;
    }

    // ── Finanzas: presupuestos ──
    if (acc.tipo === "presupuesto") {
      const cat = buscarCategoria(String(acc.categoria ?? ""), "gasto") ?? buscarCategoria(String(acc.categoria ?? ""));
      if (!cat || cat.tipo === "ingreso") return fallar("No pude poner el presupuesto: faltaba algún dato o no encontré lo que mencionas.");
      const monto = Math.round(Number(acc.monto));
      if (!Number.isFinite(monto) || monto < 0) return fallar("No pude poner el presupuesto: faltaba algún dato o no encontré lo que mencionas.");
      if (monto === 0) {
        quitarPresupuesto(cat.id);
        toast({ title: "Presupuesto quitado", description: cat.nombre });
        return `Presupuesto de ${cat.nombre} quitado`;
      }
      fijarPresupuesto(cat.id, monto);
      toast({ title: "Presupuesto listo", description: `${cat.nombre}: ${fmtCOP(monto)}/mes` });
      return `Presupuesto de ${cat.nombre}: ${fmtCOP(monto)}`;
    }

    // ── Finanzas: metas de ahorro ──
    if (acc.tipo === "meta" && acc.meta && typeof acc.meta === "object") {
      const mm = acc.meta as { nombre?: unknown; objetivo?: unknown; fechaLimite?: unknown };
      const nombre = String(mm.nombre ?? "").trim().slice(0, 40);
      const objetivo = Math.round(Number(mm.objetivo));
      if (!nombre || !Number.isFinite(objetivo) || objetivo < 1000) return fallar("No pude crear la meta: faltaba algún dato o no encontré lo que mencionas.");
      const fechaLimite =
        typeof mm.fechaLimite === "string" && /^\d{4}-\d{2}-\d{2}$/.test(mm.fechaLimite) ? mm.fechaLimite : undefined;
      crearMeta({ nombre, objetivo, fechaLimite, anim: 1 });
      toast({ title: "Meta de ahorro creada", description: `${nombre} · objetivo ${fmtCOP(objetivo)}` });
      return `Meta «${nombre}» creada (${fmtCOP(objetivo)})`;
    }

    if (acc.tipo === "abono") {
      const meta = buscarMeta(String(acc.meta ?? ""));
      if (!meta) return fallar("No pude abonar a la meta: faltaba algún dato o no encontré lo que mencionas.");
      const monto = Math.round(Number(acc.monto));
      if (!Number.isFinite(monto) || monto <= 0) return fallar("No pude abonar a la meta: faltaba algún dato o no encontré lo que mencionas.");
      agregarAbono(meta.id, monto);
      const e = estadoMeta(meta);
      toast({
        title: "Abono registrado",
        description: `${fmtCOP(monto)} a «${meta.nombre}» · ${Math.min(100, Math.round(e.pct))}%`,
      });
      return `${fmtCOP(monto)} abonados a «${meta.nombre}»`;
    }

    if (acc.tipo === "borrarMeta") {
      const meta = buscarMeta(String(acc.meta ?? ""));
      if (!meta) return fallar("No pude borrar la meta: faltaba algún dato o no encontré lo que mencionas.");
      borrarMetaStore(meta.id);
      toast({ title: "Meta borrada", description: meta.nombre });
      return `Meta «${meta.nombre}» borrada`;
    }

    // ── Hábitos ──
    if (acc.tipo === "habito" && acc.habito && typeof acc.habito === "object") {
      const h = acc.habito as {
        nombre?: unknown;
        tipo?: unknown;
        objetivo?: unknown;
        unidad?: unknown;
        dias?: unknown;
        hora?: unknown;
      };
      const nombre = String(h.nombre ?? "").trim().slice(0, 40);
      if (!nombre) return fallar("No pude crear el hábito: faltaba algún dato o no encontré lo que mencionas.");
      const tipo = h.tipo === "cantidad" || h.tipo === "veces" ? h.tipo : "siono";
      const dias = Array.isArray(h.dias) && h.dias.length === 7 ? h.dias.map(Boolean) : [true, true, true, true, true, true, true];
      if (!dias.some(Boolean)) return fallar("No pude crear el hábito: faltaba algún dato o no encontré lo que mencionas.");
      const objetivo = Math.round(Number(h.objetivo));
      agregarHabito({
        nombre,
        icono: ICONOS_HABITO_IA[hashCorto(nombre) % ICONOS_HABITO_IA.length],
        tipo,
        ...(tipo === "cantidad" && Number.isFinite(objetivo) && objetivo > 0
          ? { objetivo: Math.min(1440, objetivo), unidad: String(h.unidad ?? "min").slice(0, 12) }
          : {}),
        dias,
        ...(typeof h.hora === "string" && /^\d{2}:\d{2}$/.test(h.hora) ? { hora: h.hora } : {}),
        color: PALETA[hashCorto(nombre) % PALETA.length],
        mensaje: "La constancia hace la magia.",
      });
      toast({ title: "Hábito creado", description: nombre });
      return `Hábito «${nombre}» creado`;
    }

    if (acc.tipo === "marcarHabito") {
      const habito = buscarHabito(String(acc.habito ?? ""));
      if (!habito) return fallar("No pude marcar el hábito: faltaba algún dato o no encontré lo que mencionas.");
      const deseado = typeof acc.hecho === "boolean" ? acc.hecho : true;
      const tieneLog = useApp.getState().habitosLogs.some((l) => l.habitoId === habito.id && l.fecha === hoy);
      if (deseado === tieneLog) {
        // Ya estaba en el estado pedido: lo informamos en vez de callar.
        return `«${habito.nombre}» ya estaba ${deseado ? "marcado" : "desmarcado"}`;
      }
      marcarDiaHabito(habito.id, hoy, deseado ? 1 : 0);
      toast({
        title: deseado ? "Hábito marcado" : "Hábito desmarcado",
        description: habito.nombre,
      });
      return `Hábito «${habito.nombre}» ${deseado ? "marcado" : "desmarcado"}`;
    }

    // ── Rutina ──
    if (acc.tipo === "rutina" && acc.rutina && typeof acc.rutina === "object") {
      const r = acc.rutina as {
        dias?: unknown;
        hora?: unknown;
        bloques?: unknown;
        nota?: unknown;
        progresion?: unknown;
      };
      if (Array.isArray(r.dias) && r.dias.length === 7 && Array.isArray(r.bloques) && r.bloques.length > 0) {
        const base = Date.now().toString(36);
        const bloques: BloqueRutina[] = (r.bloques as Array<Record<string, unknown>>).map((b, i) => ({
          id: `ia-${base}-${i}`,
          nombre: String(b.nombre ?? "").slice(0, 60),
          series: Math.max(1, Math.min(6, Math.round(Number(b.series)) || 3)),
          reps: String(b.reps ?? "").slice(0, 16),
        }));
        const dias = r.dias.map(Boolean);
        if (!dias.some(Boolean)) return fallar("No pude cambiar la rutina: faltaba algún dato o no encontré lo que mencionas.");
        const hora = typeof r.hora === "string" && /^\d{2}:\d{2}$/.test(r.hora) ? r.hora : useApp.getState().rutina.hora;
        actualizarRutina({
          dias,
          hora,
          bloques,
          ...(typeof r.nota === "string" && r.nota.trim() ? { nota: r.nota.trim().slice(0, 140) } : {}),
          ...(r.progresion === 0 || r.progresion === 1 || r.progresion === 2
            ? { progresionFlexiones: r.progresion as NivelProgresion }
            : {}),
        });
        toast({
          title: "Rutina actualizada",
          description: `${bloques.length} bloques · ${hora} · ${dias.filter(Boolean).length} días/semana`,
        });
        return `Rutina actualizada (${bloques.length} bloques)`;
      }
      return fallar("No pude cambiar la rutina: faltaba algún dato o no encontré lo que mencionas.");
    }
    if (acc.tipo === "progresion" && (acc.nivel === 0 || acc.nivel === 1 || acc.nivel === 2)) {
      actualizarRutina({ progresionFlexiones: acc.nivel });
      toast({ title: "Progresión de flexiones", description: `Ahora: ${NIVELES[acc.nivel]}` });
      return `Progresión: ${NIVELES[acc.nivel]}`;
    }
    if (acc.tipo === "marcarHoy") {
      const { rutina, rutinaHecha } = useApp.getState();
      if (rutina.bloques.length === 0) return fallar("No pude marcar la rutina de hoy: faltaba algún dato o no encontré lo que mencionas.");
      const pendientes = rutina.bloques.filter((b) => !(rutinaHecha[hoy] ?? []).includes(b.id));
      pendientes.forEach((b) => alternarBloque(hoy, b.id));
      toast({ title: "Rutina de hoy marcada", description: `${rutina.bloques.length} bloques` });
      return "Rutina de hoy marcada";
    }
    if (acc.tipo === "borrarHoy") {
      const { rutina, rutinaHecha } = useApp.getState();
      const hechos = rutina.bloques.filter((b) => (rutinaHecha[hoy] ?? []).includes(b.id));
      if (hechos.length === 0) return fallar("No pude desmarcar la rutina de hoy: faltaba algún dato o no encontré lo que mencionas.");
      hechos.forEach((b) => alternarBloque(hoy, b.id));
      toast({ title: "Rutina de hoy desmarcada" });
      return "Rutina de hoy desmarcada";
    }

    // ── Navegación ──
    if (acc.tipo === "tab" && typeof acc.tab === "string") {
      setTab(acc.tab as TabApp);
      return "Te llevé a la sección";
    }
    return fallar("No pude cambiar de pestaña: faltaba algún dato o no encontré lo que mencionas.");
  }

  /** Modo básico local: atiende pedidos comunes sin IA. */
  function fallbackLocal(texto: string): MensajeChat {
    const t = norm(texto);
    const hoy = isoHoy(new Date());
    const { rutina, rutinaHecha } = useApp.getState();
    // Solo si habla de flexiones (si no, «completa el pago» cambiaría la progresión).
    const hablaDeFlexiones = /flexion|push.?up/.test(t);
    const nivel: NivelProgresion | null = !hablaDeFlexiones
      ? null
      : /completa/.test(t)
        ? 2
        : /inclinada/.test(t)
          ? 1
          : /rodilla/.test(t)
            ? 0
            : null;
    if (nivel != null) {
      actualizarRutina({ progresionFlexiones: nivel });
      toast({ title: "Progresión de flexiones", description: `Ahora: ${NIVELES[nivel]}` });
      return {
        rol: "ia",
        texto: `Sin conexión con la IA, lo hice yo: tu progresión de flexiones ahora es ${NIVELES[nivel].toLowerCase()}.`,
        aplicadas: [`Progresión: ${NIVELES[nivel]}`],
      };
    }
    // Solo si lo pide de forma explícita («marca mi rutina», «terminé el entreno»): antes bastaba con decir «hice».
    const pideMarcarRutina =
      /\b(marca\w*|termin\w*|complet\w*|hice)\b.{0,25}\b(rutina|entreno|entrenamiento)\b/.test(t) ||
      /\b(rutina|entreno|entrenamiento)\b.{0,25}\b(hecha|hecho|lista|terminada|completada)\b/.test(t);
    if (pideMarcarRutina && rutina.bloques.length > 0) {
      rutina.bloques
        .filter((b) => !(rutinaHecha[hoy] ?? []).includes(b.id))
        .forEach((b) => alternarBloque(hoy, b.id));
      toast({ title: "Rutina de hoy marcada", description: `${rutina.bloques.length} bloques` });
      return {
        rol: "ia",
        texto: "La IA no respondió, pero marqué tu rutina de hoy como hecha. ¡Bien!",
        aplicadas: ["Rutina de hoy marcada"],
      };
    }
    return {
      rol: "ia",
      texto:
        "No me pude conectar con la IA (modo básico activo). Mientras vuelve puedo marcar tu rutina o cambiar tu progresión de flexiones; lo demás (movimientos, presupuestos, metas) necesita la IA. Intenta de nuevo en un momento.",
    };
  }

  async function enviar(texto: string) {
    const t = texto.trim();
    if (!t || pensando) return;
    setEntrada("");
    const historial: MensajeChat[] = [...mensajes, { rol: "usuario", texto: t }];
    setMensajes(historial);
    setPensando(true);
    try {
      const res = await fetch("/api/burbuja", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mensajes: historial.map((m) => ({ rol: m.rol, texto: m.texto })),
          contexto,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        texto?: string;
        acciones?: Array<Record<string, unknown>>;
        aclarar?: Array<{ etiqueta: string; mensaje: string }>;
      };
      if (json.ok && typeof json.texto === "string" && json.texto.trim()) {
        registrarEjecucionIA();
        const acciones = json.acciones ?? [];
        const foto = tomarFoto();
        const resultados = acciones.map((a) => (a && typeof a === "object" ? ejecutar(a) : ({ ok: false, texto: "Una de las acciones venía mal formada.", cambio: false } as Resultado)));
        const fallidas = resultados.filter((r) => !r.ok).length;
        const huboCambio = resultados.some((r) => r.cambio);
        let texto = json.texto.trim();
        // La IA no puede dar por hecho lo que la app no hizo: si hubo fallos o no hubo acciones, el texto se corrige.
        if (acciones.length > 0 && fallidas === acciones.length) texto = "No pude hacerlo.";
        else if (fallidas > 0) texto = "Una parte salió y otra no:";
        else if (acciones.length === 0 && !json.aclarar && afirmaHaberHecho(texto)) {
          resultados.push({ ok: false, texto: "No cambié nada en tus datos: esta respuesta no trajo ninguna acción. Pídemelo de nuevo con un poco más de detalle.", cambio: false });
        }
        setMensajes((m) => [
          ...m,
          { rol: "ia", texto, resultados, aclarar: json.aclarar, foto: huboCambio ? foto : undefined },
        ]);
      } else {
        throw new Error("sin IA");
      }
    } catch {
      setMensajes((m) => [...m, fallbackLocal(t)]);
    } finally {
      setPensando(false);
    }
  }

  function responderAclaracion(indice: number, mensaje: string) {
    setMensajes((ms) => ms.map((x, i) => (i === indice ? { ...x, aclarar: undefined } : x)));
    void enviar(mensaje);
  }

  function deshacer(indice: number) {
    const foto = mensajes[indice]?.foto;
    if (!foto) return;
    useApp.setState(foto);
    setMensajes((ms) => ms.map((x, i) => (i === indice ? { ...x, foto: undefined, aplicadas: ["Cambios deshechos"] } : x)));
    toast({ title: "Cambios deshechos", description: "Todo quedó como estaba antes de la respuesta del asistente." });
  }

  function reiniciarCharla() {
    setMensajes([{ rol: "ia", texto: SALUDO }]);
    setEntrada("");
    setPensando(false);
  }

  const mostrarInicioRapido = mensajes.length === 1 && !pensando;

  return (
    <>
      {/* Burbuja flotante (encima del FAB +) */}
      <motion.button
        type="button"
        onClick={() => setAbierto(!abierto)}
        aria-label={abierto ? "Cerrar chat del asistente IA" : "Abrir chat del asistente IA"}
        aria-expanded={abierto}
        whileHover={{ scale: 1.06 }}
        whileTap={{ scale: 0.94 }}
        className={cn(
          "fixed right-5 z-50 flex h-12 w-12 items-center justify-center rounded-full border",
          "bottom-[calc(10rem+env(safe-area-inset-bottom))] md:right-8 md:bottom-[4.5rem]",
          "transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--f-acento)]"
        )}
        style={{
          background: "var(--f-superficie)",
          borderColor: "var(--f-acento)",
          color: "var(--f-acento)",
          boxShadow: "0 10px 32px -10px var(--f-acento)",
        }}
      >
        {abierto ? <X className="h-5 w-5" aria-hidden /> : <Sparkles className="h-5 w-5" aria-hidden />}
        {!abierto && (
          <motion.span
            aria-hidden
            className="absolute inset-0 rounded-full border"
            style={{ borderColor: "var(--f-acento)" }}
            animate={{ opacity: [0.6, 0, 0.6], scale: [1, 1.35, 1] }}
            transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
          />
        )}
      </motion.button>

      {/* Panel de chat */}
      <AnimatePresence>
        {abierto && (
          <motion.div
            role="dialog"
            aria-label="Chat con el asistente IA"
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.96 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            style={{ transformOrigin: "bottom right" }}
            className={cn(
              "fixed right-3 z-50 flex flex-col overflow-hidden rounded-[calc(var(--f-radio)*1.2)] border",
              "bottom-[calc(13.5rem+env(safe-area-inset-bottom))] md:right-8 md:bottom-[8rem]",
              "w-[min(24rem,calc(100vw-1.5rem))] max-h-[min(26rem,calc(100dvh-15rem))]"
            )}
          >
            {/* Cabecera */}
            <div
              className="flex items-center gap-2 border-b px-3 py-2.5"
              style={{ background: "var(--f-superficie)", borderColor: "var(--f-borde)" }}
            >
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
                style={{ background: "var(--f-fondo-embed)", color: "var(--f-acento)" }}
              >
                <Sparkles className="h-4 w-4" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="fuente-titulo truncate text-sm font-bold text-[var(--f-tinta)]">Asistente IA</p>
                <p className="truncate text-[11px] text-[var(--f-tinta2)]">Finanzas + hábitos · control total</p>
              </div>
              <button
                type="button"
                onClick={reiniciarCharla}
                aria-label="Nueva charla"
                title="Nueva charla"
                className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--f-tinta2)] transition-colors hover:bg-[color:var(--f-fondo-embed)] hover:text-[var(--f-tinta)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--f-acento)]"
              >
                <RotateCcw className="h-4 w-4" aria-hidden />
              </button>
              <button
                type="button"
                onClick={() => setAbierto(false)}
                aria-label="Cerrar chat"
                title="Cerrar"
                className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--f-tinta2)] transition-colors hover:bg-[color:var(--f-fondo-embed)] hover:text-[var(--f-tinta)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--f-acento)]"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>

            {/* Mensajes */}
            <div
              ref={scrollRef}
              role="log"
              aria-live="polite"
              aria-label="Mensajes del chat"
              className="scrollbar-fina flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto px-3 py-3"
              style={{ background: "var(--f-bg)" }}
            >
              {mensajes.map((m, i) => (
                <div key={i} className={cn("flex flex-col gap-1", m.rol === "usuario" ? "items-end" : "items-start")}>
                  <div
                    className={cn(
                      "max-w-[85%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed",
                      m.rol === "usuario" ? "rounded-br-md" : "rounded-bl-md"
                    )}
                    style={
                      m.rol === "usuario"
                        ? { background: "var(--f-acento)", color: "#06131a" }
                        : { background: "var(--f-superficie)", color: "var(--f-tinta)", border: "1px solid var(--f-borde)" }
                    }
                  >
                    {m.texto}
                  </div>
                  {m.resultados && m.resultados.length > 0 && (
                    <ul className="flex max-w-[88%] flex-col gap-1" aria-label="Lo que pasó">
                      {m.resultados.map((r, k) => (
                        <li
                          key={k}
                          className="flex items-start gap-1.5 rounded-xl px-2.5 py-1.5 text-[12px] leading-snug"
                          style={{
                            background: "var(--f-fondo-embed)",
                            color: r.ok ? (r.cambio ? "var(--f-ingreso)" : "var(--f-tinta)") : "var(--f-gasto)",
                          }}
                        >
                          {r.ok ? (
                            r.cambio ? <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={3} aria-hidden /> : <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                          ) : (
                            <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                          )}
                          <span>{r.texto}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {m.aplicadas && m.aplicadas.length > 0 && (
                    <div className="flex max-w-[85%] flex-wrap gap-1">
                      {m.aplicadas.map((e) => (
                        <span
                          key={e}
                          className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold"
                          style={{ background: "var(--f-fondo-embed)", color: "var(--f-ingreso)" }}
                        >
                          <Check className="h-3 w-3" strokeWidth={3} aria-hidden />
                          {e}
                        </span>
                      ))}
                    </div>
                  )}
                  {m.aclarar && m.aclarar.length > 0 && i === mensajes.length - 1 && (
                    <div className="flex max-w-[88%] flex-wrap gap-1.5">
                      {m.aclarar.map((o) => (
                        <button
                          key={o.etiqueta}
                          type="button"
                          onClick={() => responderAclaracion(i, o.mensaje)}
                          className="min-h-9 rounded-full px-3 text-xs font-bold text-[#06131a]"
                          style={{ background: "var(--f-acento)" }}
                        >
                          {o.etiqueta}
                        </button>
                      ))}
                    </div>
                  )}
                  {m.foto && i === mensajes.length - 1 && (
                    <button
                      type="button"
                      onClick={() => deshacer(i)}
                      className="inline-flex min-h-8 items-center rounded-full border border-[color:var(--f-borde)] px-2.5 text-[11px] font-bold text-[var(--f-tinta2)] hover:text-[var(--f-tinta)]"
                    >
                      Deshacer
                    </button>
                  )}
                </div>
              ))}
              {pensando && (
                <div className="flex items-center gap-2 px-1">
                  <span
                    className="rounded-2xl rounded-bl-md px-3 py-2"
                    style={{ background: "var(--f-superficie)", border: "1px solid var(--f-borde)" }}
                  >
                    <PuntosPensando />
                  </span>
                </div>
              )}
            </div>

            {/* Inicio rápido */}
            {mostrarInicioRapido && (
              <div
                className="scrollbar-fina flex gap-1.5 overflow-x-auto px-3 pb-2"
                style={{ background: "var(--f-bg)" }}
              >
                {INICIO_RAPIDO.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => enviar(s)}
                    className="shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors"
                    style={{ borderColor: "var(--f-borde)", color: "var(--f-tinta2)", background: "var(--f-superficie)" }}
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}

            {/* Entrada */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void enviar(entrada);
              }}
              className="flex items-center gap-2 border-t p-2.5"
              style={{ background: "var(--f-superficie)", borderColor: "var(--f-borde)" }}
            >
              <label htmlFor="burbuja-entrada" className="sr-only">
                Mensaje para el asistente IA
              </label>
              <input
                id="burbuja-entrada"
                value={entrada}
                onChange={(e) => setEntrada(e.target.value)}
                placeholder="Pídele algo a tu asistente…"
                autoComplete="off"
                maxLength={600}
                disabled={pensando}
                className="min-h-11 min-w-0 flex-1 rounded-full border px-4 py-2 text-sm outline-none placeholder:text-[var(--f-tinta-suave)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[color:var(--f-acento)] disabled:opacity-60"
                style={{ background: "var(--f-bg)", borderColor: "var(--f-borde)", color: "var(--f-tinta)" }}
              />
              <button
                type="submit"
                disabled={pensando || !entrada.trim()}
                aria-label="Enviar mensaje"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-transform duration-150 hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--f-acento)] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:scale-100"
                style={{ background: "var(--f-acento)", color: "#06131a" }}
              >
                {pensando ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Send className="h-4 w-4" aria-hidden />}
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
