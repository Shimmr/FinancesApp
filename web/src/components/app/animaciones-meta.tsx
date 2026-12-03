// Animaciones de las metas de ahorro: catálogo compartido + visuales.
// 0 = sin animación · 1-3 = cerditos Lottie · 4-7 = diseños SVG con
// framer-motion que reaccionan al progreso (pct) y celebran al 100 %.

"use client";

import { useEffect, useMemo, useState } from "react";
import { Coins, Gamepad2, GlassWater, PiggyBank, Rocket, Sprout, Sparkles, type LucideIcon } from "lucide-react";
import { Lottie } from "lottie-react";
import { motion } from "framer-motion";
import { useApp } from "@/store/app";
import type { AnimMeta } from "@/lib/tipos";
import { cn } from "@/lib/utils";

const EASE_SUAVE: [number, number, number, number] = [0.22, 1, 0.36, 1];
/** Escala/rotación seguras en SVG: el origen pasa a ser el centro del elemento. */
const CENTRO = { transformBox: "fill-box", transformOrigin: "center" } as const;

// ── Catálogo ────────────────────────────────────────────────────────

export interface OpcionAnimMeta {
  anim: AnimMeta;
  nombre: string;
  /** Qué pasa al llegar a la meta (texto del selector). */
  celebracion: string;
  icono: LucideIcon;
}

export const OPCIONES_ANIM: ReadonlyArray<OpcionAnimMeta> = [
  { anim: 0, nombre: "Sin animación", celebracion: "", icono: PiggyBank },
  { anim: 1, nombre: "Destellos", celebracion: "cerdito rey", icono: Sparkles },
  { anim: 2, nombre: "Pixel", celebracion: "lluvia de estrellas", icono: Gamepad2 },
  { anim: 3, nombre: "Monedas", celebracion: "confeti y monedas", icono: Coins },
  { anim: 4, nombre: "Cohete", celebracion: "despegue a la luna", icono: Rocket },
  { anim: 5, nombre: "Frasco", celebracion: "frasco rebosante", icono: GlassWater },
  { anim: 6, nombre: "Pila", celebracion: "lluvia de monedas", icono: Coins },
  { anim: 7, nombre: "Planta", celebracion: "flor florecida", icono: Sprout },
];

// ── Hooks de animación (carga Lottie + ajustes globales) ────────────

