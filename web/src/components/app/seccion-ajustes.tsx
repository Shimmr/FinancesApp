// Sección Ajustes: Apariencia (22 temas + constructor), Cuentas,
// Categorías, Datos y el panel de Servidor e IA.

"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Banknote,
  Check,
  Cpu,
  Landmark,
  CreditCard,
  Palette,
  Pencil,
  Plus,
  RefreshCw,
  Server,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useApp } from "@/store/app";
import { useUI } from "@/store/ui";
import { useToast } from "@/hooks/use-toast";
import { constructorDesdeAjustes, TEMAS, TEMA_POR_DEFECTO, esClaro } from "@/lib/temas";
import { entradaSemanal, saldoCuenta } from "@/lib/calculos";
import { resumenSemanal } from "@/lib/reglas";
import type { ConstructorTema, TipoCategoria, TipoCuenta } from "@/lib/tipos";
import { fmtCOP } from "@/lib/formato";
import { InstalarApp } from "./instalar-app";
import { Chip, GlassCard, IconoCuenta, TituloSeccion, useTokens } from "./ui-compartido";
import { cn } from "@/lib/utils";

type SubSeccion = "apariencia" | "cuentas" | "categorias" | "datos" | "servidor";

const SUBSECCIONES: Array<{ id: SubSeccion; nombre: string }> = [
  { id: "apariencia", nombre: "Apariencia" },
  { id: "cuentas", nombre: "Cuentas" },
  { id: "categorias", nombre: "Categorías" },
  { id: "datos", nombre: "Datos" },
  { id: "servidor", nombre: "Servidor e IA" },
];

const FUENTES_OPCIONES: Array<{ id: ConstructorTema["fuente"]; nombre: string }> = [
  { id: "baloo", nombre: "Baloo 2 + Nunito" },
  { id: "nunito", nombre: "Nunito" },
  { id: "quicksand", nombre: "Quicksand" },
  { id: "sistema", nombre: "Sistema" },
];

export function SeccionAjustes() {
  const [sub, setSub] = useState<SubSeccion>("apariencia");
  return (
    <div className="flex flex-col gap-4">
      <TituloSeccion>Ajustes</TituloSeccion>
      <div role="tablist" aria-label="Secciones de ajustes" className="scrollbar-fina flex gap-2 overflow-x-auto pb-1">
        {SUBSECCIONES.map((s) => (
          <Chip key={s.id} activo={sub === s.id} onClick={() => setSub(s.id)} className="shrink-0">
            {s.nombre}
          </Chip>
        ))}
      </div>
      {sub === "apariencia" && <Apariencia />}
      {sub === "cuentas" && <Cuentas />}
      {sub === "categorias" && <Categorias />}
      {sub === "datos" && <Datos />}
      {sub === "servidor" && <ServidorIA />}
    </div>
  );
}

// ── Apariencia ──────────────────────────────────────────────────────

