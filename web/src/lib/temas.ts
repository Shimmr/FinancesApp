// Sistema de temas: 22 temas coherentes + constructor personalizado.
// Los tokens se aplican como variables CSS en el wrapper raíz de la app.

import type { ConstructorTema, FuenteId } from "./tipos";

export type { FuenteId };

export interface TokensTema {
  bg: string;
  bg2: string;
  superficie: string;
  borde: string;
  tinta: string;
  tinta2: string;
  acento: string;
  acentoSuave: string; // rgba para resplandores
  ingreso: string;
  gasto: string;
  alerta: string;
  radio: number;
  cristal: number;
  densidad: "compacta" | "aireada";
  fuente: FuenteId;
  /** Intensidad de los resplandores 0–1 (0.7 por defecto). */
  resplandor?: number;
  claro?: boolean;
}

export interface Tema {
  id: string;
  nombre: string;
  tokens: TokensTema;
}

const T = (t: TokensTema): TokensTema => t;

export const TEMAS: Tema[] = [
  {
    id: "oceano",
    nombre: "Cristal Océano Profundo",
    tokens: T({
      bg: "#04070c",
      bg2: "#050a12",
      superficie: "#0a121c",
      borde: "rgba(148, 200, 232, 0.12)",
      tinta: "#e7f1f7",
      tinta2: "#8fa6b5",
      acento: "#22d3ee",
      acentoSuave: "rgba(8, 145, 178, 0.22)",
      ingreso: "#34d399",
      gasto: "#fb7185",
      alerta: "#fbbf24",
      radio: 18,
      cristal: 0.72,
      densidad: "aireada",
      fuente: "baloo",
    }),
  },
  {
    id: "nocturno",
    nombre: "Nocturno",
    tokens: T({
      bg: "#08060d",
      bg2: "#0e0a16",
      superficie: "#141020",
      borde: "rgba(167, 139, 250, 0.14)",
      tinta: "#ece9f6",
      tinta2: "#9b94b3",
      acento: "#b197fc",
      acentoSuave: "rgba(177, 151, 140, 0.16)",
      ingreso: "#4ade80",
      gasto: "#f87171",
      alerta: "#fbbf24",
      radio: 14,
      cristal: 0.6,
      densidad: "aireada",
      fuente: "baloo",
    }),
  },
  {
    id: "bosque",
    nombre: "Bosque",
    tokens: T({
      bg: "#06110b",
      bg2: "#08170f",
      superficie: "#0c2015",
      borde: "rgba(134, 239, 172, 0.12)",
      tinta: "#e9f5ec",
      tinta2: "#93ab9c",
      acento: "#4ade80",
      acentoSuave: "rgba(22, 163, 74, 0.18)",
      ingreso: "#a3e635",
      gasto: "#fb7185",
      alerta: "#fbbf24",
      radio: 16,
      cristal: 0.65,
      densidad: "aireada",
      fuente: "baloo",
    }),
  },
  {
    id: "oceano-azul",
    nombre: "Océano",
    tokens: T({
      bg: "#030f1a",
      bg2: "#051523",
      superficie: "#0a1e30",
      borde: "rgba(56, 189, 248, 0.14)",
      tinta: "#e5f2fb",
      tinta2: "#89a4b8",
      acento: "#38bdf8",
      acentoSuave: "rgba(2, 132, 199, 0.2)",
      ingreso: "#2dd4bf",
      gasto: "#fb7185",
      alerta: "#fbbf24",
      radio: 18,
      cristal: 0.75,
      densidad: "aireada",
      fuente: "baloo",
    }),
  },
  {
    id: "atardecer",
    nombre: "Atardecer",
    tokens: T({
      bg: "#170a0d",
      bg2: "#1f0d10",
      superficie: "#27100f",
      borde: "rgba(251, 146, 60, 0.14)",
      tinta: "#f8ede8",
      tinta2: "#b08b80",
      acento: "#fb923c",
      acentoSuave: "rgba(234, 88, 12, 0.2)",
      ingreso: "#34d399",
      gasto: "#f87171",
      alerta: "#fbbf24",
      radio: 20,
      cristal: 0.7,
      densidad: "aireada",
      fuente: "baloo",
    }),
  },
  {
    id: "lavanda",
    nombre: "Lavanda",
    tokens: T({
      bg: "#0f0d19",
      bg2: "#141024",
      superficie: "#1a1530",
      borde: "rgba(196, 181, 253, 0.14)",
      tinta: "#f0edf9",
      tinta2: "#a29bbd",
      acento: "#c4b5fd",
      acentoSuave: "rgba(139, 92, 246, 0.18)",
      ingreso: "#34d399",
      gasto: "#fb7185",
      alerta: "#fbbf24",
      radio: 18,
      cristal: 0.68,
      densidad: "aireada",
      fuente: "baloo",
    }),
  },
  {
    id: "rosa",
    nombre: "Rosa",
    tokens: T({
      bg: "#150a12",
      bg2: "#1c0e18",
      superficie: "#241020",
      borde: "rgba(249, 168, 212, 0.14)",
      tinta: "#f9ecf4",
      tinta2: "#b18ba1",
      acento: "#f9a8d4",
      acentoSuave: "rgba(219, 39, 119, 0.18)",
      ingreso: "#34d399",
      gasto: "#fb7185",
      alerta: "#fbbf24",
      radio: 22,
      cristal: 0.72,
      densidad: "aireada",
      fuente: "baloo",
    }),
  },
  {
    id: "grafito",
    nombre: "Grafito",
    tokens: T({
      bg: "#0b0c0e",
      bg2: "#101114",
      superficie: "#16181c",
      borde: "rgba(148, 163, 184, 0.12)",
      tinta: "#edf0f3",
      tinta2: "#8d97a3",
      acento: "#cbd5e1",
      acentoSuave: "rgba(100, 116, 139, 0.16)",
      ingreso: "#34d399",
      gasto: "#fb7185",
      alerta: "#fbbf24",
      radio: 12,
      cristal: 0.4,
      densidad: "compacta",
      fuente: "nunito",
    }),
  },
  {
    id: "menta",
    nombre: "Menta Polar",
    tokens: T({
      bg: "#061110",
      bg2: "#091917",
      superficie: "#0d2320",
      borde: "rgba(94, 234, 212, 0.13)",
      tinta: "#e8f7f4",
      tinta2: "#89aaa3",
      acento: "#5eead4",
      acentoSuave: "rgba(13, 148, 136, 0.2)",
      ingreso: "#34d399",
      gasto: "#fb7185",
      alerta: "#fbbf24",
      radio: 20,
      cristal: 0.7,
      densidad: "aireada",
      fuente: "quicksand",
    }),
  },
  {
    id: "ambar",
    nombre: "Ámbar Volcán",
    tokens: T({
      bg: "#130802",
      bg2: "#190b03",
      superficie: "#211004",
      borde: "rgba(251, 191, 36, 0.14)",
      tinta: "#f9f0e2",
      tinta2: "#b39469",
      acento: "#fbbf24",
      acentoSuave: "rgba(234, 88, 12, 0.2)",
      ingreso: "#a3e635",
      gasto: "#f87171",
      alerta: "#fb923c",
      radio: 18,
      cristal: 0.68,
      densidad: "aireada",
      fuente: "baloo",
    }),
  },
  {
    id: "cerezo",
    nombre: "Cerezo Nocturno",
    tokens: T({
      bg: "#150811",
      bg2: "#1c0b17",
      superficie: "#260e1e",
      borde: "rgba(244, 114, 182, 0.14)",
      tinta: "#f9eaf3",
      tinta2: "#b4899f",
      acento: "#f472b6",
      acentoSuave: "rgba(190, 24, 93, 0.18)",
      ingreso: "#34d399",
      gasto: "#fb7185",
      alerta: "#fbbf24",
      radio: 20,
      cristal: 0.7,
      densidad: "aireada",
      fuente: "baloo",
    }),
  },
  {
    id: "selva",
    nombre: "Selva Esmeralda",
    tokens: T({
      bg: "#04130c",
      bg2: "#061a10",
      superficie: "#092315",
      borde: "rgba(52, 211, 153, 0.13)",
      tinta: "#e8f6ee",
      tinta2: "#86a795",
      acento: "#34d399",
      acentoSuave: "rgba(5, 150, 105, 0.2)",
      ingreso: "#a3e635",
      gasto: "#fb7185",
      alerta: "#fbbf24",
      radio: 16,
      cristal: 0.66,
      densidad: "aireada",
      fuente: "baloo",
    }),
  },
  {
    id: "coral",
    nombre: "Coral Profundo",
    tokens: T({
      bg: "#120a0a",
      bg2: "#180d0d",
      superficie: "#201010",
      borde: "rgba(251, 113, 133, 0.14)",
      tinta: "#f8ecec",
      tinta2: "#ab8484",
      acento: "#fb7185",
      acentoSuave: "rgba(190, 18, 60, 0.18)",
      ingreso: "#34d399",
      gasto: "#f87171",
      alerta: "#fbbf24",
      radio: 18,
      cristal: 0.68,
      densidad: "aireada",
      fuente: "baloo",
    }),
  },
  {
    id: "arena",
    nombre: "Arena Dorada",
    tokens: T({
      bg: "#f6ecda",
      bg2: "#f1e4cc",
      superficie: "#fffaf0",
      borde: "rgba(120, 83, 30, 0.14)",
      tinta: "#33270f",
      tinta2: "#7c6a4a",
      acento: "#d97706",
      acentoSuave: "rgba(217, 119, 6, 0.14)",
      ingreso: "#059669",
      gasto: "#e11d48",
      alerta: "#d97706",
      radio: 18,
      cristal: 0.8,
      densidad: "aireada",
      fuente: "baloo",
      claro: true,
    }),
  },
  {
    id: "cielo",
    nombre: "Cielo Bruma",
    tokens: T({
      bg: "#e8f0f6",
      bg2: "#dfeaf2",
      superficie: "#f7fbfd",
      borde: "rgba(15, 60, 90, 0.12)",
      tinta: "#15242f",
      tinta2: "#5a7181",
      acento: "#0891b2",
      acentoSuave: "rgba(8, 145, 178, 0.14)",
      ingreso: "#059669",
      gasto: "#e11d48",
      alerta: "#d97706",
      radio: 16,
      cristal: 0.85,
      densidad: "aireada",
      fuente: "nunito",
      claro: true,
    }),
  },
  {
    id: "tinta",
    nombre: "Tinta Violeta",
    tokens: T({
      bg: "#0a0714",
      bg2: "#0f0a1c",
      superficie: "#150e28",
      borde: "rgba(139, 92, 246, 0.15)",
      tinta: "#ece8f8",
      tinta2: "#9689b8",
      acento: "#8b5cf6",
      acentoSuave: "rgba(124, 58, 237, 0.18)",
      ingreso: "#34d399",
      gasto: "#fb7185",
      alerta: "#fbbf24",
      radio: 14,
      cristal: 0.62,
      densidad: "compacta",
      fuente: "nunito",
    }),
  },
  {
    id: "medianoche",
    nombre: "Medianoche Púrpura",
    tokens: T({
      bg: "#0c0714",
      bg2: "#120a1d",
      superficie: "#1a0f2c",
      borde: "rgba(168, 85, 247, 0.15)",
      tinta: "#efe9f9",
      tinta2: "#9d8bb8",
      acento: "#a855f7",
      acentoSuave: "rgba(147, 51, 234, 0.2)",
      ingreso: "#4ade80",
      gasto: "#fb7185",
      alerta: "#fbbf24",
      radio: 18,
      cristal: 0.7,
      densidad: "aireada",
      fuente: "baloo",
    }),
  },
  {
    id: "nordico",
    nombre: "Bosque Nórdico",
    tokens: T({
      bg: "#081210",
      bg2: "#0b1917",
      superficie: "#0f2220",
      borde: "rgba(45, 212, 191, 0.13)",
      tinta: "#e6f2ef",
      tinta2: "#86a39d",
      acento: "#2dd4bf",
      acentoSuave: "rgba(13, 148, 136, 0.18)",
      ingreso: "#a3e635",
      gasto: "#fb7185",
      alerta: "#fbbf24",
      radio: 14,
      cristal: 0.6,
      densidad: "compacta",
      fuente: "quicksand",
    }),
  },
  {
    id: "ciruela",
    nombre: "Ciruela",
    tokens: T({
      bg: "#140913",
      bg2: "#1a0c19",
      superficie: "#231022",
      borde: "rgba(232, 121, 249, 0.13)",
      tinta: "#f7eaf9",
      tinta2: "#a985a8",
      acento: "#e879f9",
      acentoSuave: "rgba(192, 38, 211, 0.16)",
      ingreso: "#34d399",
      gasto: "#fb7185",
      alerta: "#fbbf24",
      radio: 20,
      cristal: 0.66,
      densidad: "aireada",
      fuente: "baloo",
    }),
  },
  {
    id: "opalo",
    nombre: "Ópalo",
    tokens: T({
      bg: "#eef2f5",
      bg2: "#e6ecf1",
      superficie: "#fbfdfe",
      borde: "rgba(30, 70, 90, 0.11)",
      tinta: "#1c2b33",
      tinta2: "#5c7280",
      acento: "#14b8a6",
      acentoSuave: "rgba(20, 184, 166, 0.15)",
      ingreso: "#059669",
      gasto: "#e11d48",
      alerta: "#d97706",
      radio: 20,
      cristal: 0.85,
      densidad: "aireada",
      fuente: "quicksand",
      claro: true,
    }),
  },
  {
    id: "carbono",
    nombre: "Carbono Vivo",
    tokens: T({
      bg: "#08090a",
      bg2: "#0d0f10",
      superficie: "#121415",
      borde: "rgba(163, 230, 53, 0.13)",
      tinta: "#eff1ee",
      tinta2: "#8e978f",
      acento: "#a3e635",
      acentoSuave: "rgba(101, 163, 13, 0.16)",
      ingreso: "#34d399",
      gasto: "#fb7185",
      alerta: "#fbbf24",
      radio: 10,
      cristal: 0.35,
      densidad: "compacta",
      fuente: "nunito",
    }),
  },
  {
    id: "cafe",
    nombre: "Café Medianoche",
    tokens: T({
      bg: "#100a07",
      bg2: "#170f0a",
      superficie: "#1f140c",
      borde: "rgba(210, 166, 121, 0.14)",
      tinta: "#f5ede4",
      tinta2: "#a8917a",
      acento: "#d2a679",
      acentoSuave: "rgba(180, 130, 90, 0.16)",
      ingreso: "#34d399",
      gasto: "#fb7185",
      alerta: "#fbbf24",
      radio: 16,
      cristal: 0.6,
      densidad: "aireada",
      fuente: "baloo",
    }),
  },
];

