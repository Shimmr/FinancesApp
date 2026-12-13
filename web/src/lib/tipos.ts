// Tipos de la app de finanzas y hábitos.

/** «prestamos» es la cuenta interna donde queda lo prestado: no se elige ni se edita a mano. */
export type TipoCuenta = "efectivo" | "banco" | "tarjeta" | "prestamos";
export type TipoMovimiento = "ingreso" | "gasto" | "transferencia";
export type TipoCategoria = "ingreso" | "gasto" | "transferencia";
export type TipoHabito = "siono" | "cantidad" | "veces";
export type FuenteMovimiento = "manual" | "importado";

export interface Cuenta {
  id: string;
  nombre: string;
  tipo: TipoCuenta;
  saldoInicial: number;
  archivada?: boolean;
}

export interface Categoria {
  id: string;
  nombre: string;
  tipo: TipoCategoria;
  color: string;
}

export interface Movimiento {
  id: string;
  /** 'YYYY-MM-DD' */
  fecha: string;
  /** Siempre > 0. El signo lo da `tipo`. */
  monto: number;
  tipo: TipoMovimiento;
  descripcion: string;
  cuentaId: string;
  /** Solo transferencias: cuenta destino. */
  destinoId?: string;
  categoriaId?: string;
  fuente: FuenteMovimiento;
  hash?: string;
  /** Si nació de un préstamo o de un abono, se gestiona desde la pestaña Préstamos. */
  prestamoId?: string;
  abonoId?: string;
}

/** Dinero prestado a una persona. Sale de `cuentaId` hacia la cuenta interna «Préstamos por cobrar». */
export interface Prestamo {
  id: string;
  persona: string;
  /** 'YYYY-MM-DD' */
  fecha: string;
  /** Siempre > 0. */
  capital: number;
  /** Cuenta de la que salió el dinero. */
  cuentaId: string;
  /** Interés total pactado (opcional). Solo cuenta como ingreso cuando se cobra. */
  interes?: number;
  /** Fecha límite de pago (opcional). */
  limite?: string;
  nota?: string;
}

/** Un pago recibido: una parte reduce el capital y otra es interés. */
export interface AbonoPrestamo {
  id: string;
  prestamoId: string;
  fecha: string;
  capital: number;
  interes: number;
  /** Cuenta donde entró el dinero. */
  cuentaId: string;
  nota?: string;
}

export interface Presupuesto {
  categoriaId: string;
  /** Mes actual (se recalcula al vuelo con los movimientos). */
  monto: number;
}

export interface Abono {
  id: string;
  /** 'YYYY-MM-DD' */
  fecha: string;
  /** Abono (positivo) o retiro (negativo). */
  monto: number;
  nota?: string;
}

// ── Gráficas elegibles ───────────────────────────────────────────────

/** Estilos de gráfica que puede elegir el usuario (por tarjeta). "horizontal" son
 *  filas con barra; "radial" quedó legacy: se muestra como "horizontal". "calor"
 *  es el mapa de calor y "anillos" los anillos de progreso. */
export type EstiloGrafica = "barras" | "dona" | "linea" | "area" | "radial" | "horizontal" | "calor" | "anillos";

/** Clave = tarjeta de gráfica; el estilo se guarda por clave. */
export type ClaveGrafica = "gastoDia" | "patrimonio" | "cumplimiento" | "porHabito" | "calor" | "presuMini";

export interface AjustesGraficas {
  /** Resumen · «Gasto por día de la semana» (y Hábitos · rendimiento). */
  gastoDia: EstiloGrafica;
  /** Resumen · patrimonio en el tiempo. */
  patrimonio: EstiloGrafica;
  /** Hábitos · cumplimiento en el tiempo. */
  cumplimiento: EstiloGrafica;
  /** Hábitos · cumplimiento por hábito. */
  porHabito: EstiloGrafica;
  /** Resumen · «Calor de gastos» (calor | barras | filas por semana). */
  calor: EstiloGrafica;
  /** Resumen · mini-presupuestos (barras | anillos). */
  presuMini: EstiloGrafica;
}

export const GRAFICAS_DEFECTO: AjustesGraficas = {
  gastoDia: "barras",
  patrimonio: "area",
  cumplimiento: "linea",
  porHabito: "dona",
  calor: "calor",
  presuMini: "barras",
};

/** Animación de la meta: 0 = sin animación, 1-3 = cerditos Lottie, 4-7 = diseños SVG animados. */
export type AnimMeta = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

export interface Meta {
  id: string;
  nombre: string;
  objetivo: number;
  /** 'YYYY-MM-DD' opcional */
  fechaLimite?: string;
  /** Animación Lottie de la meta (0 = sin animación). */
  anim: AnimMeta;
  abonos: Abono[];
}

