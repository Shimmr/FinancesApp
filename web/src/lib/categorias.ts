// Detección y aprendizaje de categorías para el quick-add.
// Orden: memoria (lo que el usuario eligió antes) → historial de
// movimientos → diccionario de palabras clave (español colombiano).

import type { Categoria, Movimiento, TipoMovimiento } from "./tipos";
import { limpiarDescripcion } from "./parseo";

export type FuenteDeteccion = "memoria" | "historial" | "palabra clave";

export interface DeteccionCategoria {
  categoriaId: string;
  fuente: FuenteDeteccion;
}

/** Normaliza un texto para usarlo de clave: minúsculas, sin acentos ni símbolos. */
export function normalizarClave(texto: string): string {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9ñ\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Palabras y frases típicas por categoría (ids de la semilla). Se prueban
// las frases completas primero y luego palabras sueltas exactas.
const DICCIONARIO: Array<[string, string[]]> = [
  [
    "restaurantes",
    [
      "uber eats", "pedidos ya", "pedidosya", "rappi", "didi food",
      "domicilio", "domicilios", "pizza", "pizzas", "hamburguesa", "hamburguesas",
      "perro caliente", "hot dog", "almuerzo", "almuerzos", "comida", "comidas",
      "desayuno", "desayunos", "cena", "cenas", "cafe", "tinto", "capuchino",
      "avena", "pan", "panes", "pastel", "pasteles", "torta", "galletas", "donas",
      "gaseosa", "gaseosas", "jugo", "jugos", "helado", "helados", "snack", "snacks",
      "arepa", "arepas", "empanadas", "kfc", "mcdonalds", "dominos", "frisby",
      "restaurante", "restaurantes", "bar", "cerveza", "cervezas", "piqueos",
    ],
  ],
  [
    "mercado",
    [
      "plaza de mercado", "compras del mes", "mercado", "mercados", "exito", "jumbo",
      "carulla", "olimpica", "ara", "d1", "d1c", "tiendas", "supermercado",
      "verduras", "frutas", "carnes", "pollo", "arroz", "abarrotes", "despensa",
    ],
  ],
  [
    "transporte",
    [
      "transmilenio", "sitp", "moto taxi", "mototaxi", "bus", "buses", "buseta",
      "transporte", "taxi", "taxis", "uber", "didi", "beat", "cabify", "gasolina",
      "peaje", "peajes", "parqueadero", "parqueaderos", "recarga", "bici",
    ],
  ],
  [
    "vivienda",
    [
      "arriendo", "arrendamiento", "canon", "administracion", "predial",
      "hipoteca", "vivienda", "conjunto",
    ],
  ],
  [
    "servicios",
    [
      "plan celular", "luz", "energia", "electricidad", "acueducto", "agua", "gas",
      "internet", "telefono", "claro", "movistar", "tigo", "wom", "factura",
      "facturas", "servicios",
    ],
  ],
  [
    "salud",
    [
      "cita medica", "farmacia", "drogueria", "medico", "doctor", "odontologo",
      "dentista", "psicologo", "psicologa", "terapia", "medicamento",
      "medicamentos", "eps", "examenes", "vacuna", "salud", "lentes", "gafas",
    ],
  ],
  [
    "educacion",
    [
      "universidad", "colegio", "matricula", "curso", "cursos", "udemy", "coursera",
      "platzi", "libro", "libros", "papeleria", "educacion", "semestre",
      "certificacion",
    ],
  ],
  [
    "suscripciones",
    [
      "youtube premium", "prime video", "google one", "netflix", "spotify", "disney",
      "hbo", "max", "paramount", "twitch", "crunchyroll", "icloud", "office",
      "adobe", "canva", "suscripcion", "suscripciones", "mensualidad",
      "mensualidades",
    ],
  ],
  [
    "entretenimiento",
    [
      "videojuego", "videojuegos", "playstation", "xbox", "nintendo", "steam",
      "cine", "pelicula", "peliculas", "concierto", "conciertos", "juego", "juegos",
      "museo", "festival", "rumba", "fiesta", "salida", "bolera", "karaoke",
      "entretenimiento",
    ],
  ],
  [
    "ropa",
    [
      "camiseta", "camisetas", "camisa", "pantalon", "jeans", "zapatos", "tenis",
      "chaqueta", "abrigo", "moda", "vestido", "calzado", "falda", "ropa",
    ],
  ],
  [
    "hogar",
    [
      "muebles", "mueble", "colchon", "sabanas", "decoracion", "herramientas",
      "ferreteria", "reparacion", "pintura", "electrodomestico", "lavadora",
      "nevera", "utensilios", "ollas", "hogar",
    ],
  ],
  [
    "ahorro",
    ["ahorro", "guardar", "apartar", "aporte", "aportes"],
  ],
  [
    "salario",
    ["salario", "nomina", "sueldo", "mesada"],
  ],
  [
    "extra",
    [
      "freelance", "freelancer", "venta", "vendi", "comision", "comisiones",
      "proyecto", "cliente", "bono", "premio", "ganancia", "ganancias", "ingreso",
      "ingresos",
    ],
  ],
  [
    "transferencias",
    ["traspaso", "transferencia", "transferencias", "giro"],
  ],
];

function matchDiccionario(clave: string): string | null {
  const palabras = clave.split(" ");
  for (const [cat, claves] of DICCIONARIO) {
    for (const k of claves) {
      if (k.includes(" ")) {
        if (clave.includes(k)) return cat;
      } else if (palabras.includes(k)) {
        return cat;
      }
    }
  }
  return null;
}

/**
 * Detecta la categoría de una descripción libre.
 * - memoria: lo que el usuario eligió antes para ese texto o su primera palabra.
 * - historial: movimientos guardados con la misma descripción (o primera palabra).
 * - palabra clave: diccionario de términos típicos.
 */
export function detectarCategoria(
  descripcion: string,
  tipo: TipoMovimiento,
  categorias: Categoria[],
  memoria: Record<string, string> | undefined,
  movs: Movimiento[]
): DeteccionCategoria | null {
  const clave = normalizarClave(limpiarDescripcion(descripcion));
  if (!clave) return null;
  const validas = new Set(categorias.filter((c) => c.tipo === tipo).map((c) => c.id));

  // 1) Memoria: texto completo o primera palabra.
  const primera = clave.split(" ")[0] ?? "";
  const memoriaDirecta = memoria?.[clave];
  if (memoriaDirecta && validas.has(memoriaDirecta)) {
    return { categoriaId: memoriaDirecta, fuente: "memoria" };
  }
  if (primera.length >= 3 && memoria?.[primera] && validas.has(memoria[primera])) {
    return { categoriaId: memoria[primera], fuente: "memoria" };
  }

  // 2) Historial: coincidencia exacta pesa 4, primera palabra pesa 1.
  const puntaje = new Map<string, number>();
  const sumar = (id: string, pts: number) => puntaje.set(id, (puntaje.get(id) ?? 0) + pts);
  for (const m of movs) {
    if (!m.categoriaId || m.tipo !== tipo) continue;
    const claveMov = normalizarClave(m.descripcion);
    if (!claveMov) continue;
    if (claveMov === clave) {
      sumar(m.categoriaId, 4);
    } else if (primera.length >= 3 && claveMov.split(" ")[0] === primera) {
      sumar(m.categoriaId, 1);
    }
  }
  let mejor: { id: string; pts: number } | null = null;
  for (const [id, pts] of puntaje) {
    if (!validas.has(id)) continue;
    if (!mejor || pts > mejor.pts) mejor = { id, pts };
  }
  if (mejor && mejor.pts >= 2) return { categoriaId: mejor.id, fuente: "historial" };

  // 3) Diccionario de palabras clave.
  const porDiccionario = matchDiccionario(clave);
  if (porDiccionario && validas.has(porDiccionario)) {
    return { categoriaId: porDiccionario, fuente: "palabra clave" };
  }
  return null;
}

/** Etiqueta amable de la fuente de la detección. */
export function etiquetaFuente(f: FuenteDeteccion): string {
  switch (f) {
    case "memoria":
      return "recordada de la última vez";
    case "historial":
      return "deducida de tus movimientos";
    case "palabra clave":
      return "deducida por la palabra";
  }
}
