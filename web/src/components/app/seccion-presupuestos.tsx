// Sección Presupuestos: mes actual dinámico, edición en línea y 3 diseños
// elegibles (lista con barras · tarjetas con anillos · dona con leyenda),
// persistidos en ajustes.vistaPresupuestos.

"use client";

import { useMemo, useState } from "react";
import { ChartPie, Circle, List, Plus, Target } from "lucide-react";
import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts";
import { useApp } from "@/store/app";
import { useToast } from "@/hooks/use-toast";
import { estadoPresupuestos, type FilaPresupuesto } from "@/lib/calculos";
import { fmtCOP, fmtCOPCompacto, nombreMes } from "@/lib/formato";
import type { VistaPresupuestos } from "@/lib/tipos";
import { Anillo, Barra, GlassCard, TituloSeccion, Vacio } from "./ui-compartido";
import { SelectorEstilo, type OpcionEstilo } from "./graficos";
import { cn } from "@/lib/utils";

const OPCIONES_VISTA: ReadonlyArray<OpcionEstilo<VistaPresupuestos>> = [
  { id: "lista", nombre: "Lista", icono: List },
  { id: "anillos", nombre: "Anillos", icono: Circle },
  { id: "dona", nombre: "Dona", icono: ChartPie },
];

function colorEstado(estado: FilaPresupuesto["estado"]): string {
  return estado === "excedido" ? "var(--f-gasto)" : estado === "cerca" ? "var(--f-alerta)" : "var(--f-ingreso)";
}

function textoPie(f: FilaPresupuesto): string {
  if (f.estado === "excedido") return `Te pasaste ${fmtCOP(f.exceso)}`;
  if (f.pct >= 100) return "Justo en el límite";
  return `Quedan ${fmtCOP(Math.max(0, f.presupuesto - f.gastado))} · ${Math.round(f.pct)} %`;
}

/** Input inline de edición: Enter guarda, Escape cancela, blur guarda.
 *  El texto vive aquí: al guardar se pasa al callback. */
function EditorMonto({
  valor,
  onGuardar,
  onCancelar,
  etiqueta,
  ancho = "w-28",
}: {
  valor: string;
  onGuardar: (txt: string) => void;
  onCancelar: () => void;
  etiqueta: string;
  ancho?: string;
}) {
  const [txt, setTxt] = useState(valor);
  return (
    <input
      autoFocus
      inputMode="numeric"
      value={txt}
      onChange={(e) => setTxt(e.target.value.replace(/[^\d]/g, ""))}
      onBlur={() => onGuardar(txt)}
      onKeyDown={(e) => {
        if (e.key === "Enter") onGuardar(txt);
        if (e.key === "Escape") onCancelar();
      }}
      aria-label={etiqueta}
      className={cn(
        "cifras min-h-11 rounded-[calc(var(--f-radio)*0.75)] border border-[color:var(--f-acento)] bg-[color:var(--f-fondo-embed)] px-2 text-right font-bold text-[var(--f-tinta)] focus:outline-none",
        ancho
      )}
    />
  );
}

// ── Vista 1: lista con barras (compacta) ─────────────────────────────

