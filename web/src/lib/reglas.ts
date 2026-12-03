// Motor de reglas: el sustituto local de la IA (y su respaldo final).
// Recibe SOLO totales y nombres — nunca descripciones de movimientos.

import { fmtCOP, fmtCOPCompacto } from "./formato";

export interface EntradaDia {
  habitosHechos: string[];
  habitosPendientes: string[];
  gastoHoy: number;
  gastoPromedioDiario: number;
  presupuestoProximo?: { nombre: string; pct: number };
  presupuestoExcedido?: { nombre: string; exceso: number };
  rachaLectura: number;
}

/** «Resumen del día»: texto amistoso con el estado real. */
export function resumenDelDia(e: EntradaDia): string {
  const partes: string[] = [];

  const total = e.habitosHechos.length + e.habitosPendientes.length;
  if (total === 0) {
    partes.push("Hoy no tienes hábitos programados: día de descanso legítimo.");
  } else if (e.habitosPendientes.length === 0) {
    partes.push(`Día perfecto: ${total} de ${total} hábitos cumplidos. Cada uno cuenta doble.`);
  } else if (e.habitosHechos.length === 0) {
    partes.push(`El día aún se puede salvar: quedan ${e.habitosPendientes.length} hábitos por marcar.`);
  } else {
    partes.push(
      `Vas bien: ${e.habitosHechos.length} de ${total} hábitos cumplidos${
        e.habitosPendientes.length > 0 ? `, falta${e.habitosPendientes.length === 1 ? "" : "n"} ${e.habitosPendientes.join(", ")}` : ""
      }.`
    );
  }

  if (e.gastoHoy === 0) {
    partes.push("Hoy no has registrado gastos: cero salidas, cero fugas.");
  } else if (e.gastoHoy > e.gastoPromedioDiario * 1.4) {
    partes.push(
      `Ojo: llevas ${fmtCOP(e.gastoHoy)} hoy, bastante por encima de tu promedio (${fmtCOPCompacto(
        e.gastoPromedioDiario
      )} al día).`
    );
  } else if (e.gastoHoy < e.gastoPromedioDiario * 0.6) {
    partes.push(`Gasto de hoy contenido: ${fmtCOP(e.gastoHoy)}, por debajo de tu promedio.`);
  } else {
    partes.push(`Gasto de hoy: ${fmtCOP(e.gastoHoy)}, en tu rango normal.`);
  }

  if (e.presupuestoExcedido) {
    partes.push(
      `${e.presupuestoExcedido.nombre} ya pasó su presupuesto por ${fmtCOP(e.presupuestoExcedido.exceso)} este mes.`
    );
  } else if (e.presupuestoProximo) {
    partes.push(`${e.presupuestoProximo.nombre} va al ${Math.round(e.presupuestoProximo.pct)} % de su presupuesto.`);
  }

  if (e.rachaLectura >= 5) {
    partes.push(`Llevas ${e.rachaLectura} días seguidos leyendo: la constancia ya es costumbre.`);
  }

  return partes.join(" ");
}

export interface EntradaSemana {
  gastoTotal: number;
  gastoSemanaAnterior: number;
  habitosPct: number;
  habitosPctAnterior: number;
  mejorRacha: { nombre: string; racha: number } | null;
  topCategorias: Array<{ nombre: string; total: number }>;
  presupuestoExcedido?: { nombre: string; exceso: number };
  abonoMetas: number;
}

