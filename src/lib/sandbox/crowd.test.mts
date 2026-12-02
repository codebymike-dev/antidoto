import { test } from "node:test";
import assert from "node:assert/strict";
import {
  activityPersonas,
  elapsedFraction,
  livePersonas,
  planLiveAnswer,
  planRiskAnswer,
  risksDoneAt,
  SIM_MUNICIPIOS,
  type SimQuestion,
} from "./crowd.ts";
import { lugar } from "../colombia.ts";
import { normalizeNickname } from "../live-engine.ts";

const quiz: SimQuestion = { position: 1, type: "quiz", options: [{ correct: false }, { correct: true }, { correct: false }, { correct: false }] };

test("la misma semilla da el mismo grupo: dos pasos a la vez deciden igual", () => {
  const a = livePersonas(42, 50, "mixto", "goteo", 10);
  const b = livePersonas(42, 50, "mixto", "goteo", 10);
  assert.deepEqual(a, b);
  assert.deepEqual(planLiveAnswer(42, a[3], quiz, "mixto"), planLiveAnswer(42, b[3], quiz, "mixto"));
});

test("los apodos son únicos (sin distinguir mayúsculas) y válidos para la partida", () => {
  const people = livePersonas(7, 100, "mixto", "golpe", 5);
  const keys = new Set(people.map((p) => p.nickname.toLocaleLowerCase("es")));
  assert.equal(keys.size, 100);
  for (const p of people) assert.equal(normalizeNickname(p.nickname).ok, true, p.nickname);
});

test("todos a la vez: casi todos entran en los primeros segundos", () => {
  const people = livePersonas(3, 100, "mixto", "golpe", 5);
  const early = people.filter((p) => p.joinDelayMs <= 5000).length;
  assert.ok(early >= 90, `entraron temprano ${early}`);
});

test("van llegando: la entrada se reparte y alguno llega tarde", () => {
  const people = livePersonas(3, 100, "mixto", "goteo", 5);
  assert.ok(people.some((p) => p.joinDelayMs > 30_000));
  assert.ok(people.some((p) => p.joinDelayMs < 5_000));
});

test("un grupo atento acierta más que uno disperso", () => {
  const rate = (crowd: "atento" | "disperso") => {
    const people = livePersonas(11, 100, crowd, "golpe", 10);
    let hits = 0;
    let answers = 0;
    for (let position = 1; position <= 10; position++) {
      for (const p of people) {
        const plan = planLiveAnswer(11, p, { ...quiz, position }, crowd);
        if (!plan || !("optionIndex" in plan)) continue;
        answers++;
        if (plan.optionIndex === 1) hits++;
      }
    }
    return hits / answers;
  };
  assert.ok(rate("atento") > rate("disperso") + 0.2, `${rate("atento")} vs ${rate("disperso")}`);
});

test("las respuestas caen dentro del tiempo y con opciones válidas", () => {
  for (const p of livePersonas(5, 60, "disperso", "goteo", 8)) {
    for (const type of ["quiz", "vf", "encuesta", "nube"] as const) {
      const q: SimQuestion = { position: 2, type, options: type === "nube" ? [] : type === "vf" ? [{ correct: true }, { correct: false }] : quiz.options };
      const plan = planLiveAnswer(5, p, q, "disperso");
      if (!plan) continue;
      assert.ok(plan.atFraction > 0 && plan.atFraction < 1);
      if ("optionIndex" in plan) assert.ok(plan.optionIndex >= 0 && plan.optionIndex < q.options.length);
      else assert.ok(plan.text.length > 0);
    }
  }
});

test("quien se va deja de responder después de su pregunta", () => {
  const people = livePersonas(9, 200, "disperso", "golpe", 10);
  const leaver = people.find((p) => p.dropAfter !== null)!;
  assert.ok(leaver);
  assert.equal(planLiveAnswer(9, leaver, { ...quiz, position: leaver.dropAfter! + 1 }, "disperso"), null);
});

test("el tiempo corrido descuenta pausas: se mide contra el fin de la pregunta", () => {
  assert.equal(elapsedFraction(10_000, 30_000, 20_000), 0);
  assert.equal(elapsedFraction(20_000, 30_000, 20_000), 0.5);
  assert.equal(elapsedFraction(40_000, 30_000, 20_000), 1);
});

test("actividad: nombres con nombre y apellido, únicos, y municipios que existen", () => {
  const people = activityPersonas(1, 300, "mixto", 9);
  assert.equal(new Set(people.map((p) => p.name.toLocaleLowerCase("es"))).size, 300);
  for (const p of people) {
    assert.ok(p.name.split(" ").length >= 2, p.name);
    assert.ok(p.cargo >= 0 && p.cargo < 9);
  }
  for (const [code] of SIM_MUNICIPIOS) assert.ok(lugar(code), code);
});

test("actividad: el avance crece con el tiempo y quien abandona no termina", () => {
  const people = activityPersonas(2, 200, "disperso", 0);
  for (const p of people) {
    let prev = 0;
    for (let t = 0; t <= 1.0001; t += 0.05) {
      const done = risksDoneAt(p, t, 37);
      assert.ok(done >= prev);
      prev = done;
    }
    if (p.quitAt === null) assert.equal(risksDoneAt(p, 1, 37), 37);
    else assert.ok(risksDoneAt(p, 1, 37) < 37);
  }
});

test("actividad: la respuesta a un riesgo es la correcta, otra opción o rendirse", () => {
  const [p] = activityPersonas(4, 1, "mixto", 0);
  for (let k = 0; k < 40; k++) {
    const r = planRiskAnswer(4, p, `r${k}`, 2);
    assert.ok(r === null || [0, 1, 2].includes(r));
  }
});
