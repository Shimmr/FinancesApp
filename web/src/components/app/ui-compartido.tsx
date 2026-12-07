// Componentes compartidos del prototipo: tarjetas de cristal, chips,
// anillos, iconos y hooks de tema.

"use client";

import { useEffect, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { ArrowLeftRight, Banknote, BookOpen, Brain, CarTaxiFront, CircleDashed, Clapperboard, Code2, CreditCard, Dumbbell, Droplets, Egg, Footprints, GraduationCap, HandCoins, HeartPulse, Home, Landmark, Languages, Lightbulb, Moon, Music, PiggyBank, Repeat, Scale, Settings2, ShoppingCart, Shirt, Sun, Tv, UtensilsCrossed, Wallet, type LucideIcon, Percent, Handshake } from "lucide-react";
import { cn } from "@/lib/utils";
import { useApp } from "@/store/app";
import { useUI } from "@/store/ui";
import { tokensConstructor, tokensEfectivos, type TokensTema } from "@/lib/temas";
import type { Categoria, Cuenta, Movimiento } from "@/lib/tipos";

// ── Hook de tema (tokens en vivo para gráficas SVG) ────────────────

export function useTokens(): TokensTema {
  const ajustes = useApp((s) => s.ajustes);
  const vista = useUI((s) => s.vistaConstructor);
  if (vista) return tokensConstructor(vista);
  return tokensEfectivos(ajustes.temaId, ajustes.constructorCustom);
}

/** Patrón de montado para evitar mismatch SSR con localStorage. */
export function useMontado(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}

// ── Tarjetas de cristal ─────────────────────────────────────────────

export function GlassCard({
  className,
  children,
  style,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "glass min-w-0 p-[var(--f-densidad)] transition-[box-shadow,border-color,transform] duration-200",
        "hover:border-[color:var(--f-acento)]/40",
        className
      )}
      style={style}
      {...props}
    >
      {children}
    </div>
  );
}

export function TituloSeccion({
  children,
  derecha,
  className,
}: {
  children: ReactNode;
  derecha?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2", className)}>
      <h2 className="fuente-titulo text-lg font-semibold text-[var(--f-tinta)] sm:text-xl">{children}</h2>
      {derecha}
    </div>
  );
}

// ── Chips ───────────────────────────────────────────────────────────

export function Chip({
  children,
  activo,
  onClick,
  className,
  color,
  title,
  "aria-pressed": ariaPressed,
}: {
  children: ReactNode;
  activo?: boolean;
  onClick?: () => void;
  className?: string;
  color?: string;
  title?: string;
  "aria-pressed"?: boolean;
}) {
  const estilo: CSSProperties = activo && color ? { borderColor: color, boxShadow: `0 0 0 1px ${color}55` } : {};
  return (
    <button
      type="button"
      title={title}
      aria-pressed={ariaPressed ?? activo}
      onClick={onClick}
      style={{
        ...estilo,
        ...(activo ? { background: "var(--f-fondo-embed)", borderColor: "var(--f-acento)" } : {}),
      }}
      className={cn(
        "inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-semibold",
        "border-[color:var(--f-borde)] text-[var(--f-tinta)] transition-all duration-150",
        "hover:border-[color:var(--f-acento)]/60 hover:bg-[color:var(--f-fondo-embed)]",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--f-acento)]",
        activo && "bg-[color:var(--f-fondo-embed)] ring-1 ring-[color:var(--f-acento)]/60",
        className
      )}
    >
      {children}
    </button>
  );
}

/** Chips de lapso (Hoy / Semana / Mes / 6 meses / Año). */
export function ChipLapso<T extends string>({
  lapsos,
  valor,
  onChange,
}: {
  lapsos: Array<{ id: T; corto: string }>;
  valor: T;
  onChange: (id: T) => void;
}) {
  return (
    <div role="group" aria-label="Filtrar por lapso" className="flex flex-wrap gap-2">
      {lapsos.map((l) => (
        <Chip key={l.id} activo={valor === l.id} onClick={() => onChange(l.id)}>
          {l.corto}
        </Chip>
      ))}
    </div>
  );
}

// ── Iconos ──────────────────────────────────────────────────────────

const ICONOS_HABITO: Record<string, LucideIcon> = {
  Dumbbell,
  Moon,
  Egg,
  BookOpen,
  Scale,
  Code2,
  Droplets,
  Footprints,
  Brain,
  Music,
  Languages,
  Sun,
};

export const NOMBRES_ICONOS_HABITO = Object.keys(ICONOS_HABITO);

export function IconoHabito({ nombre, className, style }: { nombre: string; className?: string; style?: CSSProperties }) {
  const Icono = ICONOS_HABITO[nombre] ?? CircleDashed;
  return <Icono className={className} style={style} aria-hidden />;
}

