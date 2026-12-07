// Valores de base de una instalación nueva (categorías, hábitos, rutina) y el extracto de ejemplo de Importar.

import { subDays } from "date-fns";
import type { Categoria, EstadoApp, Habito, Rutina } from "./tipos";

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

/** Estado de una instalación nueva: sin cuentas ni movimientos, con las categorías y los hábitos de base. */
export function crearInicio(): EstadoApp {
  return {
    cuentas: [],
    categorias: CATEGORIAS,
    movimientos: [],
    presupuestos: [],
    metas: [],
    prestamos: [],
    abonosPrestamo: [],
    habitos: HABITOS,
    habitosLogs: [],
    rutina: RUTINA,
    rutinaHecha: {},
    notasDiarias: {},
    ajustes: { temaId: "oceano" },
    consejosIA: 0,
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
