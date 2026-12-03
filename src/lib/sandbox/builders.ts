// Modo demo: qué construye cada equipo simulado en una sala de Bricks Serious Play. Son figuras
// reconocibles (torres, casas, árboles, una plaza con fuente, la copia del modelo secreto) para
// que el proyector se vea como una sala de verdad y no como piezas tiradas al azar.
//
// Todo sale de la semilla: el servidor recalcula el plan en cada paso y llega siempre al mismo.
// Cada pieza del plan ya pasó por las mismas reglas que el servidor aplica a un celular
// (applyTeamOp): parcela, presupuesto, kit, apoyo y choques. Lo que no cabe se descarta aquí.
// Sin "server-only": las pruebas lo importan directo.

import { hash } from "./crowd.ts";
import { applyTeamOp, parcelFor, phoneArea, phoneModel, PARCEL_W, type Parcel, type TeamPlay } from "../bricks/team.ts";
import { BRICK_COLORS, colorIndex } from "../bricks/palette.ts";
import { PARTS, partByKey } from "../bricks/parts.ts";
import { stockKey, type Stock } from "../bricks/kits.ts";
import { BrickWorld, type Brick, type Rot } from "../bricks/world.ts";

export interface PlanStep {
  brick: Brick;
  /**
   * Quién la pone. Parcelas: el puesto dueño de la franja. Teléfono Roto: la ronda (0 o 1), que
   * decide quién construye. Juntos y relevo: null, la pone quien esté disponible.
   */
  slot: number | null;
  round: 0 | 1 | null;
  /** Va después de la consigna sorpresa (el puente del Relevo). */
  late: boolean;
}

export interface PlanInput {
  play: TeamPlay;
  base: number;
  teamSize: number;
  position: number;
  seed: number;
  maxPieces: number | null;
  stock: Stock | null;
  /** 0..1: qué tan fiel copia el modelo secreto quien construye en Teléfono Roto. */
  skill: number;
}

type Draft = { part: string; color: string; x: number; y: number; z: number; rot?: Rot };

const B = 3; // placas por ladrillo

// --- Piezas sueltas ---------------------------------------------------------------------------

/** Fila de ladrillos 1x2 (con 1x1 en los huecos) a lo largo de x o de z, trabados por capa. */
function wallLine(axis: "x" | "z", from: number, to: number, fixed: number, y: number, layer: number, color: string): Draft[] {
  const out: Draft[] = [];
  let c = from;
  if (layer % 2 === 1 && to - from >= 1) {
    out.push(axis === "x" ? { part: "ladrillo-1x1", color, x: c, y, z: fixed } : { part: "ladrillo-1x1", color, x: fixed, y, z: c });
    c++;
  }
  for (; c <= to; c += 2) {
    if (c + 1 <= to) out.push(axis === "x" ? { part: "ladrillo-1x2", color, x: c, y, z: fixed } : { part: "ladrillo-1x2", color, x: fixed, y, z: c, rot: 1 });
    else out.push(axis === "x" ? { part: "ladrillo-1x1", color, x: c, y, z: fixed } : { part: "ladrillo-1x1", color, x: fixed, y, z: c });
  }
  return out;
}