const cacheAnim = new Map<string, unknown>();
function useLottieData(nombre: string): unknown {
  const [cargado, setCargado] = useState<{ nombre: string; data: unknown } | null>(null);
  useEffect(() => {
    if (!nombre || cacheAnim.has(nombre)) return;
    let vivo = true;
    fetch(`/anim/${nombre}.json`)
      .then((r) => r.json())
      .then((json) => {
        cacheAnim.set(nombre, json);
        if (vivo) setCargado({ nombre, data: json });
      })
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, [nombre]);
  return cargado && cargado.nombre === nombre ? cargado.data : cacheAnim.get(nombre);
}

function useReduceMotion(): boolean {
  const [reducir, setReducir] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setReducir(mq.matches);
    onChange();
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return reducir;
}

/** ¿Animaciones apagadas? Une el nivel global (Ajustes) con prefers-reduced-motion. */
export function useSinAnimaciones(): boolean {
  const nivel = useApp((s) => s.ajustes.animaciones?.nivel ?? "auto");
  const reducir = useReduceMotion();
  return nivel === "ninguna" || (nivel === "auto" && reducir);
}

// ── Visuales SVG (4-7) ──────────────────────────────────────────────

/** Estrellitas titilantes de fondo (cohete). */
function Estrellas({ festivo }: { festivo?: boolean }) {
  const estrellas = [
    { x: 12, y: 18, r: 1.6, d: 1.8 },
    { x: 26, y: 9, r: 1.1, d: 2.4 },
    { x: 38, y: 30, r: 1.4, d: 2.1 },
    { x: 16, y: 52, r: 1.1, d: 2.7 },
    { x: 88, y: 60, r: 1.3, d: 2.2 },
    { x: 80, y: 82, r: 1.1, d: 2.5 },
    { x: 62, y: 74, r: 1.2, d: 1.9 },
  ];
  return (
    <g aria-hidden>
      {estrellas.map((e, i) => (
        <motion.circle
          key={i}
          cx={e.x}
          cy={e.y}
          r={festivo ? e.r * 1.6 : e.r}
          fill="var(--f-tinta2)"
          animate={{ opacity: [0.15, 0.8, 0.15] }}
          transition={{ duration: e.d, repeat: Infinity, ease: "easeInOut" }}
        />
      ))}
    </g>
  );
}

/** Cohete que sube hacia la luna según el pct. Dibujado en coordenadas
 *  locales (centro 0,0) y posicionado con translateY. */
function VisualCohete({ pct, tamano, festejar }: { pct: number; tamano: number; festejar?: boolean }) {
  const progreso = Math.max(2, Math.min(100, pct));
  // Altura del cohete: de 63 (despegue) a 17 (junto a la luna).
  const y = 63 - (progreso / 100) * 46;
  const listo = progreso >= 100;
  return (
    <svg viewBox="0 0 100 100" width={tamano} height={tamano} aria-hidden focusable="false">
      <Estrellas festivo={festejar} />
      {/* Meta: luna */}
      <g>
        <circle cx={79} cy={15} r={14.5} fill="var(--f-acento)" opacity={listo || festejar ? 0.4 : 0.2} />
        <circle cx={79} cy={15} r={10} fill="var(--f-acento)" opacity={0.85} />
        <circle cx={75.6} cy={12} r={2.2} fill="var(--f-bg2)" opacity={0.7} />
        <circle cx={81.5} cy={18.5} r={1.5} fill="var(--f-bg2)" opacity={0.5} />
      </g>
      {/* Ruta */}
      <line x1={50} y1={94} x2={50} y2={24} stroke="var(--f-tinta2)" strokeWidth={1.2} strokeDasharray="2 4" opacity={0.35} />
      {/* Posición de progreso (altura del cohete) */}
      <motion.g
        animate={{ y: festejar ? -80 : y }}
        transition={festejar ? { duration: 1.2, ease: "easeIn" } : { duration: 0.7, ease: EASE_SUAVE }}
      >
        {/* Vaivén suave */}
        <motion.g
          animate={festejar ? undefined : { y: [0, -2.5, 0] }}
          transition={festejar ? undefined : { duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
        >
          {/* El cohete se dibuja grande: escala 1.35 sobre las coords locales */}
          <g transform="scale(1.35)">
            {/* llama (unida a la base del cohete) */}
            <motion.path
              d="M-5 16 Q0 28 5 16 Q0 19 -5 16 Z"
              fill="var(--f-alerta)"
              style={{ transformBox: "fill-box", transformOrigin: "50% 0%" }}
              animate={{ opacity: [0.7, 1, 0.7], scaleY: [1, 1.45, 1] }}
              transition={{ duration: 0.55, repeat: Infinity, ease: "easeInOut" }}
            />
            {/* aletas */}
            <path d="M-11 1 L-20 14 L-11 14 Z" fill="var(--f-acento)" opacity={0.9} />
            <path d="M11 1 L20 14 L11 14 Z" fill="var(--f-acento)" opacity={0.9} />
            {/* cuerpo */}
            <path d="M0 -28 Q12.5 -14 12.5 3 Q12.5 16 0 16 Q-12.5 16 -12.5 3 Q-12.5 -14 0 -28 Z" fill="var(--f-bg2)" stroke="var(--f-acento)" strokeWidth={2.2} />
            {/* ventana */}
            <circle cx={0} cy={-6} r={6.5} fill="var(--f-acento)" opacity={0.25} stroke="var(--f-acento)" strokeWidth={1.8} />
            <circle cx={-2} cy={-8} r={1.7} fill="var(--f-tinta)" opacity={0.35} />
          </g>
        </motion.g>
      </motion.g>
      {/* Aro de llegada */}
      {(festejar || listo) && (
        <motion.circle
          cx={79}
          cy={15}
          r={14.5}
          fill="none"
          stroke="var(--f-ingreso)"
          strokeWidth={1.5}
          style={CENTRO}
          animate={{ scale: [1, 1.8], opacity: [0.8, 0] }}
          transition={{ duration: 1.4, repeat: Infinity, ease: "easeOut" }}
        />
      )}
    </svg>
  );
}

/** Frasco que se llena con olas según el pct. */
function VisualFrasco({ pct, tamano, festejar }: { pct: number; tamano: number; festejar?: boolean }) {
  const progreso = Math.max(0, Math.min(100, pct));
  const h = (progreso / 100) * 64; // altura del líquido (fondo del frasco en y=90)
  const idClip = useMemo(() => `clip-frasco-${Math.random().toString(36).slice(2, 8)}`, []);
  const forma = "M22 28 Q22 22 28 22 L72 22 Q78 22 78 28 L78 80 Q78 90 68 90 L32 90 Q22 90 22 80 Z";
  return (
    <svg viewBox="0 0 100 100" width={tamano} height={tamano} aria-hidden focusable="false">
      <defs>
        <clipPath id={idClip}>
          <path d={forma} />
        </clipPath>
      </defs>
      {/* líquido con olas */}
      <g clipPath={`url(#${idClip})`}>
        {/* nivel del líquido: sube con el pct (superficie de la ola en y≈6) */}
        <motion.g animate={{ y: 84 - h }} transition={{ duration: 0.8, ease: EASE_SUAVE }}>
          {/* ola trasera */}
          <motion.path
            d="M0 6 Q12.5 0 25 6 T50 6 T75 6 T100 6 L100 100 L0 100 Z"
            fill="var(--f-acento)"
            opacity={0.45}
            animate={{ x: [0, -50] }}
            transition={{ duration: 3.2, repeat: Infinity, ease: "linear" }}
          />
          {/* ola frontal */}
          <motion.path
            d="M0 10 Q12.5 4 25 10 T50 10 T75 10 T100 10 L100 100 L0 100 Z"
            fill="var(--f-acento)"
            opacity={0.85}
            animate={{ x: [-50, 0] }}
            transition={{ duration: 2.4, repeat: Infinity, ease: "linear" }}
          />
        </motion.g>
        {/* burbujas */}
        {progreso > 10 &&
          [
            { x: 40, r: 2.3, d: 2.8 },
            { x: 57, r: 1.6, d: 3.6 },
            { x: 49, r: 1.2, d: 2.2 },
          ].map((b, i) => (
            <motion.circle
              key={i}
              cx={b.x}
              cy={86}
              r={b.r}
              fill="var(--f-bg2)"
              animate={{ y: [0, -52], opacity: [0, 0.6, 0] }}
              transition={{ duration: b.d, repeat: Infinity, ease: "easeIn", delay: i * 0.7 }}
            />
          ))}
      </g>
      {/* contorno del frasco */}
      <path d={forma} fill="none" stroke="var(--f-acento)" strokeWidth={2.6} strokeLinejoin="round" />
      {/* tapa */}
      <rect x={25} y={11} width={50} height={8} rx={4} fill="var(--f-acento)" opacity={0.85} />
      {/* marcas de nivel */}
      {[25, 50, 75].map((m) => (
        <line
          key={m}
          x1={81}
          x2={86}
          y1={90 - (m / 100) * 64}
          y2={90 - (m / 100) * 64}
          stroke="var(--f-tinta2)"
          strokeWidth={1.5}
          opacity={0.5}
        />
      ))}
      {/* gotas que saltan al 100 % */}
      {(festejar || progreso >= 100) &&
        [
          { x: 38, d: 0 },
          { x: 50, d: 0.35 },
          { x: 62, d: 0.7 },
        ].map((g, i) => (
          <motion.circle
            key={i}
            cx={g.x}
            cy={16}
            r={2.4}
            fill="var(--f-acento)"
            animate={{ y: [0, -9], opacity: [0.9, 0] }}
            transition={{ duration: 1.1, repeat: Infinity, delay: g.d, ease: "easeOut" }}
          />
        ))}
    </svg>
  );
}

/** Pila de monedas que crece con el pct. */
function VisualMonedas({ pct, tamano, festejar }: { pct: number; tamano: number; festejar?: boolean }) {
  const progreso = Math.max(0, Math.min(100, pct));
  const nMonedas = Math.max(1, Math.round((progreso / 100) * 9));
  const listo = progreso >= 100;
  return (
    <svg viewBox="0 0 100 100" width={tamano} height={tamano} aria-hidden focusable="false">
      {/* moneda cayendo (mientras falte) */}
      {!listo && !festejar && (
        <motion.g animate={{ y: [0, 58], opacity: [0, 1, 1, 0] }} transition={{ duration: 2.2, repeat: Infinity, ease: "easeIn" }}>
          <ellipse cx={50} cy={16} rx={20} ry={6} fill="var(--f-ingreso)" opacity={0.9} stroke="var(--f-tinta)" strokeOpacity={0.25} strokeWidth={1} />
          <text x={50} y={19} textAnchor="middle" fontSize={9} fontWeight="bold" fill="var(--f-bg2)">
            $
          </text>
        </motion.g>
      )}
      {/* pila */}
      {Array.from({ length: nMonedas }).map((_, i) => {
        const y = 86 - i * 8.5;
        return (
          <motion.g
            key={i}
            initial={{ y: 16, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ type: "spring", stiffness: 260, damping: 18, delay: i * 0.04 }}
          >
            <ellipse cx={50} cy={y} rx={25} ry={6.5} fill="var(--f-ingreso)" opacity={i % 2 === 0 ? 0.95 : 0.8} stroke="var(--f-tinta)" strokeOpacity={0.25} strokeWidth={1} />
            <ellipse cx={50} cy={y - 2} rx={25} ry={6.5} fill="var(--f-ingreso)" opacity={0.55} />
            <text x={50} y={y + 2.5} textAnchor="middle" fontSize={9} fontWeight="bold" fill="var(--f-bg2)" opacity={0.9}>
              $
            </text>
          </motion.g>
        );
      })}
      {/* destello en la cima */}
      {(listo || festejar) && (
        <motion.path
          d="M50 6 l2.6 6.4 6.4 2.6 -6.4 2.6 -2.6 6.4 -2.6 -6.4 -6.4 -2.6 6.4 -2.6 Z"
          fill="var(--f-alerta)"
          style={CENTRO}
          animate={{ scale: [1, 1.35, 1], opacity: [0.7, 1, 0.7], rotate: [0, 25, 0] }}
          transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
        />
      )}
    </svg>
  );
}

/** Planta que crece con el pct y florece al 100 %. */
function VisualPlanta({ pct, tamano, festejar }: { pct: number; tamano: number; festejar?: boolean }) {
  const progreso = Math.max(0, Math.min(100, pct));
  const listo = progreso >= 100;
  const altoTallo = 10 + (progreso / 100) * 46;
  const hojas = [20, 40, 60, 80].filter((u) => progreso >= u);
  const punta = 80 - altoTallo;
  return (
    <svg viewBox="0 0 100 100" width={tamano} height={tamano} aria-hidden focusable="false">
      {/* tierra */}
      <ellipse cx={50} cy={93} rx={30} ry={4.5} fill="var(--f-fondo-embed)" />
      {[38, 50, 62].map((x, i) => (
        <motion.circle
          key={x}
          cx={x}
          cy={90}
          r={1.3}
          fill="var(--f-tinta2)"
          animate={{ opacity: [0.2, 0.6, 0.2] }}
          transition={{ duration: 2.5 + i, repeat: Infinity }}
        />
      ))}
      {/* planta (se mece) */}
      <motion.g
        style={{ ...CENTRO, transformOrigin: "50% 100%" }}
        animate={{ rotate: [0, 1.8, -1.8, 0] }}
        transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }}
      >
        {/* tallo */}
        <line x1={50} y1={80} x2={50} y2={punta} stroke="var(--f-ingreso)" strokeWidth={3.5} strokeLinecap="round" />
        {/* hojas */}
        {hojas.map((u, i) => {
          const lado = i % 2 === 0 ? -1 : 1;
          const y = 80 - (u / 100) * 50;
          return (
            <motion.path
              key={u}
              d={`M50 ${y} Q${50 + lado * 20} ${y - 6} ${50 + lado * 24} ${y + 4} Q${50 + lado * 11} ${y + 8} 50 ${y + 5} Z`}
              fill="var(--f-ingreso)"
              opacity={0.85}
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 220, damping: 15 }}
              style={{ transformBox: "fill-box", transformOrigin: lado === 1 ? "left center" : "right center" }}
            />
          );
        })}
        {/* flor al 100 % */}
        {(listo || festejar) && (
          <g>
            {[0, 72, 144, 216, 288].map((ang) => {
              const rad = (ang * Math.PI) / 180;
              const px = 50 + 9 * Math.cos(rad);
              const py = punta - 7 + 9 * Math.sin(rad);
              return (
                <motion.ellipse
                  key={ang}
                  cx={px}
                  cy={py}
                  rx={6}
                  ry={3.6}
                  fill="var(--f-acento)"
                  transform={`rotate(${ang} ${px} ${py})`}
                  animate={{ opacity: [0.6, 1, 0.6] }}
                  transition={{ duration: 2, repeat: Infinity, delay: ang / 400 }}
                />
              );
            })}
            <motion.circle
              cx={50}
              cy={punta - 7}
              r={5}
              fill="var(--f-alerta)"
              style={CENTRO}
              animate={{ scale: [1, 1.15, 1] }}
              transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
            />
          </g>
        )}
        {/* brote mientras crece */}
        {!listo && !festejar && progreso > 0 && (
          <motion.ellipse
            cx={50}
            cy={punta - 3}
            rx={4}
            ry={3}
            fill="var(--f-ingreso)"
            style={CENTRO}
            animate={{ scale: [1, 1.15, 1] }}
            transition={{ duration: 2.2, repeat: Infinity }}
          />
        )}
      </motion.g>
      {/* maceta (delante del tallo) */}
      <path d="M33 82 L67 82 L63 96 Q50 99 37 96 Z" fill="var(--f-acento)" opacity={0.3} stroke="var(--f-acento)" strokeWidth={2.2} strokeLinejoin="round" />
    </svg>
  );
}