function VistaLista({
  filas,
  editando,
  abrir,
  guardar,
  cancelar,
}: {
  filas: FilaPresupuesto[];
  editando: string | null;
  abrir: (id: string) => void;
  guardar: (id: string, nombre: string, txt: string) => void;
  cancelar: () => void;
}) {
  return (
    <GlassCard className="flex flex-col gap-4">
      {filas.map((f) => (
        <div key={f.categoria.id} className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="flex min-w-0 items-center gap-2 text-sm font-semibold text-[var(--f-tinta)]">
              <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: f.categoria.color }} aria-hidden />
              <span className="truncate">{f.categoria.nombre}</span>
            </span>
            <span className="flex items-baseline gap-1.5 text-sm">
              <span className="cifras font-bold" style={{ color: colorEstado(f.estado) }}>
                {fmtCOP(f.gastado)}
              </span>
              <span className="text-[var(--f-tinta2)]">/</span>
              {editando === f.categoria.id ? (
                <EditorMonto
                  valor={String(f.presupuesto)}
                  onGuardar={(txt) => guardar(f.categoria.id, f.categoria.nombre, txt)}
                  onCancelar={cancelar}
                  etiqueta={`Presupuesto de ${f.categoria.nombre}`}
                />
              ) : (
                <button
                  type="button"
                  onClick={() => abrir(f.categoria.id)}
                  title="Editar presupuesto"
                  className="cifras min-h-11 rounded-[calc(var(--f-radio)*0.5)] px-2 font-semibold text-[var(--f-tinta2)] underline decoration-dotted underline-offset-4 transition-colors hover:text-[color:var(--f-acento)]"
                >
                  {fmtCOP(f.presupuesto)}
                </button>
              )}
            </span>
          </div>
          <Barra pct={f.pct} color={colorEstado(f.estado)} alto={8} />
          <p className="text-xs text-[var(--f-tinta2)]">{textoPie(f)}</p>
        </div>
      ))}
    </GlassCard>
  );
}

// ── Vista 2: tarjetas con anillos ───────────────────────────────────

function VistaAnillos({
  filas,
  editando,
  abrir,
  guardar,
  cancelar,
}: {
  filas: FilaPresupuesto[];
  editando: string | null;
  abrir: (id: string) => void;
  guardar: (id: string, nombre: string, txt: string) => void;
  cancelar: () => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
      {filas.map((f) => {
        const edit = editando === f.categoria.id;
        return (
          <GlassCard key={f.categoria.id} className="flex flex-col items-center gap-2.5 p-4 text-center">
            <Anillo pct={f.pct} size={84} grosor={9} color={colorEstado(f.estado)}>
              <span className="cifras text-sm font-bold" style={{ color: colorEstado(f.estado) }}>
                {Math.round(f.pct)}%
              </span>
            </Anillo>
            <span className="flex min-w-0 items-center justify-center gap-1.5 text-sm font-bold text-[var(--f-tinta)]">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: f.categoria.color }} aria-hidden />
              <span className="min-w-0 truncate">{f.categoria.nombre}</span>
            </span>
            {edit ? (
              <EditorMonto
                valor={String(f.presupuesto)}
                onGuardar={(txt) => guardar(f.categoria.id, f.categoria.nombre, txt)}
                onCancelar={cancelar}
                etiqueta={`Presupuesto de ${f.categoria.nombre}`}
                ancho="w-24"
              />
            ) : (
              <button
                type="button"
                onClick={() => abrir(f.categoria.id)}
                title="Editar presupuesto"
                className="cifras min-h-9 rounded-[calc(var(--f-radio)*0.5)] px-2 text-xs font-semibold text-[var(--f-tinta2)] underline decoration-dotted underline-offset-4 transition-colors hover:text-[color:var(--f-acento)]"
              >
                {fmtCOPCompacto(f.gastado)} / {fmtCOPCompacto(f.presupuesto)}
              </button>
            )}
            <p className="text-[11px] leading-tight text-[var(--f-tinta2)]">
              {f.estado === "excedido" ? `Pasado ${fmtCOPCompacto(f.exceso)}` : `Quedan ${fmtCOPCompacto(Math.max(0, f.presupuesto - f.gastado))}`}
            </p>
          </GlassCard>
        );
      })}
    </div>
  );
}

// ── Vista 3: dona con leyenda ───────────────────────────────────────

