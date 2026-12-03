import { test } from "node:test";
import assert from "node:assert/strict";
import { connector } from "./guide-geometry.ts";

const hole = { top: 100, left: 300, width: 200, height: 40 };

test("con el globo debajo, el trazo sale de su borde de arriba y llega bajo el elemento", () => {
  const c = connector(hole, { top: 200, left: 280, width: 360, height: 380 })!;
  assert.equal(c.ay, 200);
  assert.equal(c.by, 144);
  assert.equal(c.bx, 400);
  assert.ok(c.d.startsWith("M400 200 C"));
});

test("con el globo encima, sale de su borde de abajo y llega sobre el elemento", () => {
  const c = connector({ ...hole, top: 600 }, { top: 100, left: 280, width: 360, height: 380 })!;
  assert.equal(c.ay, 480);
  assert.equal(c.by, 596);
});

test("con el globo al lado, el trazo es horizontal hacia el borde del elemento", () => {
  const c = connector(hole, { top: 60, left: 600, width: 360, height: 380 })!;
  assert.equal(c.ax, 600);
  assert.equal(c.bx, 504);
  assert.equal(c.by, 120);
  const left = connector({ ...hole, left: 900 }, { top: 60, left: 300, width: 360, height: 380 })!;
  assert.equal(left.ax, 660);
  assert.equal(left.bx, 896);
});

test("el punto de salida queda dentro del globo aunque el elemento esté lejos a un lado", () => {
  const c = connector({ top: 100, left: 1200, width: 80, height: 40 }, { top: 200, left: 100, width: 360, height: 300 })!;
  assert.ok(c.ax >= 128 && c.ax <= 432);
});

test("sin trazo si el globo se monta sobre el elemento", () => {
  assert.equal(connector(hole, { top: 110, left: 320, width: 360, height: 380 }), null);
});
