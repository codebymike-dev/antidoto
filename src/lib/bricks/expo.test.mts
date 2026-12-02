import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ARGUMENT,
  cleanArgument,
  clampExpo,
  durationLabel,
  effectiveTimeLimit,
  fitGrid,
  formatClock,
  paragraphs,
  parseBuildTime,
  parseExpoTime,
  validateArgument,
} from "./expo.ts";

test("el tiempo para construir llega en minutos y se guarda en segundos", () => {
  assert.deepEqual(parseBuildTime("6", false), { ok: true, value: 360 });
  assert.deepEqual(parseBuildTime("1,5", false), { ok: true, value: 90 });
  assert.deepEqual(parseBuildTime("  ", true), { ok: true, value: null }, "sin reloj no mira los minutos");
  assert.ok(!parseBuildTime("", false).ok);
  assert.ok(!parseBuildTime("abc", false).ok);
  assert.ok(!parseBuildTime("0.25", false).ok, "menos de 30 s");
  assert.ok(!parseBuildTime("121", false).ok, "más de dos horas");
});

test("el tiempo para exponer va en segundos enteros dentro del rango", () => {
  assert.deepEqual(parseExpoTime("60"), { ok: true, value: 60 });
  assert.ok(!parseExpoTime("10").ok);
  assert.ok(!parseExpoTime("901").ok);
  assert.ok(!parseExpoTime("1.5").ok);
  assert.equal(clampExpo(5), 15);
  assert.equal(clampExpo(5000), 900);
  assert.equal(clampExpo(74.6), 75);
});

test("el tiempo del código manda sobre el del reto, también para quitar el reloj", () => {
  assert.equal(effectiveTimeLimit(360, undefined), 360);
  assert.equal(effectiveTimeLimit(360, 600), 600);
  assert.equal(effectiveTimeLimit(360, null), null);
  assert.equal(effectiveTimeLimit(null, 300), 300);
});

test("la argumentación conserva los párrafos y limpia lo demás", () => {
  assert.equal(cleanArgument("  Hola   mundo \r\n\r\n\r\n\r\nSegundo\t párrafo  "), "Hola mundo\n\nSegundo párrafo");
  assert.deepEqual(paragraphs("Uno\n\nDos\n\n\nTres"), ["Uno", "Dos", "Tres"]);
  assert.deepEqual(paragraphs(null), []);
});

test("la argumentación pide un par de párrafos, no una línea ni una carta", () => {
  assert.ok(!validateArgument("").ok);
  assert.ok(!validateArgument("Muy corta").ok);
  assert.ok(!validateArgument("x".repeat(ARGUMENT.max + 1)).ok);
  const text = `${"La base es el equipo. ".repeat(6)}\n\n${"El puente es la confianza. ".repeat(4)}`;
  const ok = validateArgument(text);
  assert.ok(ok.ok);
  if (ok.ok) assert.equal(paragraphs(ok.value).length, 2);
});

test("la cuadrícula usa las tarjetas más grandes que caben en la pantalla", () => {
  const opts = { aspect: 0.9, gap: 16, minTile: 160 };
  const one = fitGrid(1, 1600, 900, opts);
  assert.equal(one.cols, 1);
  assert.ok(one.tile * 0.9 <= 900);
  const twelve = fitGrid(12, 1600, 900, opts);
  assert.equal(twelve.scroll, false);
  assert.ok(twelve.rows * twelve.tile * 0.9 + (twelve.rows - 1) * 16 <= 900, "cabe en alto");
  assert.ok(twelve.cols * twelve.tile + (twelve.cols - 1) * 16 <= 1600, "cabe en ancho");
  // Doscientas obras no caben a 160 px: se desplaza con el tamaño mínimo.
  const many = fitGrid(200, 1600, 900, opts);
  assert.equal(many.scroll, true);
  assert.ok(many.tile >= 160);
  assert.deepEqual(fitGrid(0, 1600, 900, opts).rows, 0);
});

test("relojes y duraciones se leen como en el proyector", () => {
  assert.equal(formatClock(75_000), "1:15");
  assert.equal(formatClock(-5), "0:00");
  assert.equal(formatClock(59_001), "1:00");
  assert.equal(durationLabel(45), "45 s");
  assert.equal(durationLabel(120), "2 min");
  assert.equal(durationLabel(90), "1 min 30 s");
});
