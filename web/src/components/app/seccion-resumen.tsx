// Sección Resumen: saludo, lapsos, 4 tarjetas, mini-presupuestos,
// calor de gastos, día de la semana, metas de ahorro, patrimonio y recientes.

"use client";

import { useMemo, useState } from "react";
import { subDays } from "date-fns";
import {
  ArrowDownRight,
  ArrowUpRight,
  Check,
  ChevronRight,
  Coins,
  PiggyBank,
  Plus,
  Sparkles,
  TrendingUp,
  X,
} from "lucide-react";
import { useApp } from "@/store/app";
import { useUI } from "@/store/ui";
import { useToast } from "@/hooks/use-toast";
import {
  calorGastos,
  estadoMeta,
  estadoPresupuestos,
  gastoDiaSemana,
  inicioLapso,
  movsDesde,
  patrimonio,
  patrimonioEnElTiempo,
  saldoCuenta,
  totales,
} from "@/lib/calculos";
import { LAPSOS, GRAFICAS_DEFECTO, type TabApp, type TipoCuenta } from "@/lib/tipos";
import { fmtCOP, fmtCOPCompacto, fmtMiles, fechaLarga, isoHoy, saludo, tiempoRelativo } from "@/lib/formato";
import { Barra, ChipLapso, CirculoIconoCategoria, GlassCard, IconoCuenta, TituloSeccion, Anillo, claseMonto } from "./ui-compartido";
import { CalorGastos, GraficaCalorSemanas, GraficaDiaSemana, GraficaSerie, OPCIONES_CALOR, OPCIONES_DIA, OPCIONES_PRESU_MINI, OPCIONES_SERIE, SelectorEstilo } from "./graficos";
import { AsesorIA } from "./asesor-ia";
import { useLapsoUI } from "./lapso-ui";
import { cn } from "@/lib/utils";

const ETIQUETA_TIPO_CUENTA: Record<TipoCuenta, string> = {
  efectivo: "Efectivo",
  banco: "Banco",
  tarjeta: "Tarjeta",
  prestamos: "Lo que te deben",
};