/** Casa de 6x6: muros de tres hileras con ventanales, losa y techo a dos aguas. */
function house(ox: number, oz: number, wall: string, roof: string, salt: number): Draft[] {
  const out: Draft[] = [];
  for (let layer = 0; layer < 3; layer++) {
    const y = layer * B;
    // Frente: esquinas de 1x1 a lado y lado del ventanal.
    out.push({ part: "ladrillo-1x1", color: wall, x: ox, y, z: oz }, { part: "ladrillo-1x1", color: wall, x: ox + 5, y, z: oz });
    // Fondo: un 1x2 a cada lado de la ventana.
    out.push({ part: "ladrillo-1x2", color: wall, x: ox, y, z: oz + 5 }, { part: "ladrillo-1x2", color: wall, x: ox + 4, y, z: oz + 5 });
    out.push(...wallLine("z", oz + 1, oz + 4, ox, y, layer, wall));
    out.push(...wallLine("z", oz + 1, oz + 4, ox + 5, y, layer, wall));
  }
  // Los ventanales van al final de los muros: así la casa no empieza con marcos sueltos.
  out.push({ part: "ventana-1x4x3", color: "Transparente", x: ox + 1, y: 0, z: oz });
  out.push({ part: "ventana-1x2x3", color: "Transparente", x: ox + 2, y: 0, z: oz + 5 });
  out.push({ part: "placa-6x6", color: "Gris piedra claro", x: ox, y: 3 * B, z: oz });
  // La inclinada sube hacia z = 0 sin girar: el faldón del frente va girado para subir hacia el centro.
  out.push({ part: "inclinada-4x2", color: roof, x: ox + 1, y: 3 * B + 1, z: oz + 1, rot: 2 });
  out.push({ part: "inclinada-4x2", color: roof, x: ox + 1, y: 3 * B + 1, z: oz + 3 });
  if (salt % 2 === 0) out.push({ part: "ladrillo-1x1", color: "Rojo brillante", x: ox + 4, y: 3 * B + 1, z: oz + 4 });
  return out;
}

/** Árbol: tronco redondo, copa de placa y ladrillos verdes, a veces con una fruta. */
function tree(ox: number, oz: number, salt: number): Draft[] {
  const leaf = salt % 3 === 0 ? "Verde lima" : "Verde";
  const out: Draft[] = [
    { part: "ladrillo-redondo-2x2", color: "Marrón rojizo", x: ox + 1, y: 0, z: oz + 1 },
    { part: "ladrillo-redondo-2x2", color: "Marrón rojizo", x: ox + 1, y: B, z: oz + 1 },
    { part: "placa-4x4", color: leaf, x: ox, y: 2 * B, z: oz },
    { part: "ladrillo-2x2", color: leaf, x: ox + 1, y: 2 * B + 1, z: oz + 1 },
    { part: "ladrillo-1x1", color: leaf, x: ox + 1, y: 3 * B + 1, z: oz + 1 },
  ];
  if (salt % 2 === 0) out.push({ part: "ladrillo-1x1", color: "Naranja brillante", x: ox + 3, y: 2 * B + 1, z: oz });
  return out;
}

/** Banca de parque: dos patas, asiento y espaldar. */
function bench(ox: number, oz: number): Draft[] {
  return [
    { part: "ladrillo-1x1", color: "Gris piedra oscuro", x: ox, y: 0, z: oz },
    { part: "ladrillo-1x1", color: "Gris piedra oscuro", x: ox + 3, y: 0, z: oz },
    { part: "placa-1x4", color: "Turrón medio", x: ox, y: B, z: oz },
    { part: "ladrillo-1x4", color: "Turrón medio", x: ox, y: B + 1, z: oz + 1 },
    { part: "placa-1x4", color: "Turrón medio", x: ox, y: B, z: oz + 1 },
  ];
}

/** Poste de luz: columna de 1x1 con la lámpara arriba. */
function lamp(ox: number, oz: number): Draft[] {
  return [
    { part: "ladrillo-redondo-1x1", color: "Negro", x: ox, y: 0, z: oz },
    { part: "ladrillo-redondo-1x1", color: "Negro", x: ox, y: B, z: oz },
    { part: "ladrillo-redondo-1x1", color: "Negro", x: ox, y: 2 * B, z: oz },
    { part: "placa-redonda-1x1", color: "Amarillo transparente", x: ox, y: 3 * B, z: oz },
  ];
}

