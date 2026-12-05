// Semilla de datos demo realistas, RELATIVOS A LA FECHA REAL DE HOY.
// Determinista: PRNG mulberry32 con semilla fija (nada de Math.random en render).

import { addDays, subDays } from "date-fns";
import { isoHoy } from "./formato";
import type {
  Categoria,
  Cuenta,
  EstadoApp,
  Habito,
  HabitoLog,
  Meta,
  Movimiento,
  Presupuesto,
  Rutina,
} from "./tipos";

/** PRNG determinista (mulberry32). */
export function mulberry32(semilla: number) {
  let a = semilla >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Hash simple djb2 para deduplicar importaciones. */
export function hashMovimiento(fecha: string, descripcion: string, monto: number): string {
  const s = `${fecha}|${descripcion}|${monto}`;
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return `h${(h >>> 0).toString(36)}`;
}

let seq = 0;
const nid = (prefijo: string) => `${prefijo}-${(seq++).toString(36)}`;

function redondearA(n: number, paso: number) {
  return Math.round(n / paso) * paso;
}

/** Fecha del día `dia` hace `meses`, retrocediendo si cae en el futuro. */
function fechaDelDia(hoy: Date, meses: number, dia: number): Date {
  const d = new Date(hoy.getFullYear(), hoy.getMonth() - meses, Math.min(dia, 28));
  while (d.getTime() > hoy.getTime()) d.setMonth(d.getMonth() - 1);
  return d;
}

const CUENTAS: Cuenta[] = [
  { id: "efectivo", nombre: "Efectivo", tipo: "efectivo", saldoInicial: 0 },
  { id: "nequi", nombre: "Nequi", tipo: "banco", saldoInicial: 0 },
  { id: "daviplata", nombre: "Daviplata", tipo: "banco", saldoInicial: 0 },
  { id: "banco", nombre: "Banco", tipo: "banco", saldoInicial: 0 },
  { id: "tarjeta", nombre: "Tarjeta", tipo: "tarjeta", saldoInicial: 0 },
];

/** Saldos actuales objetivo de la demo. */
const SALDO_OBJETIVO: Record<string, number> = {
  efectivo: 320_000,
  nequi: 1_850_000,
  daviplata: 780_000,
  banco: 1_873_900,
  tarjeta: 0,
};

const CATEGORIAS: Categoria[] = [
  { id: "salario", nombre: "Salario", tipo: "ingreso", color: "#2e8b63" },
  { id: "extra", nombre: "Ingresos extra", tipo: "ingreso", color: "#4aa37c" },
  { id: "transferencias", nombre: "Transferencias propias", tipo: "transferencia", color: "#a0a7b4" },
  { id: "vivienda", nombre: "Vivienda", tipo: "gasto", color: "#4f6d9a" },
  { id: "servicios", nombre: "Servicios públicos", tipo: "gasto", color: "#d9a441" },
  { id: "mercado", nombre: "Mercado", tipo: "gasto", color: "#5a9a6b" },
  { id: "restaurantes", nombre: "Restaurantes y domicilios", tipo: "gasto", color: "#d1693f" },
  { id: "transporte", nombre: "Transporte", tipo: "gasto", color: "#3f9aa8" },
  { id: "salud", nombre: "Salud", tipo: "gasto", color: "#c2506b" },
  { id: "educacion", nombre: "Educación", tipo: "gasto", color: "#7a62b3" },
  { id: "entretenimiento", nombre: "Entretenimiento", tipo: "gasto", color: "#b8618f" },
  { id: "suscripciones", nombre: "Suscripciones", tipo: "gasto", color: "#8b7bc4" },
  { id: "ropa", nombre: "Ropa y compras", tipo: "gasto", color: "#c98a5a" },
  { id: "hogar", nombre: "Hogar", tipo: "gasto", color: "#8a7f5a" },
  { id: "ahorro", nombre: "Ahorro", tipo: "gasto", color: "#2fa78e" },
  { id: "otros", nombre: "Otros gastos", tipo: "gasto", color: "#9aa39d" },
];

const PRESUPUESTOS: Presupuesto[] = [
  { categoriaId: "mercado", monto: 600_000 },
  { categoriaId: "restaurantes", monto: 200_000 },
  { categoriaId: "transporte", monto: 150_000 },
  { categoriaId: "suscripciones", monto: 60_000 },
  { categoriaId: "salud", monto: 150_000 },
  { categoriaId: "entretenimiento", monto: 100_000 },
];

const HABITOS: Habito[] = [
  {
    id: "entrenar",
    nombre: "Entrenar",
    icono: "Dumbbell",
    tipo: "siono",
    dias: [true, false, true, false, true, false, false],
    hora: "18:30",
    color: "#22d3ee",
    mensaje: "La barra de dominadas se acerca: cada sesión empuja el suelo por ti.",
  },
  {
    id: "dormir",
    nombre: "Dormir 8 h",
    icono: "Moon",
    tipo: "siono",
    dias: [true, true, true, true, true, true, true],
    hora: "22:30",
    color: "#a78bfa",
    mensaje: "Dormir bien es el suplemento más barato y el más ignorado.",
  },
  {
    id: "merienda",
    nombre: "Merienda con proteína",
    icono: "Egg",
    tipo: "siono",
    dias: [true, false, true, false, true, false, false],
    color: "#fbbf24",
    mensaje: "El músculo se construye en la cocina; el entreno solo da la orden.",
  },
  {
    id: "leer",
    nombre: "Leer 20 min",
    icono: "BookOpen",
    tipo: "cantidad",
    objetivo: 20,
    unidad: "min",
    dias: [true, true, true, true, true, true, true],
    hora: "21:00",
    color: "#34d399",
    mensaje: "Veinte minutos al día son más de diez libros al año.",
  },
  {
    id: "pesar",
    nombre: "Pesar",
    icono: "Scale",
    tipo: "siono",
    dias: [false, false, false, false, false, false, true],
    hora: "08:00",
    color: "#f472b6",
    mensaje: "El peso es un dato, no un veredicto. Solo regístralo.",
  },
  {
    id: "estudiar",
    nombre: "Estudiar 45 min",
    icono: "Code2",
    tipo: "cantidad",
    objetivo: 45,
    unidad: "min",
    dias: [true, true, true, true, true, false, false],
    hora: "20:00",
    color: "#8b5cf6",
    mensaje: "45 minutos enfocados valen más que tres horas distraídas.",
  },
];

const RUTINA: Rutina = {
  dias: [true, false, true, false, true, false, false],
  hora: "18:30",
  progresionFlexiones: 1,
  bloques: [
    { id: "calentar", nombre: "Calentamiento", series: 1, reps: "5 min", nota: "Movilidad de hombros y caderas" },
    { id: "flexiones", nombre: "Flexiones", series: 4, reps: "8–12", nota: "Progresión: rodillas → inclinadas → completas" },
    { id: "remo", nombre: "Remo con mochila", series: 4, reps: "10", nota: "Apoyo: cama o tablas" },
    { id: "zancadas", nombre: "Zancadas", series: 4, reps: "10 por pierna" },
    { id: "plancha", nombre: "Plancha", series: 3, reps: "40 s" },
  ],
  nota: "Dominadas: test cuando tenga barra",
};

const DESCS_UBER = [
  "Uber · a la oficina",
  "Uber · del gimnasio",
  "Bus alimentador",
  "Metro",
  "Uber · reunion centro",
  "Bus · barrio",
];

const DESCS_DOMICILIO = [
  "Rappi · almuerzo",
  "Rappi · cena",
  "Domicilio · arepa y café",
  "Rappi · antojos",
  "Domicilio · sushi",
];

const TIENDAS_MERCADO = ["Mercado Éxito", "Mercado Jumbo", "Mercado D1", "Mercado Carulla", "Mercado D1"];

export function crearSemilla(): EstadoApp {
  seq = 0;
  const hoy = new Date();
  const rng = mulberry32(20260204);
  const movs: Movimiento[] = [];
  const logs: HabitoLog[] = [];
  const rutinaHecha: Record<string, string[]> = {};
  const hoyISO = isoHoy(hoy);

  const gasto = (d: Date, descripcion: string, monto: number, categoriaId: string, cuentaId: string, fuente: "manual" | "importado" = "manual") => {
    movs.push({ id: nid("mov"), fecha: isoHoy(d), monto, tipo: "gasto", descripcion, cuentaId, categoriaId, fuente });
  };
  const ingreso = (d: Date, descripcion: string, monto: number, categoriaId: string, cuentaId: string) => {
    movs.push({ id: nid("mov"), fecha: isoHoy(d), monto, tipo: "ingreso", descripcion, cuentaId, categoriaId, fuente: "manual" });
  };
  const transfer = (d: Date, descripcion: string, monto: number, de: string, a: string) => {
    movs.push({ id: nid("mov"), fecha: isoHoy(d), monto, tipo: "transferencia", descripcion, cuentaId: de, destinoId: a, categoriaId: "transferencias", fuente: "manual" });
  };

  // ── Movimientos de los últimos 80 días ──
  const DIAS = 80;
  let idxTienda = 0;
  let idxUber = 0;
  let idxDomi = 0;

  // Sueldo: día 5 de este mes y del anterior (siempre en el pasado).
  for (const meses of [0, 1]) {
    ingreso(fechaDelDia(hoy, meses, 5), "Salario · pago nómina", 2_850_000, "salario", "banco");
  }

  // Fijos mensuales de este mes y el anterior.
  for (const meses of [0, 1]) {
    gasto(fechaDelDia(hoy, meses, 3), "Spotify Premium", 16_900, "suscripciones", "nequi");
    gasto(fechaDelDia(hoy, meses, 10), "Netflix", 26_900, "suscripciones", "daviplata");
    gasto(fechaDelDia(hoy, meses, 2), "Gimnasio Smart Fit · mensualidad", 95_000, "salud", "nequi");
    gasto(fechaDelDia(hoy, meses, 18), "EPM · energía y agua", 178_500, "servicios", "banco");
    // Abono a la meta de ahorro.
    const dAbono = fechaDelDia(hoy, meses, 12);
    gasto(dAbono, "Abono meta · Portátil", 300_000, "ahorro", "banco");
  }
  // Abono extra reciente a la meta.
  const dAbonoExtra = subDays(hoy, 6);
  gasto(dAbonoExtra, "Abono meta · Portátil", 195_000, "ahorro", "banco");

  // Pago de tarjeta de crédito (cubre la deuda: la tarjeta queda en 0).
  transfer(subDays(hoy, 12), "Pago tarjeta de crédito", 640_000, "banco", "tarjeta");
  transfer(subDays(hoy, 40), "Pago tarjeta de crédito", 640_000, "banco", "tarjeta");

  // Retiros de cajero cada dos semanas.
  for (let i = 9; i <= DIAS; i += 14) {
    transfer(subDays(hoy, i), "Retiro cajero", 400_000, "banco", "efectivo");
  }

  // Compras puntuales.
  gasto(subDays(hoy, 45), "Camisetas y medias", 89_000, "ropa", "nequi");
  gasto(subDays(hoy, 20), "Cine · 2 boletas", 38_000, "entretenimiento", "efectivo");
  gasto(subDays(hoy, 33), "Salida · helados y café", 27_500, "entretenimiento", "efectivo");
  gasto(subDays(hoy, 8), "Farmatodo · ibuprofeno", 23_400, "salud", "efectivo");
  gasto(subDays(hoy, 52), "Farmatodo · vitaminas", 41_800, "salud", "efectivo");
  ingreso(subDays(hoy, 60), "Venta bici vieja", 350_000, "extra", "efectivo");

  // Día a día: mercado semanal, domicilios y transporte.
  for (let i = DIAS; i >= 1; i--) {
    const d = subDays(hoy, i);
    const dow = (d.getDay() + 6) % 7; // 0 = lunes
    const entreSemana = dow <= 4;

    // Mercado: una vez por semana.
    if (i % 7 === 3) {
      const monto = redondearA(140_000 + rng() * 55_000, 500);
      const tienda = TIENDAS_MERCADO[idxTienda++ % TIENDAS_MERCADO.length];
      const cuenta = rng() < 0.65 ? "nequi" : "daviplata";
      gasto(d, tienda, monto, "mercado", cuenta);
    }

    // Domicilios: 2–3 por semana.
    if (i % 7 === 1 || i % 7 === 4 || (i % 7 === 6 && rng() < 0.4)) {
      const monto = redondearA(12_000 + rng() * 33_000, 100);
      const desc = DESCS_DOMICILIO[idxDomi++ % DESCS_DOMICILIO.length];
      const cuenta = rng() < 0.5 ? "efectivo" : "nequi";
      gasto(d, desc, monto, "restaurantes", cuenta);
    }

    // Uber / bus: de lunes a viernes (con algún día sin salida).
    if (entreSemana && rng() > 0.18) {
      const esBus = rng() < 0.4;
      const monto = esBus ? 2_500 : redondearA(6_000 + rng() * 17_500, 100);
      const desc = DESCS_UBER[idxUber++ % DESCS_UBER.length];
      const cuenta = !esBus && rng() < 0.3 ? "daviplata" : "efectivo";
      gasto(d, desc, monto, "transporte", cuenta);
    }
  }

  // ── Saldos iniciales para que el saldo ACTUAL sea el objetivo ──
  const neto: Record<string, number> = {};
  for (const c of CUENTAS) neto[c.id] = 0;
  for (const m of movs) {
    if (m.tipo === "ingreso") neto[m.cuentaId] += m.monto;
    else if (m.tipo === "gasto") neto[m.cuentaId] -= m.monto;
    else {
      neto[m.cuentaId] -= m.monto;
      if (m.destinoId) neto[m.destinoId] += m.monto;
    }
  }
  const cuentas: Cuenta[] = CUENTAS.map((c) => ({
    ...c,
    saldoInicial: SALDO_OBJETIVO[c.id] - (neto[c.id] ?? 0),
  }));

  // ── Meta de ahorro: Portátil ──
  const meta: Meta = {
    id: "meta-portatil",
    nombre: "Portátil",
    objetivo: 1_800_000,
    fechaLimite: isoHoy(addDays(hoy, 120)),
    anim: 2,
    abonos: [
      { id: "ab1", fecha: isoHoy(fechaDelDia(hoy, 2, 12)), monto: 300_000, nota: "Recorte de suscripciones" },
      { id: "ab2", fecha: isoHoy(fechaDelDia(hoy, 1, 12)), monto: 300_000 },
      { id: "ab3", fecha: isoHoy(dAbonoExtra), monto: 195_000, nota: "Bono de proyecto" },
    ],
  };

  // ── Logs de hábitos (últimos 35 días) ──
  const log = (habitoId: string, d: Date, valor: number) => {
    logs.push({ habitoId, fecha: isoHoy(d), valor });
  };
  for (let i = 35; i >= 1; i--) {
    const d = subDays(hoy, i);
    const dow = (d.getDay() + 6) % 7;
    // Entrenar (L-X-V): ~80 % de los días programados, últimos días cumplidos.
    if (HABITOS[0].dias[dow] && (rng() < 0.8 || i <= 6)) log("entrenar", d, 1);
    // Dormir: ~85 %.
    if (rng() < 0.85 || i <= 2) log("dormir", d, 1);
    // Merienda (días de entreno): ~75 %.
    if (HABITOS[2].dias[dow] && (rng() < 0.75 || i <= 3)) log("merienda", d, 1);
    // Leer: racha de 12 días (i <= 12), antes ~70 %.
    if (i <= 12 || rng() < 0.7) log("leer", d, redondearA(20 + rng() * 15, 5));
    // Estudiar (L-V): ~65 %.
    if (HABITOS[5].dias[dow] && rng() < 0.65) log("estudiar", d, redondearA(45 + rng() * 20, 5));
    // Pesar (domingos): ~90 %.
    if (dow === 6 && rng() < 0.9) log("pesar", d, 1);
  }

  // ── HOY: estado de la tarde ──
  const dowHoy = (hoy.getDay() + 6) % 7;
  if (HABITOS[0].dias[dowHoy]) {
    log("entrenar", hoy, 1);
    rutinaHecha[hoyISO] = RUTINA.bloques.map((b) => b.id);
  }
  log("dormir", hoy, 1);
  if (HABITOS[2].dias[dowHoy]) log("merienda", hoy, 1);
  log("leer", hoy, 10); // 10/20 min: en curso
  // Estudiar: pendiente hoy (sin log). Pesar: solo si hoy es domingo.

  const notasDiarias: Record<string, string> = {
    [isoHoy(subDays(hoy, 1))]: "Merienda con proteína cumplida. Mañana toca sesión de pierna.",
    [isoHoy(subDays(hoy, 5))]: "Medio kilo más en la báscula, pero el entreno no se negocia.",
    [isoHoy(subDays(hoy, 12))]: "Doce días seguidos leyendo: el hábito ya se siente automático.",
  };

  // Último domingo 9 p. m.: última ejecución del «resumen semanal».
  const domingo = new Date(hoy);
  domingo.setDate(domingo.getDate() - ((domingo.getDay() + 7 - 0) % 7 || 7));
  domingo.setHours(21, 0, 0, 0);

  return {
    cuentas,
    categorias: CATEGORIAS,
    movimientos: movs,
    presupuestos: PRESUPUESTOS,
    metas: [meta],
    habitos: HABITOS,
    habitosLogs: logs,
    rutina: RUTINA,
    rutinaHecha,
    notasDiarias,
    ajustes: { temaId: "oceano" },
    ultimaIA: domingo.toISOString(),
    consejosIA: 6,
  };
}

/** Extracto CSV de ejemplo (20 filas) para la vista Importar. */
export function extractoEjemploCSV(): string {
  const hoy = new Date();
  const rng = mulberry32(777);
  const filas: string[] = ["fecha;descripcion;valor;tipo"];
  const plantillas: Array<[string, number]> = [
    ["PAGO NOMINA XYZ SAS", 2_850_000],
    ["COMPRA EXITO MEDELLIN", 172_400],
    ["NF*NETFLIX.COM", 26_900],
    ["SPOTIFY COLOMBIA", 16_900],
    ["UBER TRIP 0912 MEDELLIN", 14_800],
    ["RAPPI *ALMUERZO", 32_500],
    ["PAGO EPM FACTURA ENERO", 178_500],
    ["COMPRA D1 POPULAR", 58_300],
    ["DROGUERIA FARMATODO", 38_200],
    ["SMART FIT MEDELLIN", 95_000],
    ["COMPRA JUMBO ENVIGADO", 189_900],
    ["UBER TRIP 1044 MEDELLIN", 9_600],
    ["PAGO TARJETA CREDITO", 640_000],
    ["NEQUI ENVIO DINERO", 50_000],
    ["COMPRA EXITO MEDELLIN", 143_700],
    ["RAPPI *CENA", 21_900],
    ["CINE COLOMBIA MEDELLIN", 34_000],
    ["COMPRA D1 POPULAR", 47_900],
    ["UBER TRIP 0877 MEDELLIN", 11_300],
    ["DROGUERIA FARMATODO", 21_600],
  ];
  for (let i = 0; i < plantillas.length; i++) {
    const d = subDays(hoy, 3 + Math.floor(rng() * 60));
    const dd = String(d.getDate()).padStart(2, "0");
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const [desc, valor] = plantillas[i];
    const m = valor + Math.floor(rng() * 2000) - 1000;
    const esIngreso = desc.includes("NOMINA");
    const formato = new Intl.NumberFormat("es-CO", { minimumFractionDigits: 2 }).format(esIngreso ? m : -m);
    filas.push(`${dd}/${mm}/${d.getFullYear()};${desc};${formato};${esIngreso ? "credito" : "debito"}`);
  }
  return filas.join("\n");
}
