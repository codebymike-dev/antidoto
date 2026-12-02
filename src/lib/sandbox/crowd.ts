// Modo demo: cómo se comporta un grupo simulado. Todo sale de una semilla, sin guardar
// nada por persona: el servidor puede recalcular en cada paso quién entra, qué responde y
// cuándo, y dos pasos que corren a la vez llegan a la misma decisión.
// Sin "server-only": las pruebas lo importan directo.

export type CrowdKind = "atento" | "mixto" | "disperso";
export type Arrival = "golpe" | "goteo";

export interface CrowdDef {
  label: string;
  hint: string;
  /** Rango de qué tanto sabe cada persona (0..1). */
  skill: [number, number];
  /** Fracción del tiempo de la pregunta que suele tardar en responder (mediana por persona). */
  speed: [number, number];
  /** Probabilidad de no responder una pregunta (se distrajo, no alcanzó). */
  miss: number;
  /** Fracción de personas que se van a mitad del juego o de la actividad. */
  drop: number;
}

export const CROWDS: Record<CrowdKind, CrowdDef> = {
  atento: {
    label: "Grupo atento",
    hint: "Saben del tema, responden rápido y casi nadie se va.",
    skill: [0.7, 0.98],
    speed: [0.12, 0.35],
    miss: 0.02,
    drop: 0,
  },
  mixto: {
    label: "Grupo mixto",
    hint: "Como un grupo real: unos van adelante, otros dudan y alguno se queda sin responder.",
    skill: [0.35, 0.92],
    speed: [0.18, 0.6],
    miss: 0.07,
    drop: 0.05,
  },
  disperso: {
    label: "Grupo disperso",
    hint: "Llegan tarde, aciertan poco y varios se desconectan. Sirve para ver el peor caso.",
    skill: [0.15, 0.6],
    speed: [0.3, 0.85],
    miss: 0.18,
    drop: 0.2,
  },
};

export const ARRIVALS: Record<Arrival, { label: string; hint: string }> = {
  golpe: { label: "Todos a la vez", hint: "Como cuando se proyecta el QR y todos lo escanean juntos." },
  goteo: { label: "Van llegando", hint: "Entran de a poco durante el primer minuto y alguno llega tarde." },
};

export const isCrowd = (v: unknown): v is CrowdKind => typeof v === "string" && v in CROWDS;
export const isArrival = (v: unknown): v is Arrival => typeof v === "string" && v in ARRIVALS;

// --- Azar reproducible ------------------------------------------------------------

