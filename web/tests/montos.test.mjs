import test from "node:test";
import assert from "node:assert/strict";
import { parsearMontoDetalle } from "../src/lib/parseo.ts";
import { aclararMonto, lecturasDeMontos } from "../src/lib/montos-ia.ts";

const monto = (t) => parsearMontoDetalle(t)?.monto;

test("números sin unidad: la lectura habitual en COP son miles", () => {
  assert.equal(monto("domicilio 23"), 23000);
  assert.equal(monto("pasa 250"), 250000);
  assert.equal(monto("gaseosa 500"), 500); // cien redondo: pesos
});

test("pesos exactos con $, «pesos» o «cop»", () => {
  assert.equal(monto("dulce $50"), 50);
  assert.equal(monto("dulce 50$"), 50);
  assert.equal(monto("dulce 50 pesos"), 50);
  assert.equal(monto("pasaje 250 cop"), 250);
  assert.equal(monto("chicle $1"), 1);
});

test("sufijos y jerga", () => {
  assert.equal(monto("cena 35k"), 35000);
  assert.equal(monto("cena 35 mil"), 35000);
  assert.equal(monto("arriendo 1,2 millones"), 1200000);
  assert.equal(monto("pago 3 lucas"), 3000);
  assert.equal(monto("moto 2 palos"), 2000000);
  assert.equal(monto("salario 2,5m"), 2500000);
});

test("una lectura exacta no ofrece alternativa", () => {
  assert.equal(parsearMontoDetalle("dulce $50")?.alternativo, null);
  assert.equal(parsearMontoDetalle("dulce 50 pesos")?.alternativo, null);
});

test("el caso real: «pasa 250 a daviplata» con la IA proponiendo 250", () => {
  const a = aclararMonto("pásame 250 a daviplata", [250]);
  assert.ok(a);
  assert.match(a.pregunta, /\$250\.000/);
  assert.match(a.pregunta, /\$250/);
  assert.deepEqual(a.opciones.map((o) => o.mensaje), ["pásame 250000 pesos a daviplata", "pásame 250 pesos a daviplata"]);
});

test("no pregunta si la IA interpretó lo habitual (250.000)", () => {
  assert.equal(aclararMonto("pásame 250 a daviplata", [250000]), null);
});

test("no pregunta cuando el usuario fue explícito", () => {
  assert.equal(aclararMonto("pásame 250 pesos a daviplata", [250]), null);
  assert.equal(aclararMonto("pásame $250 a daviplata", [250]), null);
  assert.equal(aclararMonto("pásame 250k a daviplata", [250000]), null);
});

test("fechas y horas no se confunden con montos", () => {
  assert.deepEqual(lecturasDeMontos("el 2026-12-07 a las 7:30"), []);
  assert.equal(lecturasDeMontos("gasté 40 en el parqueadero")[0].valor, 40000);
});

test("un monto que no sale del mensaje no se cuestiona", () => {
  assert.equal(aclararMonto("anota el almuerzo", [18000]), null);
});

test("números con puntos de miles son exactos", () => {
  assert.equal(aclararMonto("pagué 25.000 de luz", [25000]), null);
});
