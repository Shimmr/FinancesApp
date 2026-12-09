import test from "node:test";
import assert from "node:assert/strict";
import { afirmaHaberHecho, buscarCuentaBorrosa, ejecutarNueva, rangoPeriodo } from "../src/lib/ia-ejecutar.ts";
import { CUENTA_PRESTAMOS_ID, estadoPrestamo, movimientoDePrestamo, movimientosDeAbono, validarAbono } from "../src/lib/prestamos.ts";

/** Almacén de mentira con la misma lógica que el de la app. */
function crear({ cuentas = [], movimientos = [], categorias = [], hoy = "2026-12-07" } = {}) {
  const e = { cuentas: [...cuentas], categorias, movimientos: [...movimientos], prestamos: [], abonosPrestamo: [] };
  let n = 0;
  const id = (p) => `${p}${++n}`;
  const api = {
    estado: () => e,
    hoy: () => hoy,
    saldoCuenta: (c) => {
      let s = c.saldoInicial;
      for (const m of e.movimientos) {
        if (m.cuentaId === c.id) s += m.tipo === "ingreso" ? m.monto : -m.monto;
        if (m.tipo === "transferencia" && m.destinoId === c.id) s += m.monto;
      }
      return s;
    },
    agregarCuenta: (c) => e.cuentas.push({ id: id("cue"), ...c }),
    actualizarCuenta: (i, cambios) => (e.cuentas = e.cuentas.map((c) => (c.id === i ? { ...c, ...cambios } : c))),
    archivarCuenta: (i, a) => (e.cuentas = e.cuentas.map((c) => (c.id === i ? { ...c, archivada: a } : c))),
    crearPrestamo: (d) => {
      if (!e.cuentas.some((c) => c.id === CUENTA_PRESTAMOS_ID)) e.cuentas.push({ id: CUENTA_PRESTAMOS_ID, nombre: "Préstamos por cobrar", tipo: "prestamos", saldoInicial: 0 });
      const p = { id: id("pre"), persona: d.persona, fecha: d.fecha, capital: d.capital, cuentaId: d.cuentaId, ...(d.interes ? { interes: d.interes } : {}) };
      e.prestamos.push(p);
      e.movimientos.push(movimientoDePrestamo(p, id("mov")));
      return p.id;
    },
    registrarAbonoPrestamo: (pid, d) => {
      const p = e.prestamos.find((x) => x.id === pid);
      const err = validarAbono(estadoPrestamo(p, e.abonosPrestamo), d.capital, d.interes);
      if (err) return { ok: false, error: err };
      const a = { id: id("abo"), prestamoId: pid, ...d };
      e.abonosPrestamo.push(a);
      e.movimientos.push(...movimientosDeAbono(p, a, { capital: id("mov"), interes: id("mov") }));
      return { ok: true };
    },
  };
  return { e, api };
}
const efectivo = { id: "efectivo", nombre: "Efectivo", tipo: "efectivo", saldoInicial: 1000000 };
const nequi = { id: "nequi", nombre: "Nequi", tipo: "banco", saldoInicial: 0 };

test("los errores de tecleo encuentran la cuenta correcta", () => {
  const cuentas = [efectivo, { id: "d", nombre: "Daviplata", tipo: "banco", saldoInicial: 0 }];
  assert.equal(buscarCuentaBorrosa("davilpata", cuentas)?.id, "d");
  assert.equal(buscarCuentaBorrosa("DAVIPLATA", cuentas)?.id, "d");
  assert.equal(buscarCuentaBorrosa("bancolombia", cuentas), undefined);
});

test("saldo inicial de una cuenta que existe: cambia de verdad y lo comprueba", () => {
  const { e, api } = crear({ cuentas: [efectivo, nequi] });
  const r = ejecutarNueva({ tipo: "saldoCuenta", cuenta: "Nequi", saldo: 500000, modo: "inicial" }, api);
  assert.equal(r.ok, true);
  assert.equal(e.cuentas.find((c) => c.id === "nequi").saldoInicial, 500000);
  assert.match(r.texto, /\$500\.000/);
});