function VistaDona({
  filas,
  editando,
  abrir,
  guardar,
  cancelar,
  pctTotal,
}: {
  filas: FilaPresupuesto[];
  editando: string | null;
  abrir: (id: string) => void;
  guardar: (id: string, nombre: string, txt: string) => void;
  cancelar: () => void;
  pctTotal: number;
}) {
  const data = filas.map((f) => ({
    nombre: f.categoria.nombre,
    valor: Math.max(f.gastado, f.presupuesto * 0.03), // mínimo para que se vea el trozo
    color: f.categoria.color,
    gastado: f.gastado,
    presupuesto: f.presupuesto,
  }));
  return (
    <GlassCard className="flex flex-col gap-4">
      <div className="relative h-56 w-full sm:h-64" role="img" aria-label="Dona del gasto por presupuesto">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="valor" nameKey="nombre" innerRadius="64%" outerRadius="92%" paddingAngle={3} stroke="none">
              {data.map((d, i) => (
                <Cell key={i} fill={d.color} fillOpacity={0.9} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="cifras fuente-titulo text-3xl font-bold text-[var(--f-tinta)]">{Math.round(pctTotal)}%</span>
          <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--f-tinta2)]">del mes usado</span>
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        {filas.map((f) => (
          <div key={f.categoria.id} className="flex items-center gap-2.5">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: f.categoria.color }} aria-hidden />
            <span className="w-24 shrink-0 truncate text-xs font-semibold text-[var(--f-tinta)]">{f.categoria.nombre}</span>
            {editando === f.categoria.id ? (
              <EditorMonto
                valor={String(f.presupuesto)}
                onGuardar={(txt) => guardar(f.categoria.id, f.categoria.nombre, txt)}
                onCancelar={cancelar}
                etiqueta={`Presupuesto de ${f.categoria.nombre}`}
                ancho="w-24"
              />
            ) : (
              <button
                type="button"
                onClick={() => abrir(f.categoria.id)}
                title="Editar presupuesto"
                className="cifras min-h-9 shrink-0 rounded-[calc(var(--f-radio)*0.5)] px-1.5 text-xs font-semibold text-[var(--f-tinta2)] underline decoration-dotted underline-offset-4 transition-colors hover:text-[color:var(--f-acento)]"
              >
                {fmtCOPCompacto(f.gastado)}/{fmtCOPCompacto(f.presupuesto)}
              </button>
            )}
            <div className="h-2 min-w-0 flex-1 overflow-hidden rounded-full" style={{ background: "var(--f-fondo-embed)" }}>
              <div
                className="h-full rounded-full"
                style={{ width: `${Math.min(100, f.pct)}%`, background: colorEstado(f.estado) }}
              />
            </div>
            <span className="cifras w-9 shrink-0 text-right text-xs font-bold" style={{ color: colorEstado(f.estado) }}>
              {Math.round(f.pct)}%
            </span>
          </div>
        ))}
      </div>
    </GlassCard>
  );
}

// ── Sección ──────────────────────────────────────────────────────────