/** Edificio de oficinas de 4x4: pisos de ladrillos 2x4 cruzados con ventanales. */
function office(ox: number, oz: number, color: string, floors: number): Draft[] {
  const out: Draft[] = [];
  for (let f = 0; f < floors; f++) {
    const y = f * B;
    if (f % 2 === 0) {
      out.push({ part: "ladrillo-2x4", color, x: ox, y, z: oz });
      out.push({ part: "ladrillo-2x4", color, x: ox, y, z: oz + 2 });
    } else {
      out.push({ part: "ladrillo-2x4", color, x: ox, y, z: oz, rot: 1 });
      out.push({ part: "ladrillo-2x4", color, x: ox + 2, y, z: oz, rot: 1 });
    }
  }
  out.push({ part: "placa-4x4", color: "Gris piedra oscuro", x: ox, y: floors * B, z: oz });
  out.push({ part: "ladrillo-1x2", color: "Azul claro transparente", x: ox + 1, y: floors * B + 1, z: oz + 1 });
  return out;
}

// --- Planes por modo -----------------------------------------------------------------------------

const ACCENTS = ["Azul brillante", "Amarillo brillante", "Rojo brillante", "Verde", "Naranja brillante", "Blanco", "Azul celeste oscuro", "Lavanda media"];
const WALLS = ["Blanco", "Beige", "Amarillo brillante", "Azul celeste medio", "Coral", "Verde arena"];
const ROOFS = ["Rojo brillante", "Azul oscuro", "Gris piedra oscuro", "Marrón rojizo"];
/**
 * Entero en [0, n). FNV casi no cambia cuando solo cambia el último carácter (el puesto 0 o 1),
 * así que se pasa por el mezclador final de MurmurHash3 antes de usarlo.
 */
export function mixedChance(...salt: (string | number)[]): number {
  let h = hash(...salt);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 0x100000000;
}
const roll = (n: number, ...salt: (string | number)[]) => Math.floor(mixedChance(...salt) * n);
const pick = <T,>(list: readonly T[], ...salt: (string | number)[]) => list[roll(list.length, ...salt)];

/** La Torre: base ancha de 2x4 cruzados, se angosta al subir y remata con una punta. */
function towerPlan(input: PlanInput): Draft[] {
  const { seed, position, base } = input;
  const c = Math.floor(base / 2) - 2;
  const a = pick(ACCENTS, seed, "ta", position);
  const b = pick(ACCENTS, seed, "tb", position);
  const style = roll(3, seed, "tstyle", position);
  const out: Draft[] = [];
  const wide = style === 0 ? 3 : style === 1 ? 2 : 1;
  let y = 0;
  for (let l = 0; l < wide; l++, y += B) {
    const color = l % 2 ? b : a;
    if (l % 2 === 0) {
      out.push({ part: "ladrillo-2x4", color, x: c, y, z: c });
      out.push({ part: "ladrillo-2x4", color, x: c, y, z: c + 2 });
    } else {
      out.push({ part: "ladrillo-2x4", color, x: c, y, z: c, rot: 1 });
      out.push({ part: "ladrillo-2x4", color, x: c + 2, y, z: c, rot: 1 });
    }
  }
  // Cuerpo: un 2x2 por capa, centrado, en colores que se alternan; quien arriesga lo corre un poco.
  const lean = style === 2 ? 1 : 0;
  for (let l = 0; out.length < 27; l++, y += B) {
    const shift = lean && l % 4 === 3 ? 1 : 0;
    out.push({ part: "ladrillo-2x2", color: l % 3 === 2 ? "Blanco" : l % 2 ? b : a, x: c + 1, y, z: c + 1 + shift });
  }
  out.push({ part: "ladrillo-redondo-1x1", color: "Blanco", x: c + 1, y, z: c + 1 });
  out.push({ part: "ladrillo-redondo-1x1", color: b, x: c + 1, y: y + B, z: c + 1 });
  out.push({ part: "placa-redonda-1x1", color: "Amarillo brillante", x: c + 1, y: y + 2 * B, z: c + 1 });
  return out;
}