test("«cuenta» sobre una cuenta que ya existe ya no falla en silencio: ajusta el saldo inicial", () => {
  const { e, api } = crear({ cuentas: [efectivo, nequi] });
  const r = ejecutarNueva({ tipo: "cuenta", cuenta: { nombre: "Nequi", tipo: "banco", saldoInicial: 300000 } }, api);
  assert.equal(r.ok, true);
  assert.equal(e.cuentas.find((c) => c.id === "nequi").saldoInicial, 300000);
});

test("ajustar al saldo actual no cuenta como ingreso ni gasto", () => {
  const { e, api } = crear({ cuentas: [efectivo] });
  const r = ejecutarNueva({ tipo: "saldoCuenta", cuenta: "Efectivo", saldo: 800000, modo: "actual" }, api);
  assert.equal(r.ok, true);
  assert.equal(api.saldoCuenta(e.cuentas[0]), 800000);
  assert.equal(e.movimientos.length, 0);
});

test("saldo de una cuenta que no existe: la crea y lo cuenta", () => {
  const { e, api } = crear({ cuentas: [efectivo] });
  const r = ejecutarNueva({ tipo: "saldoCuenta", cuenta: "Daviplata", saldo: 200000, modo: "inicial" }, api);
  assert.equal(r.ok, true);
  assert.match(r.texto, /no existía/);
  assert.equal(e.cuentas.find((c) => c.nombre === "Daviplata").saldoInicial, 200000);
});

test("un saldo inválido se rechaza con explicación", () => {
  const { api } = crear({ cuentas: [efectivo] });
  const r = ejecutarNueva({ tipo: "saldoCuenta", cuenta: "Efectivo", saldo: -5, modo: "inicial" }, api);
  assert.equal(r.ok, false);
});

test("renombrar y archivar una cuenta", () => {
  const { e, api } = crear({ cuentas: [efectivo, nequi] });
  assert.equal(ejecutarNueva({ tipo: "editarCuenta", cuenta: "Nequi", nombre: "Nequi personal" }, api).ok, true);
  assert.equal(e.cuentas.find((c) => c.id === "nequi").nombre, "Nequi personal");
  assert.equal(ejecutarNueva({ tipo: "editarCuenta", cuenta: "Efectivo", nombre: "Nequi personal" }, api).ok, false);
  assert.equal(ejecutarNueva({ tipo: "editarCuenta", cuenta: "Efectivo", archivar: true }, api).ok, true);
  assert.equal(e.cuentas.find((c) => c.id === "efectivo").archivada, true);
});

test("préstamo desde una cuenta inexistente: la crea y deja el invariante de la cuenta interna", () => {
  const { e, api } = crear({ cuentas: [efectivo] });
  const r = ejecutarNueva({ tipo: "prestamo", persona: "Tía Marta", monto: 200000, cuenta: "Bancolombia" }, api);
  assert.equal(r.ok, true);
  assert.match(r.texto, /Creé la cuenta «Bancolombia»/);
  const interna = e.cuentas.find((c) => c.id === CUENTA_PRESTAMOS_ID);
  assert.equal(api.saldoCuenta(interna), 200000);
  assert.equal(api.saldoCuenta(e.cuentas.find((c) => c.nombre === "Bancolombia")), -200000);
});

test("cobro parcial y luego saldado; el saldo de la cuenta interna siempre cuadra", () => {
  const { e, api } = crear({ cuentas: [efectivo, nequi] });
  ejecutarNueva({ tipo: "prestamo", persona: "Tía Marta", monto: 200000, cuenta: "Efectivo" }, api);
  const r1 = ejecutarNueva({ tipo: "cobro", persona: "tia marta", monto: 50000 }, api);
  assert.equal(r1.ok, true);
  assert.match(r1.texto, /Aún te debe \$150\.000/);
  assert.equal(api.saldoCuenta(e.cuentas.find((c) => c.id === CUENTA_PRESTAMOS_ID)), 150000);
  const r2 = ejecutarNueva({ tipo: "cobro", persona: "Tía Marta", monto: 150000, cuenta: "Nequi" }, api);
  assert.match(r2.texto, /saldado/);
  assert.equal(api.saldoCuenta(e.cuentas.find((c) => c.id === "nequi")), 150000);
});