const ICONOS_CATEGORIA: Record<string, LucideIcon> = {
  salario: Wallet,
  intereses: Percent,
  extra: HandCoins,
  transferencias: ArrowLeftRight,
  vivienda: Home,
  servicios: Lightbulb,
  mercado: ShoppingCart,
  restaurantes: UtensilsCrossed,
  transporte: CarTaxiFront,
  salud: HeartPulse,
  educacion: GraduationCap,
  entretenimiento: Clapperboard,
  suscripciones: Tv,
  ropa: Shirt,
  hogar: Home,
  ahorro: PiggyBank,
  otros: CircleDashed,
  "Impuestos y comisiones": Repeat,
};

export function IconoCategoria({ categoria, className }: { categoria?: Categoria | null; className?: string }) {
  const Icono = (categoria && ICONOS_CATEGORIA[categoria.id]) || (categoria && ICONOS_CATEGORIA[categoria.nombre]) || CircleDashed;
  return <Icono className={className} style={categoria ? { color: categoria.color } : undefined} aria-hidden />;
}

export function IconoCuenta({ cuenta, className }: { cuenta?: Cuenta; className?: string }) {
  const Icono = cuenta?.tipo === "efectivo" ? Banknote : cuenta?.tipo === "tarjeta" ? CreditCard : cuenta?.tipo === "prestamos" ? Handshake : Landmark;
  return <Icono className={className} aria-hidden />;
}

/** Círculo tintado con el color de la categoría. */
export function CirculoIconoCategoria({ categoria, className }: { categoria?: Categoria | null; className?: string }) {
  return (
    <span
      className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-full", className)}
      style={{
        background: categoria ? `${categoria.color}22` : "var(--f-fondo-embed)",
        color: categoria?.color ?? "var(--f-tinta2)",
      }}
    >
      <IconoCategoria categoria={categoria} className="h-5 w-5" />
    </span>
  );
}

// ── Anillo y barras de progreso ─────────────────────────────────────

export function Anillo({
  pct,
  size = 84,
  grosor = 8,
  color,
  children,
  className,
}: {
  pct: number;
  size?: number;
  grosor?: number;
  color: string;
  children?: ReactNode;
  className?: string;
}) {
  const r = (size - grosor) / 2;
  const circ = 2 * Math.PI * r;
  const avance = Math.max(0, Math.min(100, pct));
  return (
    <div className={cn("relative inline-flex items-center justify-center", className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={grosor} style={{ stroke: "var(--f-borde)" }} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={grosor}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={circ * (1 - avance / 100)}
          style={{ stroke: color, transition: "stroke-dashoffset 400ms ease" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  );
}

export function Barra({
  pct,
  color,
  className,
  alto = 8,
}: {
  pct: number;
  color?: string;
  className?: string;
  alto?: number;
}) {
  const avance = Math.max(0, Math.min(100, pct));
  return (
    <div
      role="progressbar"
      aria-valuenow={Math.round(avance)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn("w-full overflow-hidden rounded-full bg-[color:var(--f-fondo-embed)]", className)}
      style={{ height: alto }}
    >
      <div
        className="h-full rounded-full transition-[width] duration-500"
        style={{ width: `${avance}%`, background: color ?? "var(--f-acento)" }}
      />
    </div>
  );
}

// ── Estados vacíos amistosos ────────────────────────────────────────

export function Vacio({
  titulo,
  texto,
  accion,
  icono,
}: {
  titulo: string;
  texto: string;
  accion?: ReactNode;
  icono?: ReactNode;
}) {
  return (
    <div className="glass flex flex-col items-center gap-3 rounded-[var(--f-radio)] p-8 text-center">
      <div
        className="flex h-14 w-14 items-center justify-center rounded-full"
        style={{ background: "var(--f-fondo-embed)", color: "var(--f-acento)" }}
      >
        {icono}
      </div>
      <p className="fuente-titulo text-base font-semibold text-[var(--f-tinta)]">{titulo}</p>
      <p className="max-w-xs text-sm text-[var(--f-tinta2)]">{texto}</p>
      {accion}
    </div>
  );
}

// ── Utilidades de estilo para montos ────────────────────────────────

export const claseMonto = (tipo: Movimiento["tipo"]) =>
  tipo === "ingreso" ? "text-[color:var(--f-ingreso)]" : tipo === "gasto" ? "text-[color:var(--f-gasto)]" : "text-[var(--f-tinta2)]";

export function BotonAcento({
  children,
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={cn(
        "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold",
        "text-[#04121a] transition-transform duration-150 hover:scale-[1.02] active:scale-95",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--f-acento)]",
        "disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      style={{ background: "var(--f-acento)", boxShadow: "0 6px 24px -8px var(--f-acento)" }}
    >
      {children}
    </button>
  );
}
