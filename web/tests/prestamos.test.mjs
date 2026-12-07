import test from "node:test";
import assert from "node:assert/strict";
import {
  CUENTA_PRESTAMOS_ID, agruparPorPersona, clavePersona, estadoPrestamo, movimientoDePrestamo,
  movimientosDeAbono, sugerirReparto, totalesPrestamos, validarAbono,
} from "../src/lib/prestamos.ts";

const prestamo = (extra = {}) => ({ id: "p1", persona: "Tía Marta", fecha: "2026-11-01", capital: 1000000, cuentaId: "efectivo", ...extra });
const abono = (extra = {}) => ({ id: "a1", prestamoId: "p1", fecha: "2026-11-10", capital: 0, interes: 0, cuentaId: "banco", ...extra });

test("sin abonos todo está pendiente", () => {
  const e = estadoPrestamo(prestamo({ interes: 50000 }), []);
  assert.deepEqual([e.capitalPendiente, e.interesPendiente, e.totalPendiente, e.saldado], [1000000, 50000, 1050000, false]);
});

test("los abonos reducen capital e interés por separado", () => {
  const e = estadoPrestamo(prestamo({ interes: 50000 }), [abono({ capital: 300000, interes: 20000 })]);
  assert.deepEqual([e.capitalPendiente, e.interesPendiente, e.totalPendiente], [700000, 30000, 730000]);
});

test("queda saldado solo cuando capital e interés llegan a cero", () => {
  const p = prestamo({ interes: 50000 });
  assert.equal(estadoPrestamo(p, [abono({ capital: 1000000 })]).saldado, false);
  assert.equal(estadoPrestamo(p, [abono({ capital: 1000000, interes: 50000 })]).saldado, true);
});

test("un abono de otro préstamo no cuenta", () => {
  assert.equal(estadoPrestamo(prestamo(), [abono({ prestamoId: "otro", capital: 500000 })]).capitalPendiente, 1000000);
});

test("el reparto sugerido paga primero el interés", () => {
  const e = estadoPrestamo(prestamo({ interes: 50000 }), []);
  assert.deepEqual(sugerirReparto(e, 30000), { capital: 0, interes: 30000 });
  assert.deepEqual(sugerirReparto(e, 200000), { capital: 150000, interes: 50000 });
  assert.deepEqual(sugerirReparto(e, 9999999), { capital: 1000000, interes: 50000 });
});

test("validarAbono rechaza lo imposible", () => {
  const e = estadoPrestamo(prestamo(), []);
  assert.equal(validarAbono(e, 0, 0) !== null, true);
  assert.equal(validarAbono(e, 1000001, 0) !== null, true);
  assert.equal(validarAbono(e, -5, 10) !== null, true);
  assert.equal(validarAbono(e, 1000000, 0), null);
});

test("la misma persona se agrupa aunque cambien tildes y mayúsculas", () => {
  assert.equal(clavePersona("  Tía   MARTA "), clavePersona("tia marta"));
  const ps = [prestamo(), prestamo({ id: "p2", persona: "tia marta", capital: 200000 })];
  const r = agruparPorPersona(ps, [], "2026-12-01");
  assert.equal(r.length, 1);
  assert.equal(r[0].totalPendiente, 1200000);
});

test("las fichas se ordenan por deuda y las saldadas van al final", () => {
  const ps = [prestamo(), prestamo({ id: "p2", persona: "Juan", capital: 5000000 }), prestamo({ id: "p3", persona: "Ana", capital: 100 })];
  const r = agruparPorPersona(ps, [abono({ prestamoId: "p3", capital: 100 })], "2026-12-01");
  assert.deepEqual(r.map((x) => x.nombre), ["Juan", "Tía Marta", "Ana"]);
});

test("vencido: pasó la fecha límite y aún se debe algo", () => {
  const ps = [prestamo({ limite: "2026-11-30" })];
  assert.equal(agruparPorPersona(ps, [], "2026-12-01")[0].vencidos, 1);
  assert.equal(agruparPorPersona(ps, [], "2026-11-30")[0].vencidos, 0);
  assert.equal(agruparPorPersona(ps, [abono({ capital: 1000000 })], "2026-12-01")[0].vencidos, 0);
  assert.equal(totalesPrestamos(ps, [], "2026-12-01").vencidos, 1);
});

// La cuenta interna debe valer siempre lo que falta por cobrar de capital.
const saldoInterna = (movs) =>
  movs.reduce((n, m) => n + (m.destinoId === CUENTA_PRESTAMOS_ID ? m.monto : 0) - (m.cuentaId === CUENTA_PRESTAMOS_ID && m.tipo === "transferencia" ? m.monto : 0), 0);

test("la cuenta interna siempre iguala el capital pendiente", () => {
  const p = prestamo({ interes: 50000 });
  const a1 = abono({ id: "a1", capital: 250000, interes: 50000 });
  const a2 = abono({ id: "a2", capital: 100000, interes: 0, fecha: "2026-11-20" });
  const movs = [
    movimientoDePrestamo(p, "m0"),
    ...movimientosDeAbono(p, a1, { capital: "m1", interes: "m2" }),
    ...movimientosDeAbono(p, a2, { capital: "m3", interes: "m4" }),
  ];
  assert.equal(saldoInterna(movs), estadoPrestamo(p, [a1, a2]).capitalPendiente);
  assert.equal(saldoInterna(movs), 650000);
});

test("el interés cobrado es ingreso y el capital es transferencia (no es gasto)", () => {
  const p = prestamo();
  const ms = movimientosDeAbono(p, abono({ capital: 100000, interes: 5000 }), { capital: "c", interes: "i" });
  assert.deepEqual(ms.map((m) => [m.tipo, m.monto]), [["transferencia", 100000], ["ingreso", 5000]]);
  assert.equal(movimientoDePrestamo(p, "x").tipo, "transferencia");
  assert.equal(ms.every((m) => m.prestamoId === "p1"), true);
});