/** Obra en Equipo: cada puesto arma algo en su franja y lo une con un camino al de al lado. */
function parcelPlan(input: PlanInput, slot: number): Draft[] {
  const { seed, position, base } = input;
  const ox = slot * PARCEL_W;
  const oz = Math.max(0, Math.floor(base / 2) - 4);
  const kind = roll(4, seed, "pk", position, slot);
  const out: Draft[] = [];
  // Camino del frente: placas grises que cruzan la franja entera.
  for (let x = ox; x < ox + PARCEL_W; x += 4) out.push({ part: "placa-2x4", color: "Gris piedra claro", x, y: 0, z: oz + 7 });
  if (kind === 0) out.push(...house(ox + 1, oz, pick(WALLS, seed, "w", position, slot), pick(ROOFS, seed, "r", position, slot), slot));
  else if (kind === 1) out.push(...office(ox + 2, oz + 1, pick(ACCENTS, seed, "o", position, slot), 4 + (roll(4, seed, "fl", position, slot))));
  else if (kind === 2) {
    out.push(...tree(ox, oz, slot + position));
    out.push(...tree(ox + 4, oz + 2, slot + position + 1));
    out.push(...bench(ox + 2, oz + 5));
  } else {
    out.push(...office(ox + 1, oz, "Gris piedra claro", 2));
    out.push(...lamp(ox + 6, oz + 1));
    out.push(...bench(ox + 1, oz + 5));
  }
  // La unión con el vecino de la derecha: una placa que monta sobre la frontera del camino.
  if (slot < input.teamSize - 1) out.push({ part: "placa-1x4", color: "Amarillo brillante", x: ox + PARCEL_W - 2, y: 1, z: oz + 8 });
  return out;
}

/** Relevo: una plaza con fuente, árboles y bancas; tras la sorpresa, un puente que une dos lados. */
function plazaPlan(input: PlanInput): { early: Draft[]; late: Draft[] } {
  const { seed, position, base } = input;
  const c = Math.floor(base / 2);
  const early: Draft[] = [];
  // Piso de la plaza.
  for (let x = c - 4; x < c + 4; x += 4) for (let z = c - 4; z < c + 4; z += 2) early.push({ part: "placa-2x4", color: "Beige", x, y: 0, z });
  // Fuente.
  early.push({ part: "ladrillo-redondo-2x2", color: "Gris piedra claro", x: c - 1, y: 1, z: c - 1 });
  early.push({ part: "cilindro-2x2", color: "Azul claro transparente", x: c - 1, y: 1 + B, z: c - 1 });
  early.push({ part: "placa-redonda-1x1", color: "Azul claro transparente", x: c - 1, y: 1 + 4 * B, z: c - 1 });
  // Árboles en las esquinas y bancas mirando la fuente.
  const corners: [number, number][] = [
    [1, 1],
    [base - 5, 1],
    [1, base - 5],
    [base - 5, base - 5],
  ];
  corners.forEach(([x, z], k) => early.push(...tree(x, z, hash(seed, "pt", position, k))));
  early.push(...bench(c - 2, c - 6));
  early.push(...bench(c - 2, c + 5));
  early.push(...lamp(c - 6, c));
  early.push(...lamp(c + 5, c));
  // El puente: dos pilares a lado y lado y la placa larga encima.
  const z = roll(2, seed, "bz", position);
  const late: Draft[] = [
    { part: "ladrillo-2x2", color: "Gris piedra oscuro", x: c - 5, y: 0, z },
    { part: "ladrillo-2x2", color: "Gris piedra oscuro", x: c - 5, y: B, z },
    { part: "ladrillo-2x2", color: "Gris piedra oscuro", x: c + 1, y: 0, z },
    { part: "ladrillo-2x2", color: "Gris piedra oscuro", x: c + 1, y: B, z },
    { part: "placa-2x8", color: pick(ACCENTS, seed, "bc", position), x: c - 5, y: 2 * B, z },
    { part: "ladrillo-1x2", color: "Rojo brillante", x: c - 2, y: 2 * B + 1, z },
  ];
  return { early, late };
}

/**
 * Teléfono Roto: quien construye arma el modelo secreto de la ronda en su mitad de la base, con
 * los errores de quien solo escucha (un color cambiado, una pieza corrida o que se le olvidó).
 */
