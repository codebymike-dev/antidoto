import { test } from "node:test";
import assert from "node:assert/strict";
import { simVote, teamPlan, type PlanInput } from "./builders.ts";
import { getTeamMode, teamBase, applyTeamOp, parcelFor, phoneArea } from "../bricks/team.ts";
import { getKit, kitStock, overStock } from "../bricks/kits.ts";
import { BrickWorld } from "../bricks/world.ts";

function input(modeKey: string, teamSize: number, position: number, kit?: string): PlanInput {
  const mode = getTeamMode(modeKey)!;
  const k = kit ? getKit(kit) : null;
  return {
    play: mode.play,
    base: teamBase(mode, teamSize),
    teamSize,
    position,
    seed: 12345 + position,
    maxPieces: mode.maxPieces,
    stock: k ? kitStock(k) : null,
    skill: 0.6,
  };
}

for (const [mode, size] of [["torre-equipos", 4], ["obra-equipo", 4], ["obra-equipo", 3], ["relevo", 4], ["telefono-roto", 2]] as const) {
  test(`el plan de ${mode} (${size}) arma una obra válida en orden`, () => {
    for (let position = 0; position < 6; position++) {
      const inp = input(mode, size, position);
      const steps = teamPlan(inp);
      assert.ok(steps.length >= (mode === "telefono-roto" ? 6 : 20), `${mode} pos ${position}: solo ${steps.length} piezas`);
      const world = new BrickWorld(inp.base);
      for (const s of steps) {
        const parcel = s.slot !== null && inp.play === "parcelas" ? parcelFor(s.slot) : s.round !== null ? phoneArea(s.round) : null;
        assert.equal(applyTeamOp(world, { t: "add", brick: s.brick }, { base: inp.base, maxPieces: inp.maxPieces, parcel }), null);
      }
      assert.equal(world.floating().size, 0);
      if (mode === "torre-equipos") assert.ok(steps.length <= 30);
      if (position === 0) console.log(mode, size, steps.length);
    }
  });
}

test("con kit, el plan no pasa de lo que trae la bolsa", () => {
  for (const kit of ["pato", "window-exploration", "starter"]) {
    const k = getKit(kit);
    if (!k) continue;
    const inp = input("obra-equipo", 3, 0, kit);
    const steps = teamPlan(inp);
    assert.ok(steps.length > 0, kit);
    assert.equal(overStock(kitStock(k), steps.map((s) => s.brick)), false);
    console.log("kit", kit, steps.length);
  }
});

test("nadie vota por su propia obra", () => {
  for (let i = 0; i < 50; i++) assert.notEqual(simVote(7, i, "ingenio", [1, 2, 3], 2), 2);
  assert.equal(simVote(7, 0, "ingenio", [2], 2), null);
});