// ── Partículas de celebración (diseños 4-7) ─────────────────────────

function Particulas() {
  const particulas = useMemo(
    () =>
      Array.from({ length: 14 }).map((_, i) => {
        const ang = (i / 14) * Math.PI * 2 + Math.random() * 0.5;
        const dist = 34 + Math.random() * 22;
        const colores = ["var(--f-acento)", "var(--f-ingreso)", "var(--f-alerta)"];
        return {
          x: Math.cos(ang) * dist,
          y: Math.sin(ang) * dist,
          color: colores[i % 3],
          tam: 3 + Math.random() * 3.5,
          d: 0.9 + Math.random() * 0.7,
        };
      }),
    []
  );
  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden>
      {particulas.map((p, i) => (
        <motion.span
          key={i}
          className="absolute rounded-full"
          style={{ width: p.tam, height: p.tam, background: p.color }}
          initial={{ x: 0, y: 0, opacity: 0, scale: 0.4 }}
          animate={{ x: p.x, y: p.y, opacity: [0, 1, 0], scale: [0.4, 1, 0.7] }}
          transition={{ duration: p.d, repeat: 2, repeatDelay: 0.35, ease: "easeOut" }}
        />
      ))}
    </div>
  );
}

// ── Visuales Lottie (1-3) y estático (0) ────────────────────────────