function phonePlan(input: PlanInput, round: 0 | 1): Draft[] {
  const { seed, position, skill } = input;
  const model = phoneModel(position, round);
  const area = phoneArea(round);
  // Los colores se confunden en cualquier pieza; la última (el remate) a veces queda corrida o se
  // olvida. Correr o saltar una de abajo dejaría el resto en el aire y la copia no se vería.
  const last = model.bricks.length - 1;
  return model.bricks.flatMap((b, k): Draft[] => {
    const r = (salt: string) => mixedChance(seed, salt, position, round, k);
    const miss = 1 - skill;
    if (k === last && r("skip") < miss * 0.3) return [];
    const color = r("color") < miss * 0.45 ? pick(ACCENTS, seed, "pc", position, round, k) : colorNameByIndex(b.color);
    const shift = k === last && r("shift") < miss * 0.5 ? 1 : 0;
    return [{ part: partNameById(b.part), color, x: b.x + area.x0 + shift, y: b.y, z: b.z, rot: b.rot }];
  });
}

const partNameById = (id: number) => PARTS.find((p) => p.id === id)!.key;
const colorNameByIndex = (i: number) => BRICK_COLORS[i].name;

// --- Kits ----------------------------------------------------------------------------------------

/** Con kit, cada pieza del dibujo pasa a la más parecida que quede en la bolsa del equipo. */
function fitToStock(d: { part: number; color: number }, left: Map<string, number>): { part: number; color: number } | null {
  if ((left.get(stockKey(d.part, d.color)) ?? 0) > 0) return d;
  const same = [...left].find(([k, n]) => n > 0 && Number(k.split(":")[0]) === d.part);
  if (same) return { part: d.part, color: Number(same[0].split(":")[1]) };
  return null;
}

/**
 * Lo que sobra en la bolsa se va apilando alrededor de lo construido, como hace quien sigue
 * probando con lo que le queda. Busca el primer lugar libre con apoyo cerca del centro.
 */
function fillFromStock(world: BrickWorld, left: Map<string, number>, area: { x0: number; x1: number; z0: number; z1: number }, seed: number, position: number, idPrefix: string, start: number, rules: Parameters<typeof applyTeamOp>[2]): Brick[] {
  const out: Brick[] = [];
  const items = [...left]
    .flatMap(([k, n]) => Array.from({ length: n }, (_, i) => ({ k, i })))
    .sort((a, b) => hash(seed, "fill", position, a.k, a.i) - hash(seed, "fill", position, b.k, b.i))
    .map((e) => e.k);
  const cx = Math.floor((area.x0 + area.x1) / 2);
  const cz = Math.floor((area.z0 + area.z1) / 2);
  let n = start;
  for (const key of items.slice(0, 120)) {
    const [part, color] = key.split(":").map(Number);
    let placed = false;
    for (let ring = 0; ring < 6 && !placed; ring++) {
      for (let dx = -ring; dx <= ring && !placed; dx++) {
        for (let dz = -ring; dz <= ring && !placed; dz++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== ring) continue;
          const x = cx + dx;
          const z = cz + dz;
          if (x < area.x0 || x >= area.x1 || z < area.z0 || z >= area.z1) continue;
          for (let y = 0; y < 60 && !placed; y++) {
            const brick: Brick = { id: `${idPrefix}${n}`, part, color, x, y, z, rot: (roll(2, seed, "rot", n)) as Rot };
            if (world.collides(brick) || !world.isSupported(brick)) continue;
            if (applyTeamOp(world, { t: "add", brick }, rules) === null) {
              out.push(brick);
              n++;
              placed = true;
            }
          }
        }
      }
    }
  }
  return out;
}

// --- Plan completo -------------------------------------------------------------------------------

const planCache = new Map<string, PlanStep[]>();

/**
 * Las piezas que pondrá un equipo simulado, en orden. Cada una ya es válida sobre las anteriores,
 * así que poner las primeras N siempre deja una obra en pie.
 */