export function SeccionPresupuestos() {
  const movimientos = useApp((s) => s.movimientos);
  const categorias = useApp((s) => s.categorias);
  const presupuestos = useApp((s) => s.presupuestos);
  const fijarPresupuesto = useApp((s) => s.fijarPresupuesto);
  const vista = useApp((s) => s.ajustes.vistaPresupuestos ?? "lista");
  const fijarVista = useApp((s) => s.fijarVistaPresupuestos);
  const { toast } = useToast();

  const [editando, setEditando] = useState<string | null>(null); // categoriaId en edición

  const filas = useMemo(() => estadoPresupuestos(categorias, presupuestos, movimientos), [categorias, presupuestos, movimientos]);

  const totalGastado = filas.reduce((a, f) => a + f.gastado, 0);
  const totalPresupuestado = filas.reduce((a, f) => a + f.presupuesto, 0);
  const pctTotal = totalPresupuestado > 0 ? (totalGastado / totalPresupuestado) * 100 : 0;

  const sinPresupuesto = useMemo(
    () =>
      categorias.filter(
        (c) => c.tipo === "gasto" && !presupuestos.some((p) => p.categoriaId === c.id && p.monto > 0)
      ),
    [categorias, presupuestos]
  );

  function abrir(catId: string) {
    setEditando(catId);
  }

  function cancelar() {
    setEditando(null);
  }

  function guardar(catId: string, nombre: string, txt: string) {
    const monto = Number(txt.replace(/[^\d]/g, ""));
    if (monto > 0) {
      fijarPresupuesto(catId, monto);
      toast({ title: "Presupuesto guardado", description: `${nombre}: ${fmtCOP(monto)} al mes` });
    }
    setEditando(null);
  }

  return (
    <div className="flex flex-col gap-4">
      <TituloSeccion
        derecha={
          <div className="flex items-center gap-2">
            <span className="hidden text-xs font-semibold text-[var(--f-tinta2)] lg:inline">clic en el monto para editar</span>
            <SelectorEstilo opciones={OPCIONES_VISTA} valor={vista} onChange={fijarVista} etiqueta="Diseño de presupuestos" />
          </div>
        }
      >
        Presupuestos
      </TituloSeccion>

      {/* Cabecera del mes */}
      <GlassCard className="flex flex-col gap-3">
        <div className="flex items-end justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-full" style={{ background: "var(--f-fondo-embed)", color: "var(--f-acento)" }}>
              <Target className="h-5 w-5" aria-hidden />
            </span>
            <div>
              <p className="fuente-titulo text-lg font-bold capitalize text-[var(--f-tinta)]">Presupuesto de {nombreMes(new Date())}</p>
              <p className="text-xs text-[var(--f-tinta2)]">Calculado con los movimientos reales del mes</p>
            </div>
          </div>
          <div className="text-right">
            <p className="cifras fuente-titulo text-xl font-bold text-[var(--f-tinta)]">{fmtCOP(totalGastado)}</p>
            <p className="cifras text-xs text-[var(--f-tinta2)]">de {fmtCOP(totalPresupuestado)}</p>
          </div>
        </div>
        <Barra pct={pctTotal} color={pctTotal >= 100 ? "var(--f-gasto)" : pctTotal >= 80 ? "var(--f-alerta)" : "var(--f-ingreso)"} alto={10} />
      </GlassCard>

      {/* Filas por categoría según diseño elegido */}
      {filas.length === 0 ? (
        <Vacio
          titulo="Sin presupuestos este mes"
          texto="Ponle techo a tus categorías fuertes: mercado, restaurantes, transporte… Edita el monto con un clic."
          icono={<Target className="h-7 w-7" aria-hidden />}
        />
      ) : (
        <>
          {vista === "anillos" && (
            <VistaAnillos filas={filas} editando={editando} abrir={abrir} guardar={guardar} cancelar={cancelar} />
          )}
          {vista === "dona" && (
            <VistaDona filas={filas} pctTotal={pctTotal} editando={editando} abrir={abrir} guardar={guardar} cancelar={cancelar} />
          )}
          {vista !== "anillos" && vista !== "dona" && (
            <VistaLista filas={filas} editando={editando} abrir={abrir} guardar={guardar} cancelar={cancelar} />
          )}
        </>
      )}

      {/* Categorías sin presupuesto */}
      {sinPresupuesto.length > 0 && (
        <GlassCard className="flex flex-col gap-2">
          <TituloSeccion className="mb-1">Sin presupuesto</TituloSeccion>
          {sinPresupuesto.map((c) => (
            <div key={c.id} className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: c.color }} aria-hidden />
              <span className="min-w-0 flex-1 truncate text-sm font-semibold text-[var(--f-tinta)]">{c.nombre}</span>
              {editando === `nuevo-${c.id}` ? (
                <EditorMonto
                  valor=""
                  onGuardar={(txt) => guardar(c.id, c.nombre, txt)}
                  onCancelar={cancelar}
                  etiqueta={`Nuevo presupuesto para ${c.nombre}`}
                />
              ) : (
                <button
                  type="button"
                  onClick={() => setEditando(`nuevo-${c.id}`)}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[color:var(--f-acento)] transition-colors hover:bg-[color:var(--f-fondo-embed)]"
                  aria-label={`Crear presupuesto de ${c.nombre}`}
                  title={`Crear presupuesto de ${c.nombre}`}
                >
                  <Plus className="h-5 w-5" aria-hidden />
                </button>
              )}
            </div>
          ))}
        </GlassCard>
      )}
    </div>
  );
}
