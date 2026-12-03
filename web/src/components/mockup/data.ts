// ─────────────────────────────────────────────────────────────────────────────
// Datos de ejemplo del mockup «Cristal Océano Profundo».
// Todo es estático y determinista (sin Math.random ni Date.now) para que el
// servidor y el cliente rendericen exactamente lo mismo.
// ─────────────────────────────────────────────────────────────────────────────

export const FECHA_HOY = "Martes, 11 de febrero";

/** Formatea un número como COP con punto de miles: $ 1.234.567 */
export function cop(n: number): string {
  const abs = Math.round(Math.abs(n)).toString();
  return "$ " + abs.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/** Igual que cop() pero con signo: +$ 2.850.000 / −$ 184.300 */
export function copSigno(n: number): string {
  return (n >= 0 ? "+" : "\u2212") + " " + cop(n);
}

// ── Cuentas ──────────────────────────────────────────────────────────────────

export const CUENTAS: { nombre: string; saldo: number; icono: string }[] = [
  { nombre: "Efectivo", saldo: 320000, icono: "efectivo" },
  { nombre: "Nequi", saldo: 1850000, icono: "celular" },
  { nombre: "Daviplata", saldo: 780000, icono: "celular" },
  { nombre: "Banco", saldo: 1873900, icono: "banco" },
];

// ── Movimientos recientes ────────────────────────────────────────────────────

export const MOVIMIENTOS: {
  nombre: string;
  monto: number;
  categoria: string;
  cuenta: string;
  fecha: string;
  icono: string;
}[] = [
  { nombre: "Salario febrero", monto: 2850000, categoria: "Salario", cuenta: "Nequi", fecha: "1 feb", icono: "salario" },
  { nombre: "Mercado Éxito", monto: -184300, categoria: "Mercado", cuenta: "Efectivo", fecha: "8 feb", icono: "mercado" },
  { nombre: "Domicilio Rappi", monto: -42800, categoria: "Restaurantes", cuenta: "Nequi", fecha: "10 feb", icono: "domicilio" },
  { nombre: "Transporte Uber", monto: -23500, categoria: "Transporte", cuenta: "Daviplata", fecha: "11 feb", icono: "transporte" },
  { nombre: "Cuota gimnasio", monto: -95000, categoria: "Salud", cuenta: "Banco", fecha: "5 feb", icono: "gimnasio" },
  { nombre: "Abono meta Portátil", monto: -300000, categoria: "Transferencia", cuenta: "Banco", fecha: "9 feb", icono: "meta" },
];

// ── Mapa de calor: 12 semanas × 7 días (lunes 25 nov 2024 → martes 11 feb 2025)

export type CeldaCalor = { etiqueta: string; monto: number; futuro: boolean };

const DIAS_CORTOS = ["lun", "mar", "mié", "jue", "vie", "sáb", "dom"];
export const MESES_CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/** Pseudo-aleatorio determinista (mismo resultado en servidor y cliente). */
function hash(i: number): number {
  const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function montoCelda(col: number, fila: number): number {
  const h = hash(col * 7 + fila + 7);
  if (h < 0.34) return 0; // día sin gastos
  const h2 = hash(col * 31 + fila * 17 + 3);
  let monto = 6000 + h2 * 68000;
  if (fila >= 5) monto *= 1.55; // fines de semana se gasta más
  return Math.round(monto / 100) * 100;
}

export const SEMANAS_CALOR: CeldaCalor[][] = (() => {
  const semanas: CeldaCalor[][] = [];
  for (let col = 0; col < 12; col++) {
    const semana: CeldaCalor[] = [];
    for (let fila = 0; fila < 7; fila++) {
      const fecha = new Date(2024, 10, 25 + col * 7 + fila);
      const etiqueta = `${DIAS_CORTOS[fila]} ${fecha.getDate()} ${MESES_CORTOS[fecha.getMonth()]}`;
      const futuro = col === 11 && fila > 1; // después del martes 11 feb
      let monto = futuro ? 0 : montoCelda(col, fila);
      if (col === 11 && fila === 1) monto = 31200; // hoy: gasto real del día
      if (col === 11 && fila === 0) monto = 18600; // lunes 10 feb
      semana.push({ etiqueta, monto, futuro });
    }
    semanas.push(semana);
  }
  return semanas;
})();

/** Etiquetas de mes sobre las columnas del mapa grande. */
export const ETIQUETAS_MESES_CALOR: { col: number; label: string }[] = (() => {
  const out: { col: number; label: string }[] = [];
  let prev = -1;
  for (let col = 0; col < 12; col++) {
    const d = new Date(2024, 10, 25 + col * 7);
    if (d.getMonth() !== prev) {
      out.push({ col, label: MESES_CORTOS[d.getMonth()] });
      prev = d.getMonth();
    }
  }
  return out;
})();

/** Intensidad de gasto: 0 = sin gasto, 4 = el más alto. */
export function nivelCalor(monto: number): number {
  if (monto <= 0) return 0;
  if (monto < 25000) return 1;
  if (monto < 45000) return 2;
  if (monto < 68000) return 3;
  return 4;
}

export const NIVELES_CALOR = [
  "bg-white/[0.05]",
  "bg-cyan-900/90",
  "bg-cyan-700/80",
  "bg-cyan-500/80",
  "bg-cyan-400",
];

export const LETRAS_DIAS = ["L", "M", "X", "J", "V", "S", "D"];

// ── Gasto por día de la semana (promedio 36.800) ─────────────────────────────

export const GASTO_POR_DIA = [
  { d: "Lun", v: 44100 },
  { d: "Mar", v: 31200 }, // hoy
  { d: "Mié", v: 26800 },
  { d: "Jue", v: 35700 },
  { d: "Vie", v: 50300 },
  { d: "Sáb", v: 54200 },
  { d: "Dom", v: 15300 },
];

export const PROMEDIO_DIA = 36800;

// ── Cascada del mes ──────────────────────────────────────────────────────────

export const CASCADA: { name: string; base: number; valor: number; tipo: "pos" | "neg" | "fin"; etiqueta: string }[] = [
  { name: "Salario", base: 0, valor: 2850000, tipo: "pos", etiqueta: "+$ 2.850.000" },
  { name: "Gastos", base: 1745500, valor: 1104500, tipo: "neg", etiqueta: "\u2212$ 1.104.500" },
  { name: "Ahorro", base: 1445500, valor: 300000, tipo: "neg", etiqueta: "\u2212$ 300.000" },
  { name: "Saldo final", base: 0, valor: 1445500, tipo: "fin", etiqueta: "$ 1.445.500" },
];

// ── Gasto vs presupuesto por categoría ────────────────────────────────────────

export const PRESUPUESTO_CATEGORIAS = [
  { nombre: "Mercado", gasto: 184300, tope: 300000 },
  { nombre: "Restaurantes", gasto: 128000, tope: 150000 },
  { nombre: "Transporte", gasto: 96000, tope: 120000 },
  { nombre: "Suscripciones", gasto: 45000, tope: 50000 },
];

// ── Patrimonio en el tiempo (6 meses) ────────────────────────────────────────

export const PATRIMONIO_6M = [
  { m: "sep", v: 3910000 },
  { m: "oct", v: 4060000 },
  { m: "nov", v: 4310000 },
  { m: "dic", v: 4480000 },
  { m: "ene", v: 4725000 },
  { m: "feb", v: 4823900 },
];

// ── Mes contra mes + proyección (gasto acumulado) ────────────────────────────

export const SERIE_MES: { dia: number; ene: number; feb?: number; proy?: number }[] = (() => {
  const filas: { dia: number; ene: number; feb?: number; proy?: number }[] = [];
  const wig = (d: number) => 0.94 + 0.12 * hash(d + 41);
  for (let dia = 1; dia <= 28; dia++) {
    const ene =
      dia === 28
        ? 1280000
        : Math.round((1386000 * Math.pow(dia / 31, 0.9) * wig(dia)) / 100) * 100;
    const fila: { dia: number; ene: number; feb?: number; proy?: number } = { dia, ene };
    if (dia <= 11) {
      fila.feb =
        dia === 11
          ? 1104500
          : Math.round((1104500 * Math.pow(dia / 11, 1.06) * wig(dia + 7)) / 100) * 100;
    }
    if (dia >= 11) {
      fila.proy =
        dia === 11
          ? 1104500
          : dia === 28
            ? 2400000
            : Math.round((1104500 + 1295500 * Math.pow((dia - 11) / 17, 0.85)) / 100) * 100;
    }
    filas.push(fila);
  }
  return filas;
})();