/** FNV-1a de 32 bits sobre las partes: misma entrada, mismo número. */
export function hash(...parts: (string | number)[]): number {
  let h = 0x811c9dc5;
  const s = parts.join("|");
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Número en [0, 1) que depende solo de las partes. */
export const chance = (...parts: (string | number)[]) => hash(...parts) / 0x100000000;

const between = (r: number, [min, max]: [number, number]) => min + r * (max - min);
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Normal estándar a partir de dos uniformes (Box-Muller). */
function gauss(a: number, b: number): number {
  return Math.sqrt(-2 * Math.log(Math.max(a, 1e-9))) * Math.cos(2 * Math.PI * b);
}

function pickWeighted(weights: number[], r: number): number {
  const total = weights.reduce((s, w) => s + w, 0);
  let acc = 0;
  for (let i = 0; i < weights.length; i++) {
    acc += weights[i] / total;
    if (r < acc) return i;
  }
  return weights.length - 1;
}

// --- Apodos y nombres -------------------------------------------------------------

const FIRST_NAMES = [
  "Laura", "Andrés", "Camila", "Santiago", "Valentina", "Juan", "Daniela", "Sebastián", "Mariana", "Felipe",
  "Natalia", "Carlos", "Paula", "Julián", "Sofía", "Mateo", "Carolina", "Diego", "Alejandra", "David",
  "Manuela", "Jorge", "Luisa", "Esteban", "Gabriela", "Miguel", "Isabela", "Cristian", "Juliana", "Óscar",
  "Angie", "Brayan", "Yuliana", "Jhon", "Lina", "Fabián", "Diana", "Wilson", "Sara", "Hernán",
  "Tatiana", "Edwin", "Paola", "Ricardo", "Viviana", "Mauricio", "Lorena", "Alexander", "Marcela", "Iván",
  "Ximena", "Nicolás", "Catalina", "Germán", "Adriana", "Fredy", "Claudia", "Jairo", "Luz", "Camilo",
  "Johana", "Leonardo", "Sandra", "Gustavo", "Mónica", "Arley", "Yesenia", "Rubén", "Liliana", "Kevin",
];

const SURNAMES = [
  "Gómez", "Rodríguez", "Martínez", "García", "López", "Hernández", "González", "Pérez", "Sánchez", "Ramírez",
  "Torres", "Díaz", "Vargas", "Moreno", "Rojas", "Jiménez", "Castro", "Ruiz", "Ortiz", "Muñoz",
  "Restrepo", "Ospina", "Cardona", "Giraldo", "Zapata", "Arango", "Valencia", "Henao", "Quintero", "Osorio",
  "Patiño", "Londoño", "Correa", "Cárdenas", "Mejía", "Salazar", "Duque", "Montoya", "Agudelo", "Bedoya",
];

/** Apodos como los que escribe la gente: nombre solo, con inicial, diminutivo o con número. */
function nicknameFor(seed: number, i: number): string {
  const first = FIRST_NAMES[hash(seed, "n", i) % FIRST_NAMES.length];
  const surname = SURNAMES[hash(seed, "s", i) % SURNAMES.length];
  const style = chance(seed, "style", i);
  if (style < 0.45) return first;
  if (style < 0.7) return `${first} ${surname[0]}.`;
  if (style < 0.82) return `${first.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "")}_${surname[0].toLowerCase()}`;
  if (style < 0.92) return `${first} ${10 + (hash(seed, "num", i) % 89)}`;
  return `${first} ${surname}`.slice(0, 18);
}

/** Nombre y apellido(s), como exige la entrada a una actividad. */
function fullNameFor(seed: number, i: number): string {
  const first = FIRST_NAMES[hash(seed, "fn", i) % FIRST_NAMES.length];
  const second = chance(seed, "fn2", i) < 0.3 ? ` ${FIRST_NAMES[hash(seed, "fn2n", i) % FIRST_NAMES.length]}` : "";
  const s1 = SURNAMES[hash(seed, "s1", i) % SURNAMES.length];
  const s2 = chance(seed, "s2?", i) < 0.6 ? ` ${SURNAMES[hash(seed, "s2", i) % SURNAMES.length]}` : "";
  return `${first}${second === ` ${first}` ? "" : second} ${s1}${s2}`;
}

/** Hace únicos los nombres repetidos agregando una inicial o un número, como haría la gente. */
function uniquify(names: string[]): string[] {
  const seen = new Set<string>();
  return names.map((name) => {
    let candidate = name;
    for (let n = 2; seen.has(candidate.toLocaleLowerCase("es")); n++) candidate = `${name} ${n}`;
    seen.add(candidate.toLocaleLowerCase("es"));
    return candidate;
  });
}

// --- Juego en vivo ------------------------------------------------------------------

export interface LivePersona {
  index: number;
  nickname: string;
  skill: number;
  /** Mediana de su tiempo de respuesta, como fracción del tiempo de la pregunta. */
  speed: number;
  /** Cuánto tarda en entrar desde que arranca la simulación (o desde que se sumó). */
  joinDelayMs: number;
  /** Después de esta pregunta deja de responder (se le cayó la señal, se fue). */
  dropAfter: number | null;
}

export function livePersonas(seed: number, count: number, crowd: CrowdKind, arrival: Arrival, totalQuestions: number): LivePersona[] {
  const def = CROWDS[crowd];
  const nicks = uniquify(Array.from({ length: count }, (_, i) => nicknameFor(seed, i)));
  return nicks.map((nickname, i) => {
    const r = (salt: string) => chance(seed, salt, i);
    // Todos a la vez: casi todos en 5 s. Van llegando: exponencial con media de 18 s y un
    // 8 % que llega tarde, ya empezado el juego.
    const joinDelayMs =
      arrival === "golpe"
        ? Math.round(300 + r("join") * 4500 + (r("late") < 0.03 ? 8000 : 0))
        : r("late") < 0.08
          ? Math.round(45_000 + r("join") * 60_000)
          : Math.round(-Math.log(1 - r("join") * 0.95) * 18_000);
    const drops = totalQuestions > 2 && r("drop") < def.drop;
    return {
      index: i,
      nickname,
      skill: between(r("skill"), def.skill),
      speed: between(r("speed"), def.speed),
      joinDelayMs,
      dropAfter: drops ? 1 + (hash(seed, "dropAt", i) % Math.max(1, totalQuestions - 1)) : null,
    };
  });
}

export interface SimQuestion {
  position: number;
  type: "quiz" | "vf" | "encuesta" | "nube";
  /** Una entrada por opción; la nube no tiene. */
  options: { correct: boolean }[];
}

export type LivePlan = { atFraction: number; optionIndex: number } | { atFraction: number; text: string } | null;

const CLOUD_WORDS = [
  "cuidado", "equipo", "prevención", "seguridad", "confianza", "orden", "calma", "respeto", "compromiso",
  "autocuidado", "atención", "foco", "comunicación", "pausa", "responsabilidad", "bienestar", "energía", "aprender",
];

/**
 * Qué responde una persona en una pregunta y en qué momento (fracción del tiempo).
 * null = no responde. Las preferencias de opción son por pregunta, iguales para todos:
 * así sale una distractora popular y una encuesta con forma, no un reparto plano.
 */
export function planLiveAnswer(seed: number, p: LivePersona, q: SimQuestion, crowd: CrowdKind): LivePlan {
  if (p.dropAfter !== null && q.position > p.dropAfter) return null;
  const r = (salt: string) => chance(seed, salt, p.index, q.position);
  if (r("miss") < CROWDS[crowd].miss) return null;

  // Tiempo: lognormal alrededor de su velocidad; quien sabe la respuesta duda menos.
  const spread = Math.exp(0.42 * gauss(r("t1"), r("t2")));
  let at = p.speed * spread;

  if (q.type === "nube") {
    const order = [...CLOUD_WORDS].sort((a, b) => hash(seed, "cw", q.position, a) - hash(seed, "cw", q.position, b));
    // Zipf: la primera palabra sale mucho, la décima poco.
    const weights = order.map((_, k) => 1 / (k + 1));
    return { atFraction: clamp(at * 1.25, 0.08, 0.95), text: order[pickWeighted(weights, r("word"))] };
  }
  if (!q.options.length) return null;

  if (q.type === "encuesta") {
    const weights = q.options.map((_, k) => 0.2 + chance(seed, "enc", q.position, k) ** 2);
    return { atFraction: clamp(at, 0.06, 0.95), optionIndex: pickWeighted(weights, r("opt")) };
  }

  const correct = q.options.flatMap((o, k) => (o.correct ? [k] : []));
  const wrong = q.options.flatMap((o, k) => (o.correct ? [] : [k]));
  const difficulty = 0.1 + chance(seed, "diff", q.position) * 0.45;
  const pCorrect = clamp(p.skill * (1 - difficulty) + 0.12, 0.05, 0.97);
  const hits = !wrong.length || (correct.length > 0 && r("hit") < pCorrect);
  if (hits) at *= 0.85;
  const popular = hash(seed, "pop", q.position) % Math.max(1, wrong.length);
  const optionIndex = hits
    ? correct[hash(seed, "which", p.index, q.position) % correct.length]
    : wrong[pickWeighted(wrong.map((_, k) => (k === popular ? 3 : 1)), r("wrong"))];
  return { atFraction: clamp(at, 0.06, 0.96), optionIndex };
}

/** Fracción del tiempo de la pregunta que ya corrió, descontando pausas (el fin se corre al reanudar). */
export function elapsedFraction(now: number, endsAt: number, timeLimitMs: number): number {
  return clamp(1 - (endsAt - now) / timeLimitMs, 0, 1);
}

// --- Actividad (escenas) ------------------------------------------------------------

export interface ActivityPersona {
  index: number;
  name: string;
  skill: number;
  /** Cuándo entra, como fracción de la duración de la simulación. */
  startAt: number;
  /** Cuándo termina (si no abandona), como fracción de la duración. */
  finishAt: number;
  /** Abandona tras resolver esta fracción de los riesgos; null = termina. */
  quitAt: number | null;
  /** Cuántos segundos hacia atrás se fecha su entrada al llenar al instante. */
  backdateSec: number;
  cargo: number;
  municipio: string;
}

/** Municipios donde más se repite la gente, con su peso: Bogotá y el Eje Cafetero primero. */
export const SIM_MUNICIPIOS: [string, number][] = [
  ["11001", 9], ["05001", 6], ["76001", 4], ["17001", 4], ["66001", 4], ["63001", 3], ["17174", 2],
  ["08001", 2], ["68001", 2], ["73001", 2], ["41001", 1], ["19001", 1], ["05615", 1], ["17380", 1],
];

export function activityPersonas(seed: number, count: number, crowd: CrowdKind, cargos: number): ActivityPersona[] {
  const def = CROWDS[crowd];
  const names = uniquify(Array.from({ length: count }, (_, i) => fullNameFor(seed, i)));
  const muniWeights = SIM_MUNICIPIOS.map(([, w]) => w);
  return names.map((name, i) => {
    const r = (salt: string) => chance(seed, salt, i);
    const startAt = r("start") * 0.55;
    const quits = r("quit") < def.drop + def.miss;
    return {
      index: i,
      name,
      skill: between(r("skill"), def.skill),
      startAt,
      finishAt: clamp(startAt + 0.25 + r("pace") * 0.6, startAt + 0.1, 1),
      quitAt: quits ? 0.1 + r("quitAt") * 0.75 : null,
      backdateSec: Math.round(r("back") * 7 * 86_400),
      // Más operarios que directivos: el primer cargo pesa más.
      cargo: cargos ? Math.floor(r("cargo") ** 1.6 * cargos) : -1,
      municipio: SIM_MUNICIPIOS[pickWeighted(muniWeights, r("mpio"))][0],
    };
  });
}

/** Cuántos riesgos lleva resueltos una persona en el momento `t` (0..1 de la duración). */
export function risksDoneAt(p: ActivityPersona, t: number, total: number): number {
  if (t < p.startAt) return 0;
  const progress = clamp((t - p.startAt) / Math.max(0.01, p.finishAt - p.startAt), 0, 1);
  const cap = p.quitAt === null ? total : Math.max(1, Math.floor(p.quitAt * total));
  return Math.min(cap, Math.floor(progress * total));
}

export const hasEntered = (p: ActivityPersona, t: number) => t >= p.startAt;

/** Respuesta a un riesgo: opción elegida (null = se rindió y se le reveló). */
export function planRiskAnswer(seed: number, p: ActivityPersona, riskId: string, correct: number): number | null {
  const r = (salt: string) => chance(seed, salt, p.index, riskId);
  const difficulty = 0.05 + chance(seed, "rdiff", riskId) * 0.5;
  if (r("reveal") < 0.12 * (1 - p.skill)) return null;
  if (r("hit") < clamp(p.skill * (1 - difficulty) + 0.15, 0.05, 0.97)) return correct;
  const wrong = [0, 1, 2].filter((k) => k !== correct);
  // La distractora popular del riesgo atrae a la mayoría de los que fallan.
  const popular = hash(seed, "rpop", riskId) % 2;
  return wrong[r("which") < 0.72 ? popular : 1 - popular];
}
