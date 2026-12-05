import test from "node:test";
import assert from "node:assert/strict";
import { fusionar, canon } from "../src/lib/fusion.ts";

const mov = (id, monto = 1000, extra = {}) => ({ id, monto, descripcion: "x" + id, ...extra });
const base = { _v: 4, movimientos: [mov("a"), mov("b"), mov("c")], notasDiarias: { "2026-12-01": "hola" } };

test("cada lado añade un registro distinto: quedan los dos", () => {
  const l = { ...base, movimientos: [...base.movimientos, mov("L")] };
  const r = { ...base, movimientos: [...base.movimientos, mov("R")] };
  const f = fusionar(base, l, r, true);
  assert.deepEqual(f.movimientos.map((m) => m.id).sort(), ["L", "R", "a", "b", "c"]);
});

test("uno borra, el otro edita otro registro: se respetan ambos", () => {
  const l = { ...base, movimientos: base.movimientos.filter((m) => m.id !== "a") };
  const r = { ...base, movimientos: base.movimientos.map((m) => (m.id === "b" ? { ...m, monto: 5 } : m)) };
  const f = fusionar(base, l, r, false);
  assert.deepEqual(f.movimientos.map((m) => [m.id, m.monto]), [["b", 5], ["c", 1000]]);
});

test("mismo registro editado en los dos: gana el más reciente", () => {
  const l = { ...base, movimientos: base.movimientos.map((m) => (m.id === "a" ? { ...m, monto: 111 } : m)) };
  const r = { ...base, movimientos: base.movimientos.map((m) => (m.id === "a" ? { ...m, monto: 222 } : m)) };
  assert.equal(fusionar(base, l, r, true).movimientos.find((m) => m.id === "a").monto, 111);
  assert.equal(fusionar(base, l, r, false).movimientos.find((m) => m.id === "a").monto, 222);
});

test("uno borra un registro que el otro editó: gana el más reciente", () => {
  const l = { ...base, movimientos: base.movimientos.filter((m) => m.id !== "a") };
  const r = { ...base, movimientos: base.movimientos.map((m) => (m.id === "a" ? { ...m, monto: 9 } : m)) };
  assert.equal(fusionar(base, l, r, true).movimientos.some((m) => m.id === "a"), false);
  assert.equal(fusionar(base, l, r, false).movimientos.some((m) => m.id === "a"), true);
});

test("mapas por clave: dos días distintos se conservan", () => {
  const l = { ...base, notasDiarias: { ...base.notasDiarias, "2026-12-02": "local" } };
  const r = { ...base, notasDiarias: { ...base.notasDiarias, "2026-12-03": "remoto" } };
  assert.deepEqual(fusionar(base, l, r, true).notasDiarias, { "2026-12-01": "hola", "2026-12-02": "local", "2026-12-03": "remoto" });
});

test("registros de hábitos se identifican por hábito y fecha", () => {
  const b = { habitosLogs: [{ habitoId: "h", fecha: "2026-12-01", valor: 1 }] };
  const l = { habitosLogs: [...b.habitosLogs, { habitoId: "h", fecha: "2026-12-02", valor: 1 }] };
  const r = { habitosLogs: [...b.habitosLogs, { habitoId: "h", fecha: "2026-12-03", valor: 1 }] };
  assert.equal(fusionar(b, l, r, true).habitosLogs.length, 3);
});

test("objetos sueltos (ajustes) se fusionan campo a campo", () => {
  const b = { ajustes: { tema: "oscuro", fuente: "nunito" } };
  const l = { ajustes: { tema: "claro", fuente: "nunito" } };
  const r = { ajustes: { tema: "oscuro", fuente: "poppins" } };
  assert.deepEqual(fusionar(b, l, r, true).ajustes, { tema: "claro", fuente: "poppins" });
});

test("sin base: se unen los registros y en choque gana el más reciente", () => {
  const l = { movimientos: [mov("a", 1), mov("L")] };
  const r = { movimientos: [mov("a", 2), mov("R")] };
  const f = fusionar(null, l, r, false);
  assert.deepEqual(f.movimientos.map((m) => [m.id, m.monto]), [["a", 2], ["R", 1000], ["L", 1000]]);
});

test("sin cambios en ninguno: el resultado es idéntico", () => {
  assert.equal(canon(fusionar(base, base, base, true)), canon(base));
});

test("el orden de las claves no importa al comparar", () => {
  assert.equal(canon({ a: 1, b: { x: 1, y: 2 } }), canon({ b: { y: 2, x: 1 }, a: 1 }));
});

test("el mismo extracto importado en dos dispositivos no se duplica", () => {
  const b = { movimientos: [] };
  const fila = (id, hash) => ({ id, hash, monto: 5 });
  const l = { movimientos: [fila("L1", "h1"), fila("L2", "h2"), fila("L3", "h2#1")] };
  const r = { movimientos: [fila("R1", "h1"), fila("R2", "h2"), fila("R3", "h2#1")] };
  const f = fusionar(b, l, r, true);
  assert.deepEqual(f.movimientos.map((m) => m.id), ["R1", "R2", "R3"]);
});

test("movimientos manuales sin hash nunca se descartan", () => {
  const f = fusionar({ movimientos: [] }, { movimientos: [mov("L")] }, { movimientos: [mov("R")] }, true);
  assert.equal(f.movimientos.length, 2);
});
