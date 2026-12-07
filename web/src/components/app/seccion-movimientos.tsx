// Sección Movimientos: buscador, filtros por cuenta/categoría/tipo,
// lapso, agrupados por día, editar y borrar.

"use client";

import { useMemo, useState } from "react";
import { Filter, Plus, Search } from "lucide-react";
import { useApp } from "@/store/app";
import { useUI } from "@/store/ui";
import { agruparPorDia, inicioLapso } from "@/lib/calculos";
import { LAPSOS, type Categoria, type Movimiento, type TipoMovimiento } from "@/lib/tipos";
import { etiquetaDia, fmtCOP, isoHoy, tiempoRelativo } from "@/lib/formato";
import { Chip, ChipLapso, CirculoIconoCategoria, GlassCard, TituloSeccion, Vacio, claseMonto } from "./ui-compartido";
import { useLapsoUI } from "./lapso-ui";
import { cn } from "@/lib/utils";
import { cuentasElegibles } from "@/lib/prestamos";

const TIPOS_FILTRO: Array<{ id: TipoMovimiento | "todos"; nombre: string }> = [
  { id: "todos", nombre: "Todos" },
  { id: "gasto", nombre: "Gastos" },
  { id: "ingreso", nombre: "Ingresos" },
  { id: "transferencia", nombre: "Transfer." },
];