export function teamPlan(input: PlanInput): PlanStep[] {
  const key = JSON.stringify([input.play, input.base, input.teamSize, input.position, input.seed, input.maxPieces, input.stock ? [...input.stock] : null, Math.round(input.skill * 100)]);
  const cached = planCache.get(key);
  if (cached) return cached;

  const world = new BrickWorld(input.base);
  const left = input.stock ? new Map(input.stock) : null;
  const steps: PlanStep[] = [];
  const prefix = `sim${input.position}x`;

  const tryAdd = (d: Draft, slot: number | null, round: 0 | 1 | null, late: boolean, parcel: Parcel | null) => {
    let part: number;
    let color: number;
    try {
      part = partByKey(d.part).id;
      color = colorIndex(d.color);
    } catch {
      return;
    }
    if (left) {
      const fit = fitToStock({ part, color }, left);
      if (!fit) return;
      ({ part, color } = fit);
    }
    const brick: Brick = { id: `${prefix}${steps.length}`, part, color, x: d.x, y: d.y, z: d.z, rot: d.rot ?? 0 };
    const why = applyTeamOp(world, { t: "add", brick }, { base: input.base, maxPieces: input.maxPieces, stock: input.stock, parcel });
    if (why !== null) return;
    if (left) left.set(stockKey(part, color), (left.get(stockKey(part, color)) ?? 0) - 1);
    steps.push({ brick, slot, round, late });
  };

  const fill = (slot: number | null, round: 0 | 1 | null, area: { x0: number; x1: number; z0: number; z1: number }, parcel: Parcel | null) => {
    if (!left) return;
    const extra = fillFromStock(world, left, area, input.seed, input.position, prefix, steps.length, { base: input.base, maxPieces: input.maxPieces, stock: input.stock, parcel });
    for (const brick of extra) {
      left.set(stockKey(brick.part, brick.color), (left.get(stockKey(brick.part, brick.color)) ?? 0) - 1);
      steps.push({ brick, slot, round, late: false });
    }
  };

  const whole = { x0: 0, x1: input.base, z0: 0, z1: input.base };
  switch (input.play) {
    case "juntos":
      for (const d of towerPlan(input)) tryAdd(d, null, null, false, null);
      fill(null, null, whole, null);
      break;
    case "parcelas":
      // Se intercalan las franjas: así, al cortar el plan a la mitad, todas van a la mitad.
      {
        const per = Array.from({ length: input.teamSize }, (_, s) => parcelPlan(input, s));
        const longest = Math.max(...per.map((p) => p.length));
        for (let k = 0; k < longest; k++) per.forEach((p, s) => p[k] && tryAdd(p[k], s, null, false, parcelFor(s)));
        if (left) for (let s = 0; s < input.teamSize; s++) fill(s, null, { x0: s * PARCEL_W, x1: (s + 1) * PARCEL_W, z0: 0, z1: input.base }, parcelFor(s));
      }
      break;
    case "relevo": {
      const { early, late } = plazaPlan(input);
      for (const d of early) tryAdd(d, null, null, false, null);
      fill(null, null, whole, null);
      for (const d of late) tryAdd(d, null, null, true, null);
      break;
    }
    case "telefono":
      for (const round of [0, 1] as const) for (const d of phonePlan(input, round)) tryAdd(d, null, round, false, phoneArea(round));
      break;
  }
  if (planCache.size > 200) planCache.clear();
  planCache.set(key, steps);
  return steps;
}

// --- Argumentación y votos ------------------------------------------------------------------------