/** Cerdito estático: para anim=0 y para reduced-motion. */
function IconoMeta({ tamano = 56 }: { tamano?: number }) {
  return (
    <span
      aria-hidden
      className="flex shrink-0 items-center justify-center rounded-full"
      style={{ width: tamano, height: tamano, background: "var(--f-fondo-embed)", color: "var(--f-acento)" }}
    >
      <PiggyBank style={{ width: tamano * 0.55, height: tamano * 0.55 }} strokeWidth={1.75} />
    </span>
  );
}

/** Mini Lottie del estado «ahorrando» (en vivo, en loop). */
function MiniAhorro({ anim, tamano = 56 }: { anim: 1 | 2 | 3; tamano?: number }) {
  const data = useLottieData(`ahorrando-${anim}`);
  if (!data) {
    return (
      <span
        aria-hidden
        className="block shrink-0 animate-pulse rounded-full"
        style={{ width: tamano, height: tamano, background: "var(--f-fondo-embed)" }}
      />
    );
  }
  return <Lottie src={data} loop autoplay style={{ width: tamano, height: tamano }} aria-hidden />;
}

/** Lottie de meta cumplida: grande, se reproduce una sola vez. */
function LottieMetaCumplida({
  anim,
  tamano = 150,
  alTerminar,
}: {
  anim: 1 | 2 | 3;
  tamano?: number;
  alTerminar?: () => void;
}) {
  const data = useLottieData(`meta-${anim}`);
  if (!data) {
    return (
      <span
        aria-hidden
        className="block animate-pulse rounded-full"
        style={{ width: tamano, height: tamano, background: "var(--f-fondo-embed)" }}
      />
    );
  }
  return (
    <Lottie
      src={data}
      loop={false}
      autoplay
      subscriptions={alTerminar ? { complete: alTerminar } : undefined}
      style={{ width: tamano, height: tamano }}
    />
  );
}