export function SeccionResumen({ onIrA }: { onIrA: (t: TabApp) => void }) {
  const cuentas = useApp((s) => s.cuentas);
  const movimientos = useApp((s) => s.movimientos);
  const categorias = useApp((s) => s.categorias);
  const presupuestos = useApp((s) => s.presupuestos);
  const metas = useApp((s) => s.metas);
  const ajustes = useApp((s) => s.ajustes);
  const graficas = { ...GRAFICAS_DEFECTO, ...ajustes.graficas };
  const fijarEstiloGrafica = useApp((s) => s.fijarEstiloGrafica);
  const descartarBienvenida = useApp((s) => s.descartarBienvenida);
  const abrirEdicion = useUI((s) => s.abrirEdicion);
  const verCuenta = useUI((s) => s.verCuenta);
  const setTab = useUI((s) => s.setTab);

  const lapsoEstado = useLapsoUI();
  const lap = lapsoEstado.lapso;

  const datos = useMemo(() => {
    const desdeISO = isoHoy(inicioLapso(lap));
    const hoyISO = isoHoy(new Date());
    const enRango = movsDesde(movimientos, desdeISO);
    const t = totales(enRango);
    const pat = patrimonio(cuentas, movimientos);
    const calor = calorGastos(movimientos, 12);
    const diaSem = gastoDiaSemana(enRango);
    const desdeChart =
      lap === "hoy" ? subDays(new Date(), 30) : subDays(inicioLapso(lap), 2);
    const serie = patrimonioEnElTiempo(cuentas, movimientos, desdeChart, 70);
    const presu = estadoPresupuestos(categorias, presupuestos, movimientos);
    const recientes = [...movimientos]
      .filter((m) => m.fecha <= hoyISO)
      .sort((a, b) => (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : 0))
      .slice(0, 5);
    return { t, pat, calor, diaSem, serie, presu, recientes, enRango };
  }, [cuentas, movimientos, categorias, presupuestos, lap]);

  const saldosPorCuenta = useMemo(
    () => cuentas.filter((c) => !c.archivada).map((c) => ({ c, saldo: saldoCuenta(c, movimientos) })),
    [cuentas, movimientos]
  );

  // Ahorro: total de todas las metas + las 2 con mayor progreso (sin
  // completar primero) para el abono rápido de la regla de oro.
  const datosMetas = useMemo(() => {
    const estados = metas.map((m) => estadoMeta(m));
    const ahorrado = estados.reduce((a, e) => a + e.ahorrado, 0);
    const objetivo = estados.reduce((a, e) => a + e.meta.objetivo, 0);
    const pct = objetivo > 0 ? Math.min(100, (ahorrado / objetivo) * 100) : 0;
    const top = [...estados]
      .sort((a, b) => (a.completada !== b.completada ? (a.completada ? 1 : -1) : b.pct - a.pct))
      .slice(0, 2);
    return { estados, ahorrado, objetivo, pct, top };
  }, [metas]);

  const nombreLapso = LAPSOS.find((l) => l.id === lap)?.largo ?? "";

  return (
    <div className="flex flex-col gap-6">
      {/* Saludo + fecha */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="fuente-titulo text-2xl font-bold text-[var(--f-tinta)] sm:text-3xl">
            {saludo(new Date())}
          </h1>
          <p className="text-sm capitalize text-[var(--f-tinta2)]">{fechaLarga(new Date())}</p>
        </div>
      </div>

      <ChipLapso lapsos={LAPSOS} valor={lap} onChange={lapsoEstado.setLapso} />

      {/* Tarjeta de bienvenida (primera vez) */}
      {!ajustes.bienvenidaDescartada && (
        <GlassCard className="flex items-center gap-3 border-[color:var(--f-acento)]/40" style={{ boxShadow: "0 0 24px -12px var(--f-acento)" }}>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full" style={{ background: "var(--f-acento)", color: "#05141c" }}>
            <Sparkles className="h-5 w-5" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-[var(--f-tinta)]">Suma un gasto en 2 toques</p>
            <p className="text-xs text-[var(--f-tinta2)]">Toca el botón + de abajo, escribe «domicilio 23» y guarda. Así de fácil.</p>
          </div>
          <button
            type="button"
            onClick={descartarBienvenida}
            aria-label="Descartar consejo"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--f-tinta2)] hover:bg-[color:var(--f-fondo-embed)]"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </GlassCard>
      )}

      {/* 4 tarjetas */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <TarjetaStat
          titulo="Patrimonio"
          valor={fmtCOP(datos.pat)}
          icono={<Coins className="h-5 w-5" aria-hidden />}
          sub={`${saldosPorCuenta.filter((x) => x.c.tipo !== "prestamos").length} cuentas · ${saldosPorCuenta.filter((x) => x.c.tipo !== "prestamos").map((x) => x.c.nombre).slice(0, 2).join(" · ")}…`}
          acento
        />
        <TarjetaStat
          titulo={`Ingresos ${nombreLapso}`}
          valor={fmtCOP(datos.t.ingresos)}
          icono={<ArrowUpRight className="h-5 w-5" aria-hidden />}
          color="var(--f-ingreso)"
        />
        <TarjetaStat
          titulo={`Gastos ${nombreLapso}`}
          valor={fmtCOP(datos.t.gastos)}
          icono={<ArrowDownRight className="h-5 w-5" aria-hidden />}
          color="var(--f-gasto)"
          sub={`${datos.enRango.filter((m) => m.tipo === "gasto").length} movimientos`}
        />
        <TarjetaStat
          titulo={`Balance ${nombreLapso}`}
          valor={fmtCOP(datos.t.balance)}
          icono={<TrendingUp className="h-5 w-5" aria-hidden />}
          color={datos.t.balance >= 0 ? "var(--f-ingreso)" : "var(--f-gasto)"}
        />
      </div>

      {/* Mis cuentas: saldo de cada una; al tocarla se ven sus movimientos */}
      <GlassCard className="flex flex-col gap-3">
        <TituloSeccion
          derecha={
            saldosPorCuenta.length > 0 ? (
              <span className="cifras text-sm font-bold text-[var(--f-tinta)]">{fmtCOP(saldosPorCuenta.reduce((a, x) => a + x.saldo, 0))}</span>
            ) : undefined
          }
        >
          Mis cuentas
        </TituloSeccion>
        {saldosPorCuenta.length === 0 ? (
          <div className="flex flex-col items-start gap-2">
            <p className="text-sm text-[var(--f-tinta2)]">Aún no tienes cuentas. Crea la primera para empezar a registrar movimientos.</p>
            <button
              type="button"
              onClick={() => setTab("ajustes")}
              className="min-h-11 rounded-full border border-[color:var(--f-borde)] px-4 text-sm font-semibold text-[var(--f-tinta)] hover:border-[color:var(--f-acento)]"
            >
              Ir a Ajustes → Cuentas
            </button>
          </div>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {saldosPorCuenta.map(({ c, saldo }) => {
              const deudas = c.tipo === "prestamos";
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => (deudas ? setTab("prestamos") : verCuenta(c.id))}
                    title={deudas ? "Ver los préstamos" : `Ver los movimientos de ${c.nombre}`}
                    className="flex min-h-14 w-full items-center gap-3 rounded-[calc(var(--f-radio)*0.75)] border border-[color:var(--f-borde)] px-3 py-2 text-left transition-colors hover:border-[color:var(--f-acento)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--f-acento)]"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full" style={{ background: "var(--f-fondo-embed)", color: "var(--f-acento)" }}>
                      <IconoCuenta cuenta={c} className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold text-[var(--f-tinta)]">{c.nombre}</span>
                      <span className="block text-[11px] text-[var(--f-tinta2)]">{ETIQUETA_TIPO_CUENTA[c.tipo]}</span>
                    </span>
                    <span className="cifras text-sm font-bold" style={{ color: saldo < 0 ? "var(--f-gasto)" : "var(--f-tinta)" }}>
                      {fmtCOP(saldo)}
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[var(--f-tinta2)]" aria-hidden />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </GlassCard>

      {/* Asesor IA: consejos con acciones de 1 toque */}
      <AsesorIA modo="finanzas" />

      {/* Mini-presupuestos + calor */}
      <div className="grid gap-4 lg:grid-cols-3">
        <GlassCard className="flex flex-col gap-3">
          <TituloSeccion
            derecha={
              <SelectorEstilo
                opciones={OPCIONES_PRESU_MINI}
                valor={graficas.presuMini}
                onChange={(id) => fijarEstiloGrafica("presuMini", id)}
                etiqueta="mini presupuestos"
              />
            }
          >
            Presupuesto del mes
          </TituloSeccion>
          {datos.presu.length === 0 ? (
            <p className="text-sm text-[var(--f-tinta2)]">Sin presupuestos todavía: crea el primero en la pestaña Presupuestos.</p>
          ) : graficas.presuMini === "anillos" ? (
            <div className="flex flex-col gap-2.5">
              {datos.presu.slice(0, 4).map((f) => (
                <div key={f.categoria.id} className="flex min-h-11 items-center gap-3">
                  <Anillo
                    pct={f.pct}
                    size={44}
                    grosor={5}
                    color={f.estado === "excedido" ? "var(--f-gasto)" : f.estado === "cerca" ? "var(--f-alerta)" : f.categoria.color}
                    className="shrink-0"
                  >
                    <span className="cifras text-[10px] font-bold text-[var(--f-tinta)]">{Math.round(f.pct)}%</span>
                  </Anillo>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="flex items-center gap-2 truncate text-sm font-semibold text-[var(--f-tinta)]">
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: f.categoria.color }} aria-hidden />
                      {f.categoria.nombre}
                    </span>
                    <span className="cifras text-xs text-[var(--f-tinta2)]">
                      {fmtCOPCompacto(f.gastado)} <span className="opacity-70">de {fmtCOPCompacto(f.presupuesto)}</span>
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            datos.presu.slice(0, 4).map((f) => (
              <div key={f.categoria.id} className="flex flex-col gap-1">
                <div className="flex items-baseline justify-between gap-2 text-sm">
                  <span className="flex items-center gap-2 font-semibold text-[var(--f-tinta)]">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: f.categoria.color }} aria-hidden />
                    {f.categoria.nombre}
                  </span>
                  <span className="cifras text-xs text-[var(--f-tinta2)]">
                    {fmtCOPCompacto(f.gastado)} / {fmtCOPCompacto(f.presupuesto)}
                  </span>
                </div>
                <BarraMini pct={f.pct} color={f.estado === "excedido" ? "var(--f-gasto)" : f.estado === "cerca" ? "var(--f-alerta)" : f.categoria.color} />
              </div>
            ))
          )}
          {datos.presu.length > 0 && (
            <button
              type="button"
              onClick={() => onIrA("presupuestos")}
              className="flex min-h-11 items-center gap-1 self-start text-sm font-bold text-[color:var(--f-acento)] transition-colors hover:text-[var(--f-tinta)]"
            >
              Presupuestos <ChevronRight className="h-4 w-4" aria-hidden />
            </button>
          )}
        </GlassCard>

        <GlassCard className="flex flex-col gap-3">
          <TituloSeccion
            derecha={
              <SelectorEstilo
                opciones={OPCIONES_CALOR}
                valor={graficas.calor}
                onChange={(id) => fijarEstiloGrafica("calor", id)}
                etiqueta="calor de gastos"
              />
            }
          >
            Calor de gastos
          </TituloSeccion>
          <div className="flex flex-col gap-1.5">
            {graficas.calor === "calor" ? (
              <>
                <CalorGastos celdas={datos.calor} />
                <div className="flex items-center justify-between text-[10px] font-semibold text-[var(--f-tinta2)]">
                  <span>hace 12 semanas</span>
                  <span className="flex items-center gap-1">
                    menos
                    {[0.15, 0.4, 0.7, 0.95].map((o) => (
                      <span key={o} className="h-2.5 w-2.5 rounded-[3px]" style={{ background: "var(--f-acento)", opacity: o }} aria-hidden />
                    ))}
                    más
                  </span>
                </div>
              </>
            ) : (
              <GraficaCalorSemanas celdas={datos.calor} estilo={graficas.calor} />
            )}
          </div>
        </GlassCard>

        <GlassCard className="flex flex-col gap-3">
          <TituloSeccion
            derecha={
              <SelectorEstilo
                opciones={OPCIONES_DIA}
                valor={graficas.gastoDia}
                onChange={(id) => fijarEstiloGrafica("gastoDia", id)}
                etiqueta="gasto por día"
              />
            }
          >
            Gasto por día de la semana
          </TituloSeccion>
          <GraficaDiaSemana dias={datos.diaSem.dias} promedio={datos.diaSem.promedio} estilo={graficas.gastoDia} />
        </GlassCard>
      </div>

      {/* Ahorro */}
      <GlassCard className="flex flex-col gap-3">
        <TituloSeccion
          derecha={
            <button
              type="button"
              onClick={() => onIrA("ahorro")}
              className="flex min-h-11 items-center gap-1 text-sm font-bold text-[color:var(--f-acento)]"
            >
              Ver todas <ChevronRight className="h-4 w-4" aria-hidden />
            </button>
          }
        >
          Metas de ahorro
        </TituloSeccion>
        {datosMetas.estados.length === 0 ? (
          <p className="text-sm text-[var(--f-tinta2)]">Sin metas todavía: crea la primera en la pestaña Ahorro.</p>
        ) : (
          <>
            <div className="flex flex-col gap-1.5">
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <span className="flex items-center gap-2 text-sm font-semibold text-[var(--f-tinta)]">
                  <span
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
                    style={{ background: "var(--f-fondo-embed)", color: "var(--f-acento)" }}
                  >
                    <PiggyBank className="h-4 w-4" aria-hidden />
                  </span>
                  {datosMetas.estados.length === 1 ? "1 meta" : `${datosMetas.estados.length} metas`}
                </span>
                <p className="cifras text-sm font-bold" style={{ color: "var(--f-ingreso)" }}>
                  {fmtCOP(datosMetas.ahorrado)}
                  <span className="font-normal text-[var(--f-tinta2)]"> de {fmtCOP(datosMetas.objetivo)}</span>
                </p>
              </div>
              <Barra pct={datosMetas.pct} color="var(--f-acento)" />
            </div>

            <div
              className={cn(
                "grid gap-4 border-t border-[color:var(--f-borde)] pt-3",
                datosMetas.top.length > 1 && "sm:grid-cols-2"
              )}
            >
              {datosMetas.top.map((e, i) => (
                <MetaAhorroResumen
                  key={e.meta.id}
                  estado={e}
                  color={e.completada ? "var(--f-ingreso)" : i === 0 ? "var(--f-acento)" : "var(--f-ingreso)"}
                />
              ))}
            </div>
          </>
        )}
      </GlassCard>

      {/* Patrimonio + recientes */}
      <div className="grid gap-4 lg:grid-cols-2">
        <GlassCard className="flex flex-col gap-3">
          <TituloSeccion
            derecha={
              <SelectorEstilo
                opciones={OPCIONES_SERIE}
                valor={graficas.patrimonio}
                onChange={(id) => fijarEstiloGrafica("patrimonio", id)}
                etiqueta="patrimonio"
              />
            }
          >
            <span className="flex items-center gap-2">
              <PiggyBank className="h-5 w-5 text-[color:var(--f-acento)]" aria-hidden />
              {fmtCOP(datos.pat)}
            </span>
          </TituloSeccion>
          <GraficaSerie serie={datos.serie} estilo={graficas.patrimonio} aria="Patrimonio en el tiempo" />
        </GlassCard>

        <GlassCard className="flex flex-col gap-2">
          <TituloSeccion
            derecha={
              <button
                type="button"
                onClick={() => onIrA("movimientos")}
                className="flex min-h-11 items-center gap-1 text-sm font-bold text-[color:var(--f-acento)]"
              >
                Ver todos <ChevronRight className="h-4 w-4" aria-hidden />
              </button>
            }
          >
            Movimientos recientes
          </TituloSeccion>
          <div className="flex max-h-80 flex-col gap-1 overflow-y-auto pr-1 scrollbar-fina">
            {datos.recientes.map((m) => {
              const cat = categorias.find((c) => c.id === m.categoriaId);
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => abrirEdicion(m.id)}
                  className="flex min-h-14 items-center gap-3 rounded-[calc(var(--f-radio)*0.75)] px-2 text-left transition-colors hover:bg-[color:var(--f-fondo-embed)]"
                  title={`Editar ${m.descripcion}`}
                >
                  <CirculoIconoCategoria categoria={cat} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-[var(--f-tinta)]">{m.descripcion}</span>
                    <span className="block truncate text-xs text-[var(--f-tinta2)]">
                      {cuentas.find((c) => c.id === m.cuentaId)?.nombre ?? "—"} · {tiempoRelativo(m.fecha)}
                    </span>
                  </span>
                  <span className={cn("cifras shrink-0 text-sm font-bold", claseMonto(m.tipo))}>
                    {m.tipo === "gasto" ? "−" : m.tipo === "ingreso" ? "+" : "⇄"}
                    {fmtCOP(m.monto)}
                  </span>
                </button>
              );
            })}
            {datos.recientes.length === 0 && (
              <p className="py-6 text-center text-sm text-[var(--f-tinta2)]">
                Aún no hay movimientos. Toca el botón + y guarda el primero.
              </p>
            )}
          </div>
        </GlassCard>
      </div>
    </div>
  );
}

// El lapso del resumen vive en un mini store para compartirlo entre vistas.

// ── Ahorro en el resumen ────────────────────────────────────────────

function MetaAhorroResumen({
  estado,
  color,
}: {
  estado: ReturnType<typeof estadoMeta>;
  color: string;
}) {
  const agregarAbono = useApp((s) => s.agregarAbono);
  const { toast } = useToast();
  const [formAbierto, setFormAbierto] = useState(false);
  const { meta } = estado;

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2 text-sm font-semibold text-[var(--f-tinta)]">
          {estado.completada && (
            <span
              title="Meta completa"
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2"
              style={{
                borderColor: "var(--f-ingreso)",
                color: "var(--f-ingreso)",
                background: "color-mix(in srgb, var(--f-ingreso) 15%, transparent)",
              }}
            >
              <Check className="h-3.5 w-3.5" aria-hidden />
            </span>
          )}
          <span className="truncate">{meta.nombre}</span>
          {estado.completada && (
            <span className="shrink-0 text-xs font-bold" style={{ color: "var(--f-ingreso)" }}>
              ¡Completa!
            </span>
          )}
        </span>
        <span className="cifras shrink-0 text-xs font-semibold text-[var(--f-tinta2)]">
          {fmtCOPCompacto(estado.ahorrado)} / {fmtCOPCompacto(meta.objetivo)}
        </span>
      </div>
      <Barra pct={estado.pct} color={color} />
      {formAbierto ? (
        <FormAbonoRapido
          metaNombre={meta.nombre}
          onGuardar={(monto) => {
            agregarAbono(meta.id, monto);
            toast({ title: "Abono guardado", description: `${fmtCOP(monto)} a ${meta.nombre}` });
            setFormAbierto(false);
          }}
          onCerrar={() => setFormAbierto(false)}
        />
      ) : (
        <button
          type="button"
          onClick={() => setFormAbierto(true)}
          aria-label={`Abonar a ${meta.nombre}`}
          className="flex h-10 items-center gap-1.5 self-start rounded-full border border-[color:var(--f-borde)] px-3.5 text-sm font-bold text-[color:var(--f-acento)] transition-colors hover:border-[color:var(--f-acento)]/60 hover:bg-[color:var(--f-fondo-embed)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--f-acento)]"
        >
          <Plus className="h-4 w-4" aria-hidden /> Abonar
        </button>
      )}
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
      className="flex items-center gap-2"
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
        className="cifras h-10 min-w-0 flex-1 rounded-[calc(var(--f-radio)*0.75)] border border-[color:var(--f-borde)] bg-[var(--f-fondo-embed)] px-3 text-sm font-semibold text-[var(--f-tinta)] placeholder:text-[color:var(--f-tinta2)]/60 focus:border-[color:var(--f-acento)] focus:outline-none"
      />
      <button
        type="submit"
        disabled={monto <= 0}
        aria-label={`Guardar abono a ${metaNombre}`}
        className="h-10 shrink-0 rounded-full px-4 text-sm font-bold text-[#05141c] transition-transform duration-150 hover:scale-[1.02] active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--f-acento)] disabled:cursor-not-allowed disabled:opacity-50"
        style={{ background: "var(--f-acento)" }}
      >
        OK
      </button>
      <button
        type="button"
        onClick={onCerrar}
        aria-label="Cancelar abono"
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[color:var(--f-borde)] text-[var(--f-tinta2)] transition-colors hover:text-[var(--f-tinta)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--f-acento)]"
      >
        <X className="h-4 w-4" aria-hidden />
      </button>
    </form>
  );
}