export function SeccionMovimientos() {
  const movimientos = useApp((s) => s.movimientos);
  const cuentas = useApp((s) => s.cuentas);
  const categorias = useApp((s) => s.categorias);
  const abrirEdicion = useUI((s) => s.abrirEdicion);
  const abrirSheet = useUI((s) => s.abrirSheet);

  const { lapso, setLapso } = useLapsoUI();
  const [texto, setTexto] = useState("");
  const [tipo, setTipo] = useState<TipoMovimiento | "todos">("todos");
  const [cuentaId, setCuentaId] = useState<string | "todas">("todas");
  const [categoriaId, setCategoriaId] = useState<string | "todas">("todas");
  const [catsAbiertas, setCatsAbiertas] = useState(false);

  const activas = cuentasElegibles(cuentas);

  const filtrados = useMemo(() => {
    const desde = isoHoy(inicioLapso(lapso));
    const q = texto.trim().toLowerCase();
    return movimientos.filter((m) => {
      if (m.fecha < desde) return false;
      if (tipo !== "todos" && m.tipo !== tipo) return false;
      if (cuentaId !== "todas" && m.cuentaId !== cuentaId && m.destinoId !== cuentaId) return false;
      if (categoriaId !== "todas" && m.categoriaId !== categoriaId) return false;
      if (q && !m.descripcion.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [movimientos, lapso, tipo, cuentaId, categoriaId, texto]);

  const grupos = useMemo(() => agruparPorDia(filtrados), [filtrados]);

  const neto = filtrados.reduce((a, m) => a + (m.tipo === "ingreso" ? m.monto : m.tipo === "gasto" ? -m.monto : 0), 0);

  const nombreCuenta = (id: string) => cuentas.find((c) => c.id === id)?.nombre ?? "—";

  return (
    <div className="flex flex-col gap-4">
      <TituloSeccion derecha={<span className="text-xs font-semibold text-[var(--f-tinta2)]">clic para editar</span>}>
        Movimientos
      </TituloSeccion>

      {/* Buscador */}
      <div className="relative">
        <Search className="absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--f-tinta2)]" aria-hidden />
        <input
          type="search"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Buscar «rappi», «mercado», «netflix»…"
          aria-label="Buscar movimientos"
          className="min-h-11 w-full rounded-full border border-[color:var(--f-borde)] bg-[color:var(--f-fondo-embed)] pr-4 pl-10 text-sm text-[var(--f-tinta)] placeholder:text-[color:var(--f-tinta2)]/60 focus:border-[color:var(--f-acento)] focus:outline-none"
        />
      </div>

      {/* Filtros */}
      <GlassCard className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-2">
          {TIPOS_FILTRO.map((t) => (
            <Chip key={t.id} activo={tipo === t.id} onClick={() => setTipo(t.id)}>
              {t.nombre}
            </Chip>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <Chip activo={cuentaId === "todas"} onClick={() => setCuentaId("todas")}>
            Todas las cuentas
          </Chip>
          {activas.map((c) => (
            <Chip key={c.id} activo={cuentaId === c.id} onClick={() => setCuentaId(c.id)} title={`Filtrar ${c.nombre}`}>
              {c.nombre}
            </Chip>
          ))}
        </div>
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => setCatsAbiertas(!catsAbiertas)}
            aria-expanded={catsAbiertas}
            className="flex min-h-11 items-center gap-2 self-start rounded-full border border-[color:var(--f-borde)] px-3.5 text-sm font-semibold text-[var(--f-tinta2)] transition-colors hover:text-[var(--f-tinta)]"
          >
            <Filter className="h-4 w-4" aria-hidden />
            Categoría: {categoriaId === "todas" ? "todas" : categorias.find((c) => c.id === categoriaId)?.nombre}
          </button>
          {catsAbiertas && (
            <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por categoría">
              <Chip activo={categoriaId === "todas"} onClick={() => setCategoriaId("todas")}>
                Todas
              </Chip>
              {categorias
                .filter((c) => c.tipo !== "transferencia")
                .map((c) => (
                  <Chip
                    key={c.id}
                    activo={categoriaId === c.id}
                    color={c.color}
                    onClick={() => setCategoriaId(categoriaId === c.id ? "todas" : c.id)}
                  >
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: c.color }} aria-hidden />
                    {c.nombre}
                  </Chip>
                ))}
            </div>
          )}
        </div>
        <ChipLapso lapsos={LAPSOS} valor={lapso} onChange={setLapso} />
      </GlassCard>

      {/* Contador */}
      <p className="text-sm font-semibold text-[var(--f-tinta2)]">
        <span className="cifras text-[var(--f-tinta)]">{filtrados.length}</span> movimientos ·{" "}
        <span className={cn("cifras", neto >= 0 ? "text-[color:var(--f-ingreso)]" : "text-[color:var(--f-gasto)]")}>
          {neto >= 0 ? "+" : "−"}
          {fmtCOP(Math.abs(neto))}
        </span>{" "}
        neto
      </p>

      {/* Lista */}
      {filtrados.length === 0 ? (
        <Vacio
          titulo="Nada por aquí todavía"
          texto="Ningún movimiento coincide con los filtros. Prueba otro lapso o agrega uno nuevo con el botón +."
          icono={<Plus className="h-7 w-7" aria-hidden />}
          accion={
            <button
              type="button"
              onClick={abrirSheet}
              className="min-h-11 rounded-full px-5 text-sm font-bold text-[#05141c]"
              style={{ background: "var(--f-acento)" }}
            >
              Agregar movimiento
            </button>
          }
        />
      ) : (
        <GlassCard className="overflow-hidden p-0">
          <div className="scrollbar-fina max-h-[28rem] overflow-y-auto p-2 sm:max-h-[32rem]">
            {grupos.map(([dia, movs]) => (
              <div key={dia} className="mb-2">
                <div className="sticky top-0 z-10 -mx-2 mb-1 flex items-baseline justify-between gap-2 bg-[color:var(--f-bg2)]/80 px-4 py-1.5 backdrop-blur-sm">
                  <span className="text-xs font-bold uppercase tracking-wide text-[var(--f-tinta2)]">{etiquetaDia(dia)}</span>
                  <span className="cifras text-xs font-semibold text-[var(--f-tinta2)]">
                    {fmtCOP(
                      movs.reduce((a, m) => a + (m.tipo === "gasto" ? m.monto : m.tipo === "ingreso" ? -m.monto : 0), 0)
                    )}
                  </span>
                </div>
                {movs.map((m) => (
                  <FilaMovimiento
                    key={m.id}
                    m={m}
                    nombreCuenta={nombreCuenta(m.cuentaId) + (m.destinoId ? ` → ${nombreCuenta(m.destinoId)}` : "")}
                    categoria={categorias.find((c) => c.id === m.categoriaId)}
                    onClick={() => abrirEdicion(m.id)}
                    importado={m.fuente === "importado"}
                  />
                ))}
              </div>
            ))}
          </div>
        </GlassCard>
      )}
    </div>
  );
}

function FilaMovimiento({
  m,
  categoria,
  nombreCuenta,
  onClick,
  importado,
}: {
  m: Movimiento;
  categoria?: Categoria;
  nombreCuenta: string;
  onClick: () => void;
  importado: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={`Editar o borrar: ${m.descripcion}`}
      className="flex w-full min-h-14 items-center gap-3 rounded-[calc(var(--f-radio)*0.75)] px-2 text-left transition-colors hover:bg-[color:var(--f-fondo-embed)]"
    >
      <CirculoIconoCategoria categoria={categoria ?? null} />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="truncate text-sm font-semibold text-[var(--f-tinta)]">{m.descripcion}</span>
          {importado && (
            <span className="hidden rounded-full border border-[color:var(--f-borde)] px-1.5 text-[9px] font-bold uppercase text-[var(--f-tinta2)] sm:inline">
              importado
            </span>
          )}
        </span>
        <span className="block truncate text-xs text-[var(--f-tinta2)]">
          {nombreCuenta} · {tiempoRelativo(m.fecha)}
        </span>
      </span>
      <span className={cn("cifras shrink-0 text-sm font-bold", claseMonto(m.tipo))}>
        {m.tipo === "gasto" ? "−" : m.tipo === "ingreso" ? "+" : "⇄"}
        {fmtCOP(m.monto)}
      </span>
    </button>
  );
}