test("cobrar más de lo que se debe no registra nada", () => {
  const { e, api } = crear({ cuentas: [efectivo] });
  ejecutarNueva({ tipo: "prestamo", persona: "Juan", monto: 100000, cuenta: "Efectivo" }, api);
  const antes = e.movimientos.length;
  const r = ejecutarNueva({ tipo: "cobro", persona: "Juan", monto: 500000 }, api);
  assert.equal(r.ok, false);
  assert.equal(e.movimientos.length, antes);
});

test("cobrar a alguien sin préstamos explica quiénes sí deben", () => {
  const { api } = crear({ cuentas: [efectivo] });
  ejecutarNueva({ tipo: "prestamo", persona: "Juan", monto: 100000, cuenta: "Efectivo" }, api);
  const r = ejecutarNueva({ tipo: "cobro", persona: "Pedro", monto: 1000 }, api);
  assert.equal(r.ok, false);
  assert.match(r.texto, /Juan/);
});

test("el cobro reparte primero el interés pactado", () => {
  const { e, api } = crear({ cuentas: [efectivo] });
  ejecutarNueva({ tipo: "prestamo", persona: "Ana", monto: 500000, cuenta: "Efectivo", interes: 50000 }, api);
  ejecutarNueva({ tipo: "cobro", persona: "Ana", monto: 100000 }, api);
  const ab = e.abonosPrestamo[0];
  assert.deepEqual([ab.capital, ab.interes], [50000, 50000]);
});

test("consultas: gasto por categoría y periodo, saldo y deudas", () => {
  const cat = [{ id: "mercado", nombre: "Mercado", tipo: "gasto", color: "#fff" }];
  const movs = [
    { id: "1", fecha: "2026-12-02", monto: 100000, tipo: "gasto", descripcion: "a", cuentaId: "efectivo", categoriaId: "mercado" },
    { id: "2", fecha: "2026-12-05", monto: 50000, tipo: "gasto", descripcion: "b", cuentaId: "efectivo", categoriaId: "mercado" },
    { id: "3", fecha: "2026-11-20", monto: 70000, tipo: "gasto", descripcion: "c", cuentaId: "efectivo", categoriaId: "mercado" },
  ];
  const { api } = crear({ cuentas: [efectivo], categorias: cat, movimientos: movs });
  const g = ejecutarNueva({ tipo: "consulta", consulta: { que: "gasto", categoria: "mercado", periodo: "mes" } }, api);
  assert.match(g.texto, /\$150\.000/);
  assert.equal(g.cambio, false);
  assert.match(ejecutarNueva({ tipo: "consulta", consulta: { que: "gasto", categoria: "mercado", periodo: "mes_pasado" } }, api).texto, /\$70\.000/);
  assert.match(ejecutarNueva({ tipo: "consulta", consulta: { que: "saldo", cuenta: "efectivo" } }, api).texto, /\$780\.000/);
  assert.equal(ejecutarNueva({ tipo: "consulta", consulta: { que: "gasto", categoria: "inexistente" } }, api).ok, false);
  assert.match(ejecutarNueva({ tipo: "consulta", consulta: { que: "deudas" } }, api).texto, /Nadie te debe/);
});

test("rangos de periodo", () => {
  assert.deepEqual(rangoPeriodo("mes", "2026-12-07"), { desde: "2026-12-01", hasta: "2026-12-07", etiqueta: "este mes" });
  assert.equal(rangoPeriodo("mes_pasado", "2026-01-15").desde, "2025-12-01");
  assert.equal(rangoPeriodo("semana", "2026-12-07").desde, "2026-12-07"); // lunes
  assert.equal(rangoPeriodo("semana", "2026-12-10").desde, "2026-12-07");
});

test("detecta cuando el texto da algo por hecho", () => {
  assert.equal(afirmaHaberHecho("Listo, ya pasé los 250 mil a Daviplata."), true);
  assert.equal(afirmaHaberHecho("Registré el almuerzo."), true);
  assert.equal(afirmaHaberHecho("Dime cuánto fue exactamente."), false);
  assert.equal(afirmaHaberHecho("Va, el almuerzo va a Restaurantes."), false);
});

test("tipos que no son de este módulo se dejan pasar", () => {
  const { api } = crear({ cuentas: [efectivo] });
  assert.equal(ejecutarNueva({ tipo: "movimiento" }, api), null);
  assert.equal(ejecutarNueva({ tipo: "marcarHabito" }, api), null);
});