// ── Puntos de entrada ───────────────────────────────────────────────

/** Visual «ahorrando» de la meta: Lottie (1-3), SVG (4-7) o estático (0). */
export function AnimMetaVisual({
  anim,
  pct = 40,
  tamano = 96,
  className,
}: {
  anim: AnimMeta;
  /** Progreso 0-100: sube el cohete, llena el frasco, apila monedas, crece la planta. */
  pct?: number;
  tamano?: number;
  className?: string;
}) {
  const sinAnim = useSinAnimaciones();
  if (anim === 0 || sinAnim) return <IconoMeta tamano={tamano} />;
  if (anim === 1 || anim === 2 || anim === 3) return <MiniAhorro anim={anim} tamano={tamano} />;
  const Visual = ({ 4: VisualCohete, 5: VisualFrasco, 6: VisualMonedas, 7: VisualPlanta })[anim];
  return (
    <span className={cn("relative block shrink-0", className)} style={{ width: tamano, height: tamano }}>
      <Visual pct={pct} tamano={tamano} />
    </span>
  );
}

/** Celebración al completar: Lottie (1-3) o SVG con partículas (4-7). */
export function CelebracionMeta({
  anim,
  tamano = 160,
  alTerminar,
}: {
  anim: Exclude<AnimMeta, 0>;
  tamano?: number;
  alTerminar?: () => void;
}) {
  useEffect(() => {
    if (anim < 4 || !alTerminar) return;
    const t = setTimeout(alTerminar, 3400);
    return () => clearTimeout(t);
  }, [anim, alTerminar]);

  if (anim === 1 || anim === 2 || anim === 3) {
    return <LottieMetaCumplida anim={anim} tamano={tamano} alTerminar={alTerminar} />;
  }
  return (
    <span className="relative block" style={{ width: tamano, height: tamano }} aria-hidden>
      {anim === 4 && <VisualCohete pct={100} tamano={tamano} festejar />}
      {anim === 5 && <VisualFrasco pct={100} tamano={tamano} festejar />}
      {anim === 6 && <VisualMonedas pct={100} tamano={tamano} festejar />}
      {anim === 7 && <VisualPlanta pct={100} tamano={tamano} festejar />}
      <Particulas />
    </span>
  );
}