export const TEMA_POR_DEFECTO = "oceano";
export const TEMA_PERSONALIZADO = "personalizado";

export function temaPorId(id: string): Tema | undefined {
  return TEMAS.find((t) => t.id === id);
}

// ── Constructor de tema ─────────────────────────────────────────────

export const CONSTRUCTOR_INICIAL: ConstructorTema = {
  fondo: "#04070c",
  acento: "#22d3ee",
  ingreso: "#34d399",
  gasto: "#fb7185",
  alerta: "#fbbf24",
  cristal: 0.7,
  radio: 18,
  densidad: "aireada",
  fuente: "baloo",
  resplandor: 0.7,
  tinte: 0.1,
};

function hexARgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  const n = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  return [
    parseInt(n.slice(0, 2), 16) || 0,
    parseInt(n.slice(2, 4), 16) || 0,
    parseInt(n.slice(4, 6), 16) || 0,
  ];
}

function rgbAHex(r: number, g: number, b: number): string {
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
  return `#${c(r)}${c(g)}${c(b)}`;
}

/** Mezcla dos hex (t = 0 → a, 1 → b). */
export function mezclar(a: string, b: string, t: number): string {
  const [r1, g1, b1] = hexARgb(a);
  const [r2, g2, b2] = hexARgb(b);
  return rgbAHex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
}