/** «Resumen semanal» (se simula el domingo a las 9 p. m.). */
export function resumenSemanal(e: EntradaSemana): string {
  const partes: string[] = [];

  // Logros de hábitos.
  if (e.habitosPct >= 85) {
    partes.push(`Semana redonda: cumpliste el ${Math.round(e.habitosPct)} % de tus hábitos.`);
  } else if (e.habitosPct >= 60) {
    partes.push(`Buen ritmo: ${Math.round(e.habitosPct)} % de cumplimiento en hábitos esta semana.`);
  } else {
    partes.push(`Semana floja en hábitos (${Math.round(e.habitosPct)} %). Sin drama: la próxima arranca en blanco.`);
  }
  if (e.habitosPctAnterior > 0) {
    const delta = e.habitosPct - e.habitosPctAnterior;
    if (delta >= 8) partes.push(`Subiste ${Math.round(delta)} puntos frente a la semana anterior.`);
    else if (delta <= -8) partes.push(`Bajaste ${Math.abs(Math.round(delta))} puntos frente a la semana anterior: revisa qué se atravesó.`);
  }
  if (e.mejorRacha && e.mejorRacha.racha >= 3) {
    partes.push(`Tu mejor racha es ${e.mejorRacha.racha} días seguidos de «${e.mejorRacha.nombre}».`);
  }

  // Dinero.
  const deltaGasto = e.gastoSemanaAnterior > 0 ? ((e.gastoTotal - e.gastoSemanaAnterior) / e.gastoSemanaAnterior) * 100 : 0;
  if (e.gastoSemanaAnterior === 0) {
    partes.push(`Gasto de la semana: ${fmtCOP(e.gastoTotal)}.`);
  } else if (deltaGasto > 15) {
    partes.push(`Gastaste ${fmtCOP(e.gastoTotal)}, un ${Math.round(deltaGasto)} % más que la semana pasada.`);
  } else if (deltaGasto < -15) {
    partes.push(`Gastaste ${fmtCOP(e.gastoTotal)}, un ${Math.abs(Math.round(deltaGasto))} % menos que la semana pasada.`);
  } else {
    partes.push(`Gasto de la semana estable: ${fmtCOP(e.gastoTotal)}.`);
  }

  if (e.topCategorias.length > 0) {
    const top = e.topCategorias.slice(0, 3).map((c) => `${c.nombre} (${fmtCOPCompacto(c.total)})`);
    partes.push(`Lo que más pesó: ${top.join(", ")}.`);
  }

  if (e.presupuestoExcedido) {
    partes.push(`Atención: ${e.presupuestoExcedido.nombre} se pasó del presupuesto por ${fmtCOP(e.presupuestoExcedido.exceso)}.`);
  }

  if (e.abonoMetas > 0) {
    partes.push(`Abonaste ${fmtCOP(e.abonoMetas)} a tus metas de ahorro.`);
  }

  partes.push("Consejo de la semana: registra los gastos el mismo día; el gasto que se registra tarde, se olvida.");

  return partes.join(" ");
}

/** Autocategorización por reglas contains (para importar CSV). */
const REGLAS_CATEGORIA: Array<[RegExp, string]> = [
  [/netflix|spotify|youtube|prime video|disney/i, "Suscripciones"],
  [/uber|didi|cabify|indriver|terpel|taxi|metro|sitp/i, "Transporte"],
  [/exito|jumbo|carulla|d1|ara\b|olimpica|mercado|supermercado/i, "Mercado"],
  [/rappi|mcdonald|burger|kfc|dunkin|restaurante|pizzeria|cafe|helado/i, "Restaurantes y domicilios"],
  [/epm|enel|vanti|acueducto|claro|movistar|tigo|internet|gas/i, "Servicios públicos"],
  [/farmatodo|drogueria|clinica|medico|odontolog|salud|lab/i, "Salud"],
  [/gym|smart fit|gimnasio|bodytech/i, "Salud"],
  [/nomina|salario|sueldo|pago nomina/i, "Salario"],
  [/banco\b|cuota manejo|comision|gmf|4x1000|interese/i, "Impuestos y comisiones"],
  [/cine|teatro|concierto|parque|juego|steam|playstation/i, "Entretenimiento"],
  [/ropa|zapat|tienda|Falabella|exito moda/i, "Ropa y compras"],
];

export function autocategorizar(descripcion: string): string | null {
  for (const [re, cat] of REGLAS_CATEGORIA) {
    if (re.test(descripcion)) return cat;
  }
  return null;
}