function TarjetaStat({
  titulo,
  valor,
  icono,
  sub,
  color,
  acento,
}: {
  titulo: string;
  valor: string;
  icono: React.ReactNode;
  sub?: string;
  color?: string;
  acento?: boolean;
}) {
  return (
    <GlassCard
      className={cn("flex flex-col gap-1.5", acento && "border-[color:var(--f-acento)]/40")}
      style={acento ? { boxShadow: "0 0 28px -14px var(--f-acento)" } : undefined}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-wide text-[var(--f-tinta2)]">{titulo}</span>
        <span
          className="flex h-8 w-8 items-center justify-center rounded-full"
          style={{ background: "var(--f-fondo-embed)", color: color ?? "var(--f-tinta2)" }}
        >
          {icono}
        </span>
      </div>
      <p className="cifras fuente-titulo text-xl font-bold text-[var(--f-tinta)] sm:text-2xl" style={color ? { color } : undefined}>
        {valor}
      </p>
      {sub && (
        <p className="truncate text-xs text-[var(--f-tinta2)]" title={sub}>
          {sub}
        </p>
      )}
    </GlassCard>
  );
}

function BarraMini({ pct, color }: { pct: number; color: string }) {
  const avance = Math.min(100, pct);
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-[color:var(--f-fondo-embed)]" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${avance}%`, background: color }} />
    </div>
  );
}