/** Mezcla hex con negro (amt 0–1). */
export function oscurecer(hex: string, amt: number): string {
  return mezclar(hex, "#000000", amt);
}

/** Mezcla hex con blanco (amt 0–1). */
export function aclarar(hex: string, amt: number): string {
  const [r, g, b] = hexARgb(hex);
  return rgbAHex(r + (255 - r) * amt, g + (255 - g) * amt, b + (255 - b) * amt);
}

/** Luminosidad relativa aproximada (para decidir tema claro/oscuro). */
export function esClaro(hex: string): boolean {
  const [r, g, b] = hexARgb(hex);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 > 0.55;
}

export function rgba(hex: string, alpha: number): string {
  const [r, g, b] = hexARgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** Luminosidad relativa WCAG (0–1). */
function luminancia(hex: string): number {
  const lin = hexARgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}

function ratioContraste(a: string, b: string): number {
  const la = luminancia(a);
  const lb = luminancia(b);
  const [may, men] = la >= lb ? [la, lb] : [lb, la];
  return (may + 0.05) / (men + 0.05);
}

/** Sube el contraste de un color contra el fondo hasta ser legible. */
export function ajustarContraste(hex: string, fondo: string, claro: boolean): string {
  let c = hex;
  for (let i = 0; i < 14 && ratioContraste(c, fondo) < 3; i++) {
    c = claro ? oscurecer(c, 0.1) : aclarar(c, 0.1);
  }
  return c;
}

/** Tokens derivados del constructor (en vivo, con armonía automática). */
export function tokensConstructor(c: ConstructorTema): TokensTema {
  const claro = esClaro(c.fondo);
  const tinte = Math.max(0, Math.min(0.5, c.tinte ?? 0.1));
  const resplandor = Math.max(0, Math.min(1, c.resplandor ?? 0.7));
  // El acento se ajusta solo para contrastar con el fondo elegido.
  const acento = ajustarContraste(c.acento, c.fondo, claro);
  // Superficie: vidrio tintado con el acento, no un gris lavado.
  const baseTinteada = mezclar(c.fondo, acento, claro ? tinte * 0.35 : tinte);
  return T({
    bg: c.fondo,
    bg2: claro ? aclarar(c.fondo, 0.05) : aclarar(baseTinteada, 0.14),
    superficie: claro ? aclarar(baseTinteada, 0.5) : aclarar(baseTinteada, 0.28),
    borde: claro
      ? rgba(mezclar(acento, "#000000", 0.25), 0.3)
      : rgba(mezclar(acento, "#ffffff", 0.45), 0.26),
    tinta: claro
      ? ajustarContraste(mezclar(c.fondo, acento, 0.5), c.fondo, true)
      : aclarar(mezclar(c.fondo, acento, 0.15), 0.94),
    tinta2: claro ? rgba("#1a2530", 0.68) : rgba("#eef2f6", 0.62),
    acento,
    acentoSuave: rgba(acento, 0.08 + resplandor * 0.16),
    ingreso: ajustarContraste(c.ingreso, c.fondo, claro),
    gasto: ajustarContraste(c.gasto, c.fondo, claro),
    alerta: ajustarContraste(c.alerta ?? "#fbbf24", c.fondo, claro),
    radio: c.radio,
    cristal: c.cristal,
    densidad: c.densidad,
    fuente: c.fuente,
    resplandor,
    claro,
  });
}

/** Punto de partida del constructor: el tema que se está usando, no uno fijo. */
export function constructorDesdeAjustes(temaId: string, custom?: ConstructorTema): ConstructorTema {
  if (temaId === TEMA_PERSONALIZADO && custom) return custom;
  const t = temaPorId(temaId)?.tokens ?? TEMAS[0].tokens;
  return {
    ...CONSTRUCTOR_INICIAL,
    fondo: t.bg,
    acento: t.acento,
    ingreso: t.ingreso,
    gasto: t.gasto,
    alerta: t.alerta,
    cristal: t.cristal,
    radio: t.radio,
    densidad: t.densidad,
    fuente: t.fuente,
    resplandor: t.resplandor ?? CONSTRUCTOR_INICIAL.resplandor,
  };
}

/** Tokens efectivos según ajustes (tema elegido o constructor guardado). */
export function tokensEfectivos(temaId: string, custom?: ConstructorTema): TokensTema {
  if (temaId === TEMA_PERSONALIZADO && custom) return tokensConstructor(custom);
  return temaPorId(temaId)?.tokens ?? TEMAS[0].tokens;
}

// ── Variables CSS ───────────────────────────────────────────────────

/** Familias por fuente (títulos y cuerpo). Exportado para las vistas previas. */
export const FUENTES: Record<FuenteId, { titulo: string; cuerpo: string }> = {
  baloo: { titulo: "var(--font-baloo), var(--font-nunito), sans-serif", cuerpo: "var(--font-nunito), sans-serif" },
  fredoka: { titulo: "var(--font-fredoka), var(--font-nunito), sans-serif", cuerpo: "var(--font-nunito), sans-serif" },
  comfortaa: { titulo: "var(--font-comfortaa), var(--font-nunito), sans-serif", cuerpo: "var(--font-nunito), sans-serif" },
  quicksand: { titulo: "var(--font-quicksand), var(--font-nunito), sans-serif", cuerpo: "var(--font-quicksand), var(--font-nunito), sans-serif" },
  nunito: { titulo: "var(--font-nunito), sans-serif", cuerpo: "var(--font-nunito), sans-serif" },
  lexend: { titulo: "var(--font-lexend), var(--font-nunito), sans-serif", cuerpo: "var(--font-lexend), var(--font-nunito), sans-serif" },
  poppins: { titulo: "var(--font-poppins), var(--font-nunito), sans-serif", cuerpo: "var(--font-poppins), var(--font-nunito), sans-serif" },
  sistema: { titulo: "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif", cuerpo: "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif" },
};

export function cssVars(t: TokensTema): Record<string, string> {
  const claro = !!t.claro;
  const cristalTarjeta = claro
    ? `rgba(255, 255, 255, ${(0.55 + t.cristal * 0.4).toFixed(3)})`
    : `rgba(255, 255, 255, ${(0.03 + t.cristal * 0.05).toFixed(3)})`;
  const cristalFuerte = claro
    ? `rgba(255, 255, 255, ${(0.72 + t.cristal * 0.28).toFixed(3)})`
    : `rgba(10, 14, 20, ${(0.3 + t.cristal * 0.35).toFixed(3)})`;
  return {
    "--f-bg": t.bg,
    "--f-bg2": t.bg2,
    "--f-superficie": t.superficie,
    "--f-borde": t.borde,
    "--f-tinta": t.tinta,
    "--f-tinta2": t.tinta2,
    "--f-acento": t.acento,
    "--f-acento-suave": t.acentoSuave,
    "--f-ingreso": t.ingreso,
    "--f-gasto": t.gasto,
    "--f-alerta": t.alerta,
    "--f-radio": `${t.radio}px`,
    "--f-cristal": String(t.cristal),
    "--f-densidad": t.densidad === "compacta" ? "12px" : "20px",
    "--f-fuente-titulo": FUENTES[t.fuente].titulo,
    "--f-fuente-cuerpo": FUENTES[t.fuente].cuerpo,
    "--f-cristal-tarjeta": cristalTarjeta,
    "--f-cristal-fuerte": cristalFuerte,
    "--f-tinta-suave": claro ? "rgba(255, 255, 255, 0.65)" : "rgba(238, 242, 246, 0.72)",
    "--f-fondo-embed": claro ? "rgba(20, 30, 40, 0.05)" : "rgba(255, 255, 255, 0.03)",
    "--f-chart-grid": claro ? "rgba(20, 30, 40, 0.08)" : "rgba(255, 255, 255, 0.06)",
    "--f-glow-op": String(Math.max(0, Math.min(1.2, t.resplandor ?? 0.7))),
  };
}