const ARGUMENTS: Record<TeamPlay, { title: string; body: string }[]> = {
  juntos: [
    {
      title: "La torre del acuerdo",
      body: "Empezamos con una base ancha porque nos dimos cuenta de que sin cimientos la torre se caía al primer intento. Cada color es una persona del equipo: nadie puso dos piezas seguidas sin preguntarle al resto.\n\nArriba dejamos una punta amarilla que representa la meta que compartimos. Lo más difícil fue ponernos de acuerdo con solo treinta piezas.",
    },
    {
      title: "Subir sin dejar a nadie atrás",
      body: "Quisimos una torre alta pero estable. Discutimos si arriesgar con piezas pequeñas o ir seguros con las grandes, y al final hicimos las dos cosas: base firme y una parte alta más atrevida.\n\nLa torre muestra cómo trabajamos: alguien propone, otro ajusta y entre todos decidimos. Nos faltaron piezas, no ganas.",
    },
  ],
  parcelas: [
    {
      title: "El lugar donde nos gustaría trabajar",
      body: "Cada uno armó su parte pensando en lo que le hace falta en su día a día: una casa para sentirse en confianza, un edificio con ventanas grandes, un parque para las pausas activas.\n\nEl camino amarillo une las parcelas porque ninguna sirve sola. Lo que más nos costó fue conectar lo que hizo cada uno sin dañarle el trabajo al vecino.",
    },
    {
      title: "Barrio de puertas abiertas",
      body: "Construimos un barrio donde se puede trabajar tranquilo y seguro. Hay zonas verdes, una oficina con buena luz y bancas para conversar sin afán.\n\nLas uniones entre parcelas representan la comunicación entre áreas: si una se desconecta, el resto lo siente. Por eso dejamos los caminos abiertos.",
    },
  ],
  relevo: [
    {
      title: "La plaza de todos",
      body: "Cada turno alguien agregó algo a la plaza: primero el piso, luego la fuente, los árboles y las bancas. Mientras uno construía, los demás le iban diciendo qué faltaba.\n\nCuando llegó la sorpresa del puente tuvimos que cambiar el plan sobre la marcha. Lo pusimos para unir dos lados que antes estaban separados.",
    },
    {
      title: "Plaza con puente",
      body: "Nuestra plaza tiene una fuente en el centro porque es el punto de encuentro del barrio. Las lámparas y las bancas son para que la gente se quede.\n\nEl puente llegó a mitad del tiempo y nos obligó a reorganizar lo que ya estaba. Aprendimos que el plan de uno tiene que dejar espacio para lo que traiga el siguiente.",
    },
  ],
  telefono: [
    {
      title: "Lo que entendimos",
      body: "Uno describía y el otro armaba sin ver el modelo. Al principio decíamos cosas como \"una pieza larga\" y no funcionaba: tuvimos que hablar de colores, tamaños y posiciones con mucho cuidado.\n\nAl cambiar de rol nos fue mejor porque ya sabíamos qué palabras confundían. Algunas piezas quedaron corridas, pero la forma general se parece bastante.",
    },
    {
      title: "Escuchar antes de armar",
      body: "Este ejercicio nos mostró lo fácil que es entender otra cosa de lo que se dijo. Quien describía creía que estaba claro y quien armaba tenía otra imagen en la cabeza.\n\nLo que más ayudó fue confirmar cada paso antes de seguir. Así se corrigen los errores pequeños antes de que crezcan.",
    },
  ],
};

/** Título y argumentación que escribe un equipo simulado al terminar. */
export function simArgument(play: TeamPlay, seed: number, position: number): { title: string; body: string } {
  // Se rota por equipo: dos equipos seguidos nunca entregan el mismo texto.
  const list = ARGUMENTS[play];
  return list[(roll(list.length, seed, "arg") + position) % list.length];
}

/**
 * A qué obra vota una persona en una categoría: nunca la propia. Cada categoría tiene una o dos
 * favoritas, como pasa en una sala real, y el resto de votos se reparte.
 */
export function simVote(seed: number, index: number, category: string, teams: number[], own: number): number | null {
  const options = teams.filter((t) => t !== own);
  if (!options.length) return null;
  const weights = options.map((t) => 0.4 + mixedChance(seed, "fav", category, t) ** 3 * 4);
  const total = weights.reduce((s, w) => s + w, 0);
  let r = mixedChance(seed, "vote", category, index) * total;
  for (let k = 0; k < options.length; k++) {
    r -= weights[k];
    if (r < 0) return options[k];
  }
  return options[options.length - 1];
}