function Apariencia() {
  const ajustes = useApp((s) => s.ajustes);
  const fijarTema = useApp((s) => s.fijarTema);
  const guardarConstructorTema = useApp((s) => s.guardarConstructorTema);
  const setVista = useUI((s) => s.setVistaConstructor);
  const { toast } = useToast();

  const guardarTemaPropio = useApp((s) => s.guardarTemaPropio);
  const borrarTemaPropio = useApp((s) => s.borrarTemaPropio);
  const propios = ajustes.temasPropios ?? [];

  // Sin borrador, el constructor muestra el tema en uso.
  const [borrador, setBorrador] = useState<ConstructorTema | null>(null);
  const constructor = borrador ?? constructorDesdeAjustes(ajustes.temaId, ajustes.constructorCustom);
  const [nombreTema, setNombreTema] = useState("");

  // Al salir de Apariencia se quita la vista previa sin guardar.
  useEffect(() => () => setVista(null), [setVista]);

  function soltarBorrador() {
    setBorrador(null);
    setVista(null);
  }

  function cambiar(cambios: Partial<ConstructorTema>) {
    const nuevo = { ...constructor, ...cambios };
    setBorrador(nuevo);
    setVista(nuevo);
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Constructor destacado */}
      <GlassCard className="flex flex-col gap-4 border-[color:var(--f-acento)]/50" style={{ boxShadow: "0 0 28px -14px var(--f-acento)" }}>
        <div className="flex items-center gap-2">
          <span className="flex h-10 w-10 items-center justify-center rounded-full" style={{ background: "var(--f-fondo-embed)", color: "var(--f-acento)" }}>
            <Palette className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <p className="fuente-titulo text-base font-bold text-[var(--f-tinta)]">Constructor</p>
            <p className="text-xs text-[var(--f-tinta2)]">Arma tu tema y míralo en vivo en toda la app</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {(
            [
              ["Fondo", "fondo"],
              ["Acento", "acento"],
              ["Ingreso", "ingreso"],
              ["Gasto", "gasto"],
            ] as const
          ).map(([etiqueta, campo]) => (
            <label key={campo} className="flex flex-col items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[var(--f-tinta2)]">
              {etiqueta}
              <input
                type="color"
                value={constructor[campo]}
                onChange={(e) => cambiar({ [campo]: e.target.value })}
                aria-label={`Color de ${etiqueta}`}
                className="h-11 w-full cursor-pointer rounded-[calc(var(--f-radio)*0.75)] border border-[color:var(--f-borde)] bg-transparent p-1"
              />
            </label>
          ))}
        </div>

        <label className="flex flex-col gap-1.5 text-xs font-bold uppercase tracking-wide text-[var(--f-tinta2)]">
          Cristal · {Math.round(constructor.cristal * 100)} %
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(constructor.cristal * 100)}
            onChange={(e) => cambiar({ cristal: Number(e.target.value) / 100 })}
            className="h-11 accent-[color:var(--f-acento)]"
          />
        </label>

        <label className="flex flex-col gap-1.5 text-xs font-bold uppercase tracking-wide text-[var(--f-tinta2)]">
          Bordes · {constructor.radio} px
          <input
            type="range"
            min={8}
            max={24}
            value={constructor.radio}
            onChange={(e) => cambiar({ radio: Number(e.target.value) })}
            className="h-11 accent-[color:var(--f-acento)]"
          />
        </label>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wide text-[var(--f-tinta2)]">Densidad</span>
          <Chip activo={constructor.densidad === "compacta"} onClick={() => cambiar({ densidad: "compacta" })}>
            Compacta
          </Chip>
          <Chip activo={constructor.densidad === "aireada"} onClick={() => cambiar({ densidad: "aireada" })}>
            Aireada
          </Chip>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wide text-[var(--f-tinta2)]">Fuente</span>
          {FUENTES_OPCIONES.map((f) => (
            <Chip key={f.id} activo={constructor.fuente === f.id} onClick={() => cambiar({ fuente: f.id })}>
              {f.nombre}
            </Chip>
          ))}
        </div>

        <input
          value={nombreTema}
          onChange={(e) => setNombreTema(e.target.value)}
          placeholder="Nombre del tema (Mi tema)"
          aria-label="Nombre del tema"
          maxLength={30}
          className="min-h-11 rounded-[calc(var(--f-radio)*0.75)] border border-[color:var(--f-borde)] bg-[color:var(--f-fondo-embed)] px-3.5 text-sm focus:border-[color:var(--f-acento)] focus:outline-none"
        />

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              const nombre = nombreTema.trim() || "Mi tema";
              guardarTemaPropio(nombre, constructor);
              soltarBorrador();
              setNombreTema("");
              toast({ title: "Tema guardado", description: `«${nombre}» queda en tus temas y se aplica a toda la app.` });
            }}
            className="flex min-h-11 items-center gap-2 rounded-full px-5 text-sm font-bold text-[#05141c]"
            style={{ background: "var(--f-acento)" }}
          >
            <Check className="h-4 w-4" aria-hidden /> Guardar tema
          </button>
          <button
            type="button"
            onClick={() => {
              soltarBorrador();
              toast({ title: "Cambios descartados", description: "Vuelve el tema guardado." });
            }}
            className="min-h-11 rounded-full border border-[color:var(--f-borde)] px-4 text-sm font-bold text-[var(--f-tinta2)]"
          >
            Descartar vista previa
          </button>
        </div>
        {esClaro(constructor.fondo) && (
          <p className="text-xs text-[var(--f-tinta2)]">Con un fondo claro, los textos se ajustan solos a oscuro.</p>
        )}
      </GlassCard>

      {propios.length > 0 && (
        <GlassCard className="flex flex-col gap-2">
          <TituloSeccion className="mb-0">Mis temas</TituloSeccion>
          <div className="flex flex-wrap gap-2">
            {propios.map((t) => (
              <span key={t.id} className="flex items-center gap-1">
                <Chip
                  activo={ajustes.temaId === "personalizado" && JSON.stringify(ajustes.constructorCustom) === JSON.stringify(t.config)}
                  color={t.config.acento}
                  onClick={() => {
                    soltarBorrador();
                    guardarConstructorTema(t.config);
                  }}
                >
                  {t.nombre}
                </Chip>
                <button
                  type="button"
                  onClick={() => borrarTemaPropio(t.id)}
                  aria-label={`Borrar el tema ${t.nombre}`}
                  className="min-h-11 px-2 text-sm text-[var(--f-tinta2)]"
                >
                  ✕
                </button>
              </span>
            ))}
          </div>
        </GlassCard>
      )}

      {/* Grid de 22 temas */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {TEMAS.map((t) => {
          const activo = ajustes.temaId === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                soltarBorrador();
                fijarTema(t.id);
              }}
              aria-pressed={activo}
              className={cn(
                "glass flex flex-col gap-2 p-3 text-left transition-all duration-200 hover:scale-[1.02]",
                activo && "ring-2 ring-[color:var(--f-acento)]"
              )}
              style={activo ? { borderColor: "var(--f-acento)" } : undefined}
            >
              <div
                className="flex h-14 items-end gap-1.5 rounded-[calc(var(--f-radio)*0.6)] p-2"
                style={{ background: t.tokens.bg }}
                aria-hidden
              >
                <span className="h-6 w-6 rounded-md" style={{ background: t.tokens.cristal > 0.4 ? `${t.tokens.acento}33` : t.tokens.superficie, border: `1px solid ${t.tokens.borde}` }} />
                <span className="h-3 w-3 rounded-full" style={{ background: t.tokens.acento }} />
                <span className="h-3 w-3 rounded-full" style={{ background: t.tokens.ingreso }} />
                <span className="h-3 w-3 rounded-full" style={{ background: t.tokens.gasto }} />
              </div>
              <span className="truncate text-xs font-bold text-[var(--f-tinta)]">{t.nombre}</span>
              <span className="flex items-center gap-1.5">
                {t.id === TEMA_POR_DEFECTO && (
                  <span className="rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase" style={{ background: "var(--f-fondo-embed)", color: "var(--f-acento)" }}>
                    Predeterminado
                  </span>
                )}
                {activo && (
                  <span className="rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase" style={{ background: "var(--f-acento)", color: "#05141c" }}>
                    En uso
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ── Cuentas ─────────────────────────────────────────────────────────

const ATAJOS_CUENTA: Array<{ nombre: string; tipo: Exclude<TipoCuenta, "prestamos">; icono: typeof Banknote }> = [
  { nombre: "Efectivo", tipo: "efectivo", icono: Banknote },
  { nombre: "Nequi", tipo: "banco", icono: Landmark },
  { nombre: "Daviplata", tipo: "banco", icono: Landmark },
  { nombre: "Tarjeta", tipo: "tarjeta", icono: CreditCard },
];

function Cuentas() {
  const cuentas = useApp((s) => s.cuentas);
  const movimientos = useApp((s) => s.movimientos);
  const agregarCuenta = useApp((s) => s.agregarCuenta);
  const actualizarCuenta = useApp((s) => s.actualizarCuenta);
  const archivarCuenta = useApp((s) => s.archivarCuenta);
  const { toast } = useToast();

  const [atajo, setAtajo] = useState<{ nombre: string; tipo: Exclude<TipoCuenta, "prestamos"> } | null>(null);
  const [saldoTxt, setSaldoTxt] = useState("");
  const [editando, setEditando] = useState<string | null>(null);
  const [nombreEd, setNombreEd] = useState("");
  const [saldoEd, setSaldoEd] = useState("");
  const [confirmando, setConfirmando] = useState<string | null>(null);

  const saldos = useMemo(
    () => new Map(cuentas.map((c) => [c.id, saldoCuenta(c, movimientos)])),
    [cuentas, movimientos]
  );

  function crear() {
    if (!atajo) return;
    const saldo = Number(saldoTxt.replace(/[^\d-]/g, ""));
    agregarCuenta({ nombre: atajo.nombre, tipo: atajo.tipo, saldoInicial: saldo || 0 });
    toast({ title: "Cuenta creada", description: `${atajo.nombre} · ${fmtCOP(saldo || 0)}` });
    setAtajo(null);
    setSaldoTxt("");
  }

  return (
    <div className="flex flex-col gap-4">
      <GlassCard className="flex flex-col gap-3">
        <TituloSeccion className="mb-0">Nueva cuenta</TituloSeccion>
        <div className="flex flex-wrap gap-2">
          {ATAJOS_CUENTA.map((a) => (
            <Chip
              key={a.nombre}
              activo={atajo?.nombre === a.nombre}
              onClick={() => setAtajo(atajo?.nombre === a.nombre ? null : { nombre: a.nombre, tipo: a.tipo })}
            >
              <a.icono className="h-3.5 w-3.5" aria-hidden /> {a.nombre}
            </Chip>
          ))}
          <Chip activo={atajo?.nombre === "Otra"} onClick={() => setAtajo(atajo?.nombre === "Otra" ? null : { nombre: "Otra", tipo: "banco" })}>
            Otra…
          </Chip>
        </div>
        {atajo && (
          <div className="flex flex-wrap items-end gap-2">
            {atajo.nombre === "Otra" && (
              <input
                placeholder="Nombre de la cuenta"
                value={nombreEd}
                onChange={(e) => setNombreEd(e.target.value)}
                aria-label="Nombre de la cuenta"
                className="min-h-11 flex-1 rounded-[calc(var(--f-radio)*0.75)] border border-[color:var(--f-borde)] bg-[color:var(--f-fondo-embed)] px-3.5 text-sm focus:border-[color:var(--f-acento)] focus:outline-none"
              />
            )}
            <input
              inputMode="numeric"
              placeholder="Saldo inicial 0"
              value={saldoTxt}
              onChange={(e) => setSaldoTxt(e.target.value.replace(/[^\d]/g, ""))}
              aria-label="Saldo inicial"
              className="cifras min-h-11 w-40 rounded-[calc(var(--f-radio)*0.75)] border border-[color:var(--f-borde)] bg-[color:var(--f-fondo-embed)] px-3 text-sm focus:border-[color:var(--f-acento)] focus:outline-none"
            />
            <button
              type="button"
              onClick={crear}
              disabled={atajo.nombre === "Otra" && !nombreEd.trim()}
              className="flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-bold text-[#05141c] disabled:opacity-50"
              style={{ background: "var(--f-acento)" }}
            >
              <Plus className="h-4 w-4" aria-hidden /> Crear
            </button>
          </div>
        )}
      </GlassCard>

      <GlassCard className="flex flex-col gap-1">
        {cuentas.filter((c) => c.tipo !== "prestamos").length === 0 && <p className="py-4 text-center text-sm text-[var(--f-tinta2)]">Sin cuentas. Crea la primera arriba.</p>}
        {cuentas.filter((c) => c.tipo !== "prestamos").map((c) => {
          const saldo = saldos.get(c.id) ?? 0;
          const enEdicion = editando === c.id;
          return (
            <div key={c.id} className={cn("flex flex-col gap-2 border-b border-[color:var(--f-borde)] py-2 last:border-0", c.archivada && "opacity-50")}>
              <div className="flex items-center gap-3">
                <IconoCuenta cuenta={c} className="h-5 w-5 text-[var(--f-tinta2)]" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-[var(--f-tinta)]">
                    {c.nombre} {c.archivada && <span className="text-xs font-normal">(archivada)</span>}
                  </p>
                  <p className="text-xs capitalize text-[var(--f-tinta2)]">
                    {c.tipo} · inicial {fmtCOP(c.saldoInicial)}
                  </p>
                </div>
                <span className={cn("cifras text-sm font-bold", saldo >= 0 ? "text-[color:var(--f-ingreso)]" : "text-[color:var(--f-gasto)]")}>
                  {fmtCOP(saldo)}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setEditando(enEdicion ? null : c.id);
                    setNombreEd(c.nombre);
                    setSaldoEd(String(c.saldoInicial));
                    setConfirmando(null);
                  }}
                  aria-label={`Editar ${c.nombre}`}
                  className="flex h-11 w-11 items-center justify-center rounded-full text-[var(--f-tinta2)] hover:bg-[color:var(--f-fondo-embed)]"
                >
                  <Pencil className="h-4 w-4" aria-hidden />
                </button>
              </div>
              {enEdicion && (
                <div className="flex flex-wrap items-center gap-2 pl-8">
                  <input
                    value={nombreEd}
                    onChange={(e) => setNombreEd(e.target.value)}
                    aria-label="Nombre"
                    className="min-h-11 flex-1 rounded-[calc(var(--f-radio)*0.75)] border border-[color:var(--f-borde)] bg-[color:var(--f-fondo-embed)] px-3 text-sm focus:border-[color:var(--f-acento)] focus:outline-none"
                  />
                  <input
                    inputMode="numeric"
                    value={saldoEd}
                    onChange={(e) => setSaldoEd(e.target.value.replace(/[^\d-]/g, ""))}
                    aria-label="Saldo inicial"
                    className="cifras min-h-11 w-36 rounded-[calc(var(--f-radio)*0.75)] border border-[color:var(--f-borde)] bg-[color:var(--f-fondo-embed)] px-3 text-sm focus:border-[color:var(--f-acento)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      actualizarCuenta(c.id, { nombre: nombreEd.trim() || c.nombre, saldoInicial: Number(saldoEd) || 0 });
                      setEditando(null);
                      toast({ title: "Cuenta actualizada", description: nombreEd.trim() || c.nombre });
                    }}
                    className="min-h-11 rounded-full px-4 text-sm font-bold text-[#05141c]"
                    style={{ background: "var(--f-acento)" }}
                  >
                    Guardar
                  </button>
                  {confirmando !== c.id ? (
                    <button
                      type="button"
                      onClick={() => setConfirmando(c.id)}
                      className="flex min-h-11 items-center gap-1.5 rounded-full border border-[color:var(--f-gasto)]/40 px-4 text-sm font-bold text-[color:var(--f-gasto)]"
                    >
                      <X className="h-4 w-4" aria-hidden /> Archivar
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          archivarCuenta(c.id, !c.archivada);
                          setConfirmando(null);
                          toast({ title: c.archivada ? "Cuenta restaurada" : "Cuenta archivada", description: c.nombre });
                        }}
                        className="min-h-11 rounded-full px-4 text-sm font-bold text-[color:var(--f-gasto)]"
                        style={{ background: "color-mix(in srgb, var(--f-gasto) 20%, transparent)" }}
                      >
                        Sí, {c.archivada ? "restaurar" : "archivar"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmando(null)}
                        className="min-h-11 rounded-full border border-[color:var(--f-borde)] px-4 text-sm font-bold text-[var(--f-tinta2)]"
                      >
                        No
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </GlassCard>
    </div>
  );
}

// ── Categorías ──────────────────────────────────────────────────────

const SWATCHES = ["#4f6d9a", "#d9a441", "#5a9a6b", "#d1693f", "#3f9aa8", "#c2506b", "#7a62b3", "#b8618f", "#8b7bc4", "#2fa78e"];

function Categorias() {
  const categorias = useApp((s) => s.categorias);
  const agregarCategoria = useApp((s) => s.agregarCategoria);
  const actualizarCategoria = useApp((s) => s.actualizarCategoria);
  const { toast } = useToast();

  const [tipoNuevo, setTipoNuevo] = useState<TipoCategoria>("gasto");
  const [nombreNuevo, setNombreNuevo] = useState("");
  const [colorNuevo, setColorNuevo] = useState(SWATCHES[2]);
  const [editando, setEditando] = useState<string | null>(null);
  const [nombreEd, setNombreEd] = useState("");
  const [colorEd, setColorEd] = useState(SWATCHES[0]);

  const grupos: Array<{ tipo: TipoCategoria; nombre: string }> = [
    { tipo: "gasto", nombre: "Gastos" },
    { tipo: "ingreso", nombre: "Ingresos" },
    { tipo: "transferencia", nombre: "Transferencias" },
  ];

  function crear() {
    if (!nombreNuevo.trim()) return;
    agregarCategoria({ nombre: nombreNuevo.trim(), tipo: tipoNuevo, color: colorNuevo });
    toast({ title: "Categoría creada", description: nombreNuevo.trim() });
    setNombreNuevo("");
  }

  return (
    <div className="flex flex-col gap-4">
      <GlassCard className="flex flex-col gap-3">
        <TituloSeccion className="mb-0">Nueva categoría</TituloSeccion>
        <div className="flex flex-wrap gap-2">
          {grupos.map((g) => (
            <Chip key={g.tipo} activo={tipoNuevo === g.tipo} onClick={() => setTipoNuevo(g.tipo)}>
              {g.nombre}
            </Chip>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={nombreNuevo}
            onChange={(e) => setNombreNuevo(e.target.value)}
            placeholder="Nombre"
            aria-label="Nombre de la categoría"
            className="min-h-11 flex-1 rounded-[calc(var(--f-radio)*0.75)] border border-[color:var(--f-borde)] bg-[color:var(--f-fondo-embed)] px-3.5 text-sm focus:border-[color:var(--f-acento)] focus:outline-none"
          />
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Color de la categoría">
            {SWATCHES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColorNuevo(c)}
                aria-label={`Color ${c}`}
                aria-pressed={colorNuevo === c}
                className="h-9 w-9 rounded-full transition-transform hover:scale-110"
                style={{ background: c, boxShadow: colorNuevo === c ? `0 0 0 2px var(--f-bg2), 0 0 0 4px ${c}` : undefined }}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={crear}
            disabled={!nombreNuevo.trim()}
            className="flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-bold text-[#05141c] disabled:opacity-50"
            style={{ background: "var(--f-acento)" }}
          >
            <Plus className="h-4 w-4" aria-hidden /> Crear
          </button>
        </div>
      </GlassCard>

      {grupos.map((g) => {
        const cats = categorias.filter((c) => c.tipo === g.tipo);
        if (cats.length === 0) return null;
        return (
          <GlassCard key={g.tipo} className="flex flex-col gap-1">
            <TituloSeccion className="mb-1">{g.nombre}</TituloSeccion>
            {cats.map((c) => {
              const enEdicion = editando === c.id;
              return (
                <div key={c.id} className="flex flex-col gap-2 border-b border-[color:var(--f-borde)] py-1.5 last:border-0">
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: c.color }} aria-hidden />
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold text-[var(--f-tinta)]">{c.nombre}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setEditando(enEdicion ? null : c.id);
                        setNombreEd(c.nombre);
                        setColorEd(c.color);
                      }}
                      aria-label={`Editar ${c.nombre}`}
                      className="flex h-11 w-11 items-center justify-center rounded-full text-[var(--f-tinta2)] hover:bg-[color:var(--f-fondo-embed)]"
                    >
                      <Pencil className="h-4 w-4" aria-hidden />
                    </button>
                  </div>
                  {enEdicion && (
                    <div className="flex flex-wrap items-center gap-2 pl-5">
                      <input
                        value={nombreEd}
                        onChange={(e) => setNombreEd(e.target.value)}
                        aria-label="Nombre"
                        className="min-h-11 flex-1 rounded-[calc(var(--f-radio)*0.75)] border border-[color:var(--f-borde)] bg-[color:var(--f-fondo-embed)] px-3 text-sm focus:border-[color:var(--f-acento)] focus:outline-none"
                      />
                      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Color">
                        {SWATCHES.map((s) => (
                          <button
                            key={s}
                            type="button"
                            onClick={() => setColorEd(s)}
                            aria-label={`Color ${s}`}
                            aria-pressed={colorEd === s}
                            className="h-8 w-8 rounded-full"
                            style={{ background: s, boxShadow: colorEd === s ? `0 0 0 2px var(--f-bg2), 0 0 0 4px ${s}` : undefined }}
                          />
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          actualizarCategoria(c.id, { nombre: nombreEd.trim() || c.nombre, color: colorEd });
                          setEditando(null);
                          toast({ title: "Categoría actualizada", description: nombreEd.trim() || c.nombre });
                        }}
                        className="min-h-11 rounded-full px-4 text-sm font-bold text-[#05141c]"
                        style={{ background: "var(--f-acento)" }}
                      >
                        Guardar
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </GlassCard>
        );
      })}
    </div>
  );
}

// ── Datos ───────────────────────────────────────────────────────────

function Datos() {
  const borrarTodo = useApp((s) => s.borrarTodo);
  const { toast } = useToast();
  const [confBorrar, setConfBorrar] = useState(false);

  return (
    <div className="flex flex-col gap-3">
      <GlassCard className="flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-full" style={{ background: "color-mix(in srgb, var(--f-gasto) 12%, transparent)", color: "var(--f-gasto)" }}>
            <Trash2 className="h-5 w-5" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-[var(--f-tinta)]">Borrar todo</p>
            <p className="text-xs text-[var(--f-tinta2)]">Deja la app vacía. Las pantallas te guiarán para empezar de cero.</p>
          </div>
        </div>
        {!confBorrar ? (
          <button
            type="button"
            onClick={() => setConfBorrar(true)}
            className="min-h-11 self-start rounded-full border border-[color:var(--f-gasto)]/40 px-5 text-sm font-bold text-[color:var(--f-gasto)]"
          >
            Borrar todo
          </button>
        ) : (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                borrarTodo();
                setConfBorrar(false);
                toast({ title: "Todo borrado", description: "La app quedó vacía: empieza creando una cuenta." });
              }}
              className="min-h-11 rounded-full px-5 text-sm font-bold text-[color:var(--f-gasto)]"
              style={{ background: "color-mix(in srgb, var(--f-gasto) 20%, transparent)" }}
            >
              Sí, borrar todo
            </button>
            <button
              type="button"
              onClick={() => setConfBorrar(false)}
              className="min-h-11 rounded-full border border-[color:var(--f-borde)] px-5 text-sm font-bold text-[var(--f-tinta2)]"
            >
              No
            </button>
          </div>
        )}
      </GlassCard>
    </div>
  );
}

// ── Servidor e IA ───────────────────────────────────────────────────

function ServidorIA() {
  const t = useTokens();
  const ultimaIA = useApp((s) => s.ultimaIA);
  const consejosIA = useApp((s) => s.consejosIA);
  const registrarEjecucionIA = useApp((s) => s.registrarEjecucionIA);
  const [texto, setTexto] = useState<string | null>(null);

  const cadena: Array<{ nombre: string; detalle: string; ok: boolean }> = [
    { nombre: "z.ai", detalle: "IA en el servidor · primera opción", ok: true },
    { nombre: "Reglas", detalle: "siempre disponible · sin conexión", ok: true },
  ];

  return (
    <div className="flex flex-col gap-4">
      <InstalarApp />
      <GlassCard className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <span className="flex h-10 w-10 items-center justify-center rounded-full" style={{ background: "var(--f-fondo-embed)", color: "var(--f-acento)" }}>
            <Server className="h-5 w-5" aria-hidden />
          </span>
          <p className="fuente-titulo text-base font-bold text-[var(--f-tinta)]">Estado del servidor</p>
        </div>
        <div className="grid gap-2 sm:grid-cols-3">
          <DatoEstado titulo="Último resumen semanal" valor={ultimaIA ? new Date(ultimaIA).toLocaleString("es-CO", { weekday: "long", hour: "numeric", minute: "2-digit" }) : "nunca"} />
          <DatoEstado titulo="Consejos dados" valor={`${consejosIA ?? 0}`} />
          <DatoEstado titulo="Salud del respaldo" valor="Buena · reglas activas" />
        </div>
        <p className="text-xs text-[var(--f-tinta2)]">
          El resumen se genera cuando lo pides (botón «Analizar mis finanzas»); no corre solo. Usa la primera opción disponible de la cadena.
        </p>
      </GlassCard>

      <GlassCard className="flex flex-col gap-3">
        <p className="fuente-titulo flex items-center gap-2 text-base font-bold text-[var(--f-tinta)]">
          <Cpu className="h-4 w-4 text-[color:var(--f-acento)]" aria-hidden /> Cadena de respaldo
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {cadena.map((c, i) => (
            <span key={c.nombre} className="flex items-center gap-2">
              <span
                className="flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-bold"
                style={{ borderColor: c.ok ? `${t.acento}66` : "var(--f-borde)", color: c.ok ? t.acento : "var(--f-tinta2)" }}
                title={c.detalle}
              >
                <span className="h-2 w-2 rounded-full" style={{ background: c.ok ? t.ingreso : "var(--f-alerta)" }} aria-hidden />
                {c.nombre}
              </span>
              {i < cadena.length - 1 && <span className="text-[var(--f-tinta2)]" aria-hidden>→</span>}
            </span>
          ))}
        </div>
        <p className="flex items-center gap-2 text-xs text-[var(--f-tinta2)]">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[color:var(--f-acento)]" aria-hidden />
          Privacidad: el asesor recibe totales y hábitos. El chat también recibe tus cuentas con saldo y tus últimos movimientos con su descripción, y al clasificar un extracto se envían sus descripciones. Todo va a z.ai.
        </p>
      </GlassCard>

      <GlassCard className="flex flex-col gap-3 border-[color:var(--f-acento)]/50" style={{ boxShadow: "0 0 28px -14px var(--f-acento)" }}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="fuente-titulo flex items-center gap-2 text-base font-bold text-[var(--f-tinta)]">
            <Sparkles className="h-4 w-4 text-[color:var(--f-acento)]" aria-hidden /> Probar resumen semanal ahora
          </p>
          <button
            type="button"
            onClick={() => {
              const s = useApp.getState();
              setTexto(
                resumenSemanal(
                  entradaSemanal({
                    movimientos: s.movimientos,
                    categorias: s.categorias,
                    presupuestos: s.presupuestos,
                    habitos: s.habitos,
                    habitosLogs: s.habitosLogs,
                    metas: s.metas,
                  }),
                ),
              );
              registrarEjecucionIA();
            }}
            className="flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-bold text-[#05141c]"
            style={{ background: "var(--f-acento)" }}
          >
            <Sparkles className="h-4 w-4" aria-hidden /> Generar
          </button>
        </div>
        {texto ? (
          <p aria-live="polite" className="text-sm leading-relaxed text-[var(--f-tinta2)]">{texto}</p>
        ) : (
          <p className="text-sm text-[var(--f-tinta2)]">Genera el resumen ahora, con las reglas locales.</p>
        )}
      </GlassCard>
    </div>
  );
}

function DatoEstado({ titulo, valor }: { titulo: string; valor: string }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-[calc(var(--f-radio)*0.75)] p-3" style={{ background: "var(--f-fondo-embed)" }}>
      <span className="text-[10px] font-bold uppercase tracking-wide text-[var(--f-tinta2)]">{titulo}</span>
      <span className="text-sm font-bold capitalize text-[var(--f-tinta)]">{valor}</span>
    </div>
  );
}