export interface Habito {
  id: string;
  nombre: string;
  /** Nombre de icono Lucide (clave del catálogo de iconos). */
  icono: string;
  tipo: TipoHabito;
  /** Para 'cantidad': objetivo por día. */
  objetivo?: number;
  /** Para 'cantidad': unidad (min, páginas, vasos…). */
  unidad?: string;
  /** Días programados lun→dom. */
  dias: boolean[];
  /** 'HH:MM' opcional. */
  hora?: string;
  color: string;
  /** Meta de ahorro enlazada (abonar al marcar). */
  metaId?: string;
  /** Categoría de gasto enlazada (estadística). */
  categoriaGastoId?: string;
  /** Mensaje amistoso debajo del hábito. */
  mensaje: string;
  archivado?: boolean;
}

export interface HabitoLog {
  habitoId: string;
  /** 'YYYY-MM-DD' */
  fecha: string;
  /** siono: 1/0 · cantidad: valor acumulado del día · veces: 1 por registro. */
  valor: number;
}

export interface BloqueRutina {
  id: string;
  nombre: string;
  series: number;
  reps: string;
  nota?: string;
}

export interface Rutina {
  dias: boolean[];
  hora: string;
  bloques: BloqueRutina[];
  nota?: string;
  /** Escalera de flexiones: 0=rodillas, 1=inclinadas, 2=completas. */
  progresionFlexiones?: 0 | 1 | 2;
}

export type FuenteId =
  | "baloo"
  | "fredoka"
  | "comfortaa"
  | "quicksand"
  | "nunito"
  | "lexend"
  | "poppins"
  | "sistema";

export interface ConstructorTema {
  fondo: string;
  acento: string;
  ingreso: string;
  gasto: string;
  /** Color de avisos (por defecto dorado). */
  alerta?: string;
  /** 0–1: cantidad de efecto cristal. */
  cristal: number;
  /** Radio de esquinas en px (8–24). */
  radio: number;
  densidad: "compacta" | "aireada";
  /** Familia de fuentes (títulos + cuerpo según la opción). */
  fuente: FuenteId;
  /** 0–1: intensidad de los resplandores del fondo. */
  resplandor?: number;
  /** 0–0.5: cuánto se tiñen las superficies con el acento. */
  tinte?: number;
}

export interface TemaPropio {
  id: string;
  nombre: string;
  config: ConstructorTema;
}

export const ANIMACIONES_DEFECTO: AjustesAnimaciones = {
  nivel: "auto",
  transicionesTab: true,
  resplandores: true,
};

export type NivelAnimacion = "auto" | "ninguna" | "sutil" | "normal" | "juguetona";

export interface AjustesAnimaciones {
  /** «auto» respeta prefers-reduced-motion del sistema. */
  nivel: NivelAnimacion;
  /** Animación al cambiar de pestaña. */
  transicionesTab: boolean;
  /** Resplandores radiales del fondo. */
  resplandores: boolean;
}

/** Diseño de la sección Presupuestos (persistido en ajustes). */
export type VistaPresupuestos = "lista" | "anillos" | "dona";

/** Diseño de la sección Ahorro (persistido en ajustes). */
export type VistaAhorro = "tarjetas" | "compacta" | "album";

export interface Ajustes {
  temaId: string;
  constructorCustom?: ConstructorTema;
  /** Temas que el usuario guardó con nombre. */
  temasPropios?: TemaPropio[];
  bienvenidaDescartada?: boolean;
  animaciones?: AjustesAnimaciones;
  /** Estilo elegido para cada gráfica (persistido). */
  graficas?: AjustesGraficas;
  /** Diseño elegido en Presupuestos. */
  vistaPresupuestos?: VistaPresupuestos;
  /** Diseño elegido en Ahorro. */
  vistaAhorro?: VistaAhorro;
}

export interface EstadoApp {
  cuentas: Cuenta[];
  categorias: Categoria[];
  movimientos: Movimiento[];
  presupuestos: Presupuesto[];
  metas: Meta[];
  prestamos: Prestamo[];
  abonosPrestamo: AbonoPrestamo[];
  habitos: Habito[];
  habitosLogs: HabitoLog[];
  rutina: Rutina;
  /** Fecha → bloques marcados de la rutina (ids de bloques). */
  rutinaHecha: Record<string, string[]>;
  /** Fecha → nota diaria. */
  notasDiarias: Record<string, string>;
  ajustes: Ajustes;
  /** Categorías aprendidas: descripción normalizada → id de categoría. */
  memoriaCategorias?: Record<string, string>;
  /** Última ejecución del «resumen semanal» (ISO) para el panel del servidor. */
  ultimaIA?: string;
  consejosIA?: number;
}

export type Lapso = "hoy" | "semana" | "mes" | "6meses" | "anio";

export interface NombreLapso {
  id: Lapso;
  corto: string;
  largo: string;
}

export const LAPSOS: NombreLapso[] = [
  { id: "hoy", corto: "Hoy", largo: "de hoy" },
  { id: "semana", corto: "Semana", largo: "de la semana" },
  { id: "mes", corto: "Mes", largo: "del mes" },
  { id: "6meses", corto: "6 meses", largo: "de 6 meses" },
  { id: "anio", corto: "Año", largo: "del año" },
];

export type TabApp =
  | "resumen"
  | "movimientos"
  | "importar"
  | "presupuestos"
  | "ahorro"
  | "prestamos"
  | "habitos"
  | "ajustes";
