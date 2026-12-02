import "server-only";
import { randomBytes, randomInt } from "node:crypto";
import type { InStatement } from "@libsql/client/web";
import { all, db, one, run } from "../db";
import type { AdminUser } from "../auth";
import { uniqueCode } from "../code-gen";
import {
  afterBotAnswers,
  announcePlayers,
  closeIfDue,
  createMatch,
  getMatchForHost,
  loadQuestions,
  matchState,
  MAX_PLAYERS,
  scoreAndSave,
  type Result,
} from "../live-match";
import { ensureExperienceMission, loadAllOverrides, missionStations, stationRisks } from "../experience-data";
import { getExperience, seriesEntry } from "../experiences/catalog";
import { riskTexts, score } from "../experiences/texts";
import { DEFAULT_CARGOS } from "../profile";
import {
  activityPersonas,
  elapsedFraction,
  hasEntered,
  livePersonas,
  planLiveAnswer,
  planRiskAnswer,
  risksDoneAt,
  type Arrival,
  type CrowdKind,
} from "./crowd";

// Modo demo: una empresa de prueba donde el superadmin abre partidas y actividades con
// público simulado. Los datos son reales (mismas tablas, mismos reportes) pero la empresa
// queda fuera de todos los listados y totales (notSandbox en src/lib/scope.ts).

const err = (error: string, status = 400): { ok: false; error: string; status: number } => ({ ok: false, error, status });

export const SANDBOX_NAME = "Modo demo (pruebas)";
export const MAX_SIM_PEOPLE = 300;
/** Duraciones que ofrece la página para una actividad: 0 = todo de una vez. */
export const ACTIVITY_DURATIONS = [0, 2, 5, 15] as const;

// --- Empresa de prueba ---------------------------------------------------------------

export async function sandboxCompanyId(): Promise<number | null> {
  const row = await one<{ company_id: number }>("SELECT company_id FROM sandbox_company ORDER BY created_at LIMIT 1");
  return row ? Number(row.company_id) : null;
}

/** La empresa del modo demo; la crea la primera vez. */
export async function ensureSandboxCompany(): Promise<number> {
  const existing = await sandboxCompanyId();
  if (existing) return existing;
  // Si una empresa real se llamara igual, la de prueba toma otro nombre: nunca se marca una real.
  for (let n = 1; n < 20; n++) {
    const name = n === 1 ? SANDBOX_NAME : `${SANDBOX_NAME} ${n}`;
    const res = await run("INSERT OR IGNORE INTO companies (name) VALUES (?)", [name]);
    if (res.rowsAffected !== 1) continue;
    const id = Number(res.lastInsertRowid);
    await run("INSERT OR IGNORE INTO sandbox_company (company_id) VALUES (?)", [id]);
    return (await sandboxCompanyId()) ?? id;
  }
  throw new Error("No se pudo crear la empresa del modo demo.");
}

export async function isSandboxCompany(companyId: number | null): Promise<boolean> {
  if (companyId === null) return false;
  return !!(await one("SELECT 1 FROM sandbox_company WHERE company_id = ?", [companyId]));
}

/**
 * Id de un bot o participante simulado: "sim" + su número en base 36 + azar, 32 caracteres.
 * La cookie de un jugador real exige 32 hexadecimales, así que nadie puede hacerse pasar por uno.
 */
function simId(index: number): string {
  return `sim${index.toString(36).padStart(3, "0")}${randomBytes(13).toString("hex")}`;
}
const simIndex = (id: string) => parseInt(id.slice(3, 6), 36);

// --- Juego en vivo con bots ------------------------------------------------------------

interface LiveSimRow {
  match_id: number;
  bots: number;
  crowd: CrowdKind;
  arrival: Arrival;
  seed: number;
  started_ms: number;
  grow_from: number | null;
  grow_ms: number | null;
  paused_ms: number | null;
}

export interface LiveSimStatus {
  bots: number;
  joined: number;
  crowd: CrowdKind;
  arrival: Arrival;
  paused: boolean;
  finished: boolean;
}

async function getLiveSim(matchId: number): Promise<LiveSimRow | null> {
  const row = await one<LiveSimRow>("SELECT * FROM sandbox_live_sims WHERE match_id = ?", [matchId]);
  return row
    ? {
        ...row,
        bots: Number(row.bots),
        seed: Number(row.seed),
        started_ms: Number(row.started_ms),
        grow_from: row.grow_from === null ? null : Number(row.grow_from),
        grow_ms: row.grow_ms === null ? null : Number(row.grow_ms),
        paused_ms: row.paused_ms === null ? null : Number(row.paused_ms),
      }
    : null;
}

/** Configuración de la simulación de una partida, o null si no es del modo demo con bots. */
export async function liveSimInfo(matchId: number): Promise<{ bots: number; crowd: CrowdKind; arrival: Arrival } | null> {
  const sim = await getLiveSim(matchId);
  return sim ? { bots: sim.bots, crowd: sim.crowd, arrival: sim.arrival } : null;
}

export async function createLiveSim(
  user: AdminUser,
  input: { gameId: number; bots: number; crowd: CrowdKind; arrival: Arrival }
): Promise<Result<{ matchId: number }>> {
  const bots = Math.round(input.bots);
  if (!Number.isInteger(bots) || bots < 1 || bots > MAX_PLAYERS) return err(`Entre 1 y ${MAX_PLAYERS} personas.`);
  const companyId = await ensureSandboxCompany();
  const res = await createMatch(user, input.gameId, null, { companyId });
  if (!res.ok) return res;
  await run(
    "INSERT INTO sandbox_live_sims (match_id, bots, crowd, arrival, seed, started_ms) VALUES (?, ?, ?, ?, ?, ?)",
    [res.matchId, bots, input.crowd, input.arrival, randomInt(1, 2 ** 31), Date.now()]
  );
  return { ok: true, matchId: res.matchId };
}

/**
 * Un paso de la simulación: entran los bots a los que ya les tocaba y responden los que ya
 * pensaron su respuesta. Lo llama la pantalla del host cada segundo mientras está abierta.
 * Idempotente: dos pasos a la vez chocan con los UNIQUE de apodo y de respuesta.
 */
export async function liveSimTick(matchId: number, user: AdminUser): Promise<Result<{ sim: LiveSimStatus }>> {
  const [sim, match] = await Promise.all([getLiveSim(matchId), getMatchForHost(matchId, user)]);
  if (!sim || !match) return err("Esta partida no tiene simulación.", 404);

  const status = (joined: number): Result<{ sim: LiveSimStatus }> => ({
    ok: true,
    sim: {
      bots: sim.bots,
      joined,
      crowd: sim.crowd,
      arrival: sim.arrival,
      paused: sim.paused_ms !== null,
      finished: match.status === "finished",
    },
  });

  const rows = await all<{ id: string; kicked_at: string | null }>(
    "SELECT id, kicked_at FROM live_players WHERE match_id = ? AND id LIKE 'sim%'",
    [match.id]
  );
  const present = new Map(rows.map((r) => [simIndex(r.id), { id: r.id, kicked: r.kicked_at !== null }]));
  const activeCount = () => [...present.values()].filter((b) => !b.kicked).length;
  if (match.status === "finished" || sim.paused_ms !== null) return status(activeCount());

  const now = Date.now();
  const questions = await loadQuestions(match.game_id);
  const personas = livePersonas(sim.seed, sim.bots, sim.crowd, sim.arrival, questions.length);

  // --- Llegadas
  if (!match.join_locked) {
    const base = (i: number) => (sim.grow_from !== null && sim.grow_ms !== null && i >= sim.grow_from ? sim.grow_ms : sim.started_ms);
    const due = personas.filter((p) => !present.has(p.index) && now >= base(p.index) + p.joinDelayMs);
    if (due.length) {
      const total = await one<{ n: number }>("SELECT COUNT(*) AS n FROM live_players WHERE match_id = ? AND kicked_at IS NULL", [match.id]);
      const room = Math.max(0, MAX_PLAYERS - Number(total?.n ?? 0));
      const batch = due.slice(0, room);
      // INSERT OR IGNORE: si una persona real ya usa ese apodo, el bot prueba con un número.
      const stmts: InStatement[] = batch.flatMap((p) => {
        const id = simId(p.index);
        return [p.nickname, `${p.nickname} ${p.index + 2}`].map((nick) => ({
          sql: `INSERT OR IGNORE INTO live_players (id, match_id, nickname, accepted_policy_at)
                SELECT ?, ?, ?, datetime('now') WHERE NOT EXISTS (SELECT 1 FROM live_players WHERE id = ?)`,
          args: [id, match.id, nick, id],
        }));
      });
      if (stmts.length) {
        await db().batch(stmts, "write");
        for (const p of batch) present.set(p.index, { id: "", kicked: false });
        await announcePlayers(match);
      }
    }
  }

  // --- Respuestas
  const state = matchState(match);
  const q = state.currentPosition ? questions[state.currentPosition - 1] : undefined;
  let saved = 0;
  if (state.status === "question" && state.pausedRemainingMs === null && q && state.questionEndsAt !== null) {
    const limitMs = q.timeLimit * 1000;
    const elapsed = elapsedFraction(now, state.questionEndsAt, limitMs);
    const [bots, answered] = await Promise.all([
      all<{ id: string }>("SELECT id FROM live_players WHERE match_id = ? AND id LIKE 'sim%' AND kicked_at IS NULL", [match.id]),
      all<{ player_id: string }>(
        `SELECT a.player_id FROM live_answers a JOIN live_players p ON p.id = a.player_id
         WHERE a.question_id = ? AND p.match_id = ? AND p.id LIKE 'sim%'`,
        [q.id, match.id]
      ),
    ]);
    const done = new Set(answered.map((a) => a.player_id));
    const simQ = { position: q.position, type: q.type, options: q.options };
    const pending = bots.flatMap((b) => {
      const persona = personas[simIndex(b.id)];
      if (!persona || done.has(b.id)) return [];
      const plan = planLiveAnswer(sim.seed, persona, simQ, sim.crowd);
      return plan && plan.atFraction <= elapsed ? [{ id: b.id, plan }] : [];
    });
    // Se guarda con la hora en que "tocó la pantalla", no la del paso: así los tiempos de
    // respuesta y los puntos salen repartidos y no en escalones de un segundo.
    const startMs = state.questionEndsAt - limitMs;
    for (let i = 0; i < pending.length; i += 10) {
      const results = await Promise.all(
        pending.slice(i, i + 10).map(({ id, plan }) => {
          const at = Math.min(now, Math.round(startMs + plan.atFraction * limitMs));
          const body = "text" in plan ? { position: q.position, text: plan.text } : { position: q.position, optionIndex: plan.optionIndex };
          return scoreAndSave(id, match.game_id, state, q, body, at);
        })
      );
      saved += results.filter((r) => r.ok).length;
    }
    if (saved) await afterBotAnswers(match, q, questions, now);
  }
  if (!saved) await closeIfDue(match, now);
  return status(activeCount());
}

export async function setLiveSimPaused(matchId: number, user: AdminUser, paused: boolean): Promise<Result> {
  const [sim, match] = await Promise.all([getLiveSim(matchId), getMatchForHost(matchId, user)]);
  if (!sim || !match) return err("Esta partida no tiene simulación.", 404);
  if (paused === (sim.paused_ms !== null)) return { ok: true };
  if (paused) {
    await run("UPDATE sandbox_live_sims SET paused_ms = ? WHERE match_id = ?", [Date.now(), matchId]);
  } else {
    // Las llegadas pendientes siguen donde iban: los relojes se corren lo que duró la pausa.
    const shift = Date.now() - sim.paused_ms!;
    await run(
      `UPDATE sandbox_live_sims SET paused_ms = NULL, started_ms = started_ms + ?,
         grow_ms = CASE WHEN grow_ms IS NULL THEN NULL ELSE grow_ms + ? END
       WHERE match_id = ?`,
      [shift, shift, matchId]
    );
  }
  return { ok: true };
}

export async function addLiveBots(matchId: number, user: AdminUser, n: number): Promise<Result> {
  const [sim, match] = await Promise.all([getLiveSim(matchId), getMatchForHost(matchId, user)]);
  if (!sim || !match) return err("Esta partida no tiene simulación.", 404);
  if (match.status === "finished") return err("La partida ya terminó.", 409);
  const bots = Math.min(MAX_PLAYERS, sim.bots + Math.max(1, Math.round(n)));
  if (bots === sim.bots) return err(`La partida ya tiene el máximo de ${MAX_PLAYERS} personas.`, 409);
  await run("UPDATE sandbox_live_sims SET bots = ?, grow_from = ?, grow_ms = ? WHERE match_id = ?", [bots, sim.bots, Date.now(), matchId]);
  return { ok: true };
}

// --- Actividad de escenas con participantes simulados -------------------------------------

interface ActivitySimRow {
  activity_code_id: number;
  people: number;
  crowd: CrowdKind;
  seed: number;
  started_ms: number;
  duration_ms: number;
  paused_ms: number | null;
  done: number;
  mission_id: string;
  cargos: string | null;
  ask_place: number | null;
}

export interface ActivitySimStatus {
  people: number;
  entered: number;
  completed: number;
  /** 0..1 del tiempo de la simulación. */
  progress: number;
  paused: boolean;
  done: boolean;
}

export async function createActivitySim(input: {
  experienceKey: string;
  people: number;
  crowd: CrowdKind;
  minutes: number;
  askCargo: boolean;
  askPlace: boolean;
}): Promise<Result<{ codeId: number; code: string; companyId: number; missionId: string }>> {
  const def = getExperience(input.experienceKey);
  if (!def) return err("Elige la actividad.");
  const people = Math.round(input.people);
  if (!Number.isInteger(people) || people < 1 || people > MAX_SIM_PEOPLE) return err(`Entre 1 y ${MAX_SIM_PEOPLE} personas.`);
  if (!(ACTIVITY_DURATIONS as readonly number[]).includes(input.minutes)) return err("Elige cuánto dura la simulación.");

  const companyId = await ensureSandboxCompany();
  const missionId = await ensureExperienceMission(seriesEntry(def));
  const code = await uniqueCode();
  if (!code) return err("No pudimos generar el código. Inténtalo de nuevo.", 503);
  const res = await run("INSERT INTO activity_codes (code, mission_id, company_id, estado) VALUES (?, ?, ?, 'activo')", [
    code,
    missionId,
    companyId,
  ]);
  const codeId = Number(res.lastInsertRowid);
  if (input.askCargo || input.askPlace) {
    await run("INSERT INTO activity_code_profile (activity_code_id, cargos, ask_place) VALUES (?, ?, ?)", [
      codeId,
      input.askCargo ? JSON.stringify(DEFAULT_CARGOS) : null,
      input.askPlace ? 1 : 0,
    ]);
  }
  await run(
    "INSERT INTO sandbox_activity_sims (activity_code_id, people, crowd, seed, started_ms, duration_ms) VALUES (?, ?, ?, ?, ?, ?)",
    [codeId, people, input.crowd, randomInt(1, 2 ** 31), Date.now(), input.minutes * 60_000]
  );
  // Al instante: se llena todo ya, sin esperar a que la página pida el primer paso.
  if (input.minutes === 0) await activitySimTick(codeId);
  return { ok: true, codeId, code, companyId, missionId };
}

async function getActivitySim(codeId: number): Promise<ActivitySimRow | null> {
  const row = await one<ActivitySimRow>(
    `SELECT s.*, ac.mission_id, pr.cargos, pr.ask_place
     FROM sandbox_activity_sims s
     JOIN activity_codes ac ON ac.id = s.activity_code_id
     LEFT JOIN activity_code_profile pr ON pr.activity_code_id = ac.id
     WHERE s.activity_code_id = ?`,
    [codeId]
  );
  return row
    ? {
        ...row,
        people: Number(row.people),
        seed: Number(row.seed),
        started_ms: Number(row.started_ms),
        duration_ms: Number(row.duration_ms),
        paused_ms: row.paused_ms === null ? null : Number(row.paused_ms),
        done: Number(row.done),
      }
    : null;
}

async function activityCounts(codeId: number) {
  const row = await one<{ entered: number; completed: number }>(
    "SELECT COUNT(*) AS entered, COUNT(completed_at) AS completed FROM participations WHERE activity_code_id = ?",
    [codeId]
  );
  return { entered: Number(row?.entered ?? 0), completed: Number(row?.completed ?? 0) };
}

/** Separación entre respuestas al fechar hacia atrás una actividad llenada al instante. */
const BACKDATE_STEP_SEC = 40;

/**
 * Un paso: entran los participantes a los que ya les tocaba y cada uno resuelve los riesgos
 * que le corresponden a esta altura. Lo pide la página del modo demo cada pocos segundos.
 */
export async function activitySimTick(codeId: number): Promise<Result<{ sim: ActivitySimStatus }>> {
  const sim = await getActivitySim(codeId);
  if (!sim) return err("Esa actividad no tiene simulación.", 404);
  const now = Date.now();
  const elapsedMs = (sim.paused_ms ?? now) - sim.started_ms;
  const t = sim.duration_ms === 0 ? 1 : Math.min(1, Math.max(0, elapsedMs / sim.duration_ms));
  const status = async (): Promise<Result<{ sim: ActivitySimStatus }>> => ({
    ok: true,
    sim: { people: sim.people, ...(await activityCounts(codeId)), progress: t, paused: sim.paused_ms !== null, done: sim.done === 1 },
  });
  if (sim.done || sim.paused_ms !== null) return status();

  const stations = await missionStations(sim.mission_id);
  if (!stations) return err("La actividad no es de escenas.", 409);
  const risks = stationRisks(stations);
  const overrides = await loadAllOverrides(stations);
  const texts = risks.map(({ def, risk }) => riskTexts(risk, overrides.get(def.key) ?? new Map()));
  let cargos: string[] = [];
  try {
    cargos = sim.cargos ? (JSON.parse(sim.cargos) as string[]) : [];
  } catch {
    cargos = [];
  }
  const askPlace = Number(sim.ask_place ?? 0) === 1;
  const personas = activityPersonas(sim.seed, sim.people, sim.crowd, cargos.length);
  const instant = sim.duration_ms === 0;

  const existing = await all<{ id: string; completed_at: string | null; n: number }>(
    `SELECT p.id, p.completed_at, (SELECT COUNT(*) FROM experience_answers ea WHERE ea.participation_id = p.id) AS n
     FROM participations p WHERE p.activity_code_id = ? AND p.id LIKE 'sim%'`,
    [codeId]
  );
  const byIndex = new Map(existing.map((r) => [simIndex(r.id), { ...r, n: Number(r.n) }]));

  const stmts: InStatement[] = [];
  for (const p of personas) {
    if (!hasEntered(p, t)) continue;
    const prev = byIndex.get(p.index);
    if (prev?.completed_at) continue;
    // Al instante: cada persona entró en algún momento de la última semana.
    const startSec = p.backdateSec + 3600;
    const ago = (sec: number) => (instant ? `datetime('now', '-${Math.max(0, Math.round(sec))} seconds')` : "datetime('now')");
    const id = prev?.id ?? simId(p.index);
    if (!prev) {
      stmts.push({
        sql: `INSERT INTO participations (id, activity_code_id, participant_name, accepted_policy_at, started_at)
              VALUES (?, ?, ?, ${ago(startSec)}, ${ago(startSec)})`,
        args: [id, codeId, p.name],
      });
      if (cargos.length || askPlace) {
        stmts.push({
          sql: "INSERT OR IGNORE INTO participant_profiles (participation_id, cargo, municipio) VALUES (?, ?, ?)",
          args: [id, cargos.length ? cargos[Math.max(0, p.cargo)] : null, askPlace ? p.municipio : null],
        });
      }
    }
    const have = prev?.n ?? 0;
    const want = risksDoneAt(p, t, risks.length);
    if (want <= have) continue;

    const plans = risks.slice(0, want).map(({ risk }, k) => planRiskAnswer(sim.seed, p, risk.id, texts[k].correct));
    const values: string[] = [];
    const args: (string | number | null)[] = [];
    for (let k = have; k < want; k++) {
      const option = plans[k];
      values.push(`(?, ?, ?, ?, ?, ${ago(startSec - (k + 1) * BACKDATE_STEP_SEC)})`);
      args.push(id, risks[k].risk.id, option, option === null ? null : texts[k].options[option], option === texts[k].correct ? 1 : 0);
    }
    stmts.push({
      sql: `INSERT OR IGNORE INTO experience_answers (participation_id, risk_id, option_index, option_text, is_correct, answered_at)
            VALUES ${values.join(", ")}`,
      args,
    });
    const s = score(
      plans.map((option, k) => ({ risk_id: risks[k].risk.id, option_index: option, is_correct: option === texts[k].correct ? 1 : 0 })),
      risks.length
    );
    const finished = want === risks.length;
    stmts.push({
      sql: `UPDATE participations SET avance = ?, puntaje = ?
              ${finished ? `, completed_at = ${ago(startSec - risks.length * BACKDATE_STEP_SEC - 30)}` : ""}
            WHERE id = ?`,
      args: [finished ? 100 : s.avance, s.puntaje, id],
    });
  }

  for (let i = 0; i < stmts.length; i += 150) await db().batch(stmts.slice(i, i + 150), "write");
  if (t >= 1) {
    await run("UPDATE sandbox_activity_sims SET done = 1 WHERE activity_code_id = ?", [codeId]);
    sim.done = 1;
  }
  return status();
}

export async function setActivitySimPaused(codeId: number, paused: boolean): Promise<Result> {
  const sim = await getActivitySim(codeId);
  if (!sim) return err("Esa actividad no tiene simulación.", 404);
  if (sim.done || paused === (sim.paused_ms !== null)) return { ok: true };
  if (paused) {
    await run("UPDATE sandbox_activity_sims SET paused_ms = ? WHERE activity_code_id = ?", [Date.now(), codeId]);
  } else {
    await run("UPDATE sandbox_activity_sims SET paused_ms = NULL, started_ms = started_ms + ? WHERE activity_code_id = ?", [
      Date.now() - sim.paused_ms!,
      codeId,
    ]);
  }
  return { ok: true };
}

// --- Lo que hay en el modo demo ------------------------------------------------------------

export interface SandboxMatch {
  id: number;
  game_id: number;
  game_title: string;
  pin: string;
  status: string;
  created_at: string;
  players: number;
  bots: number | null;
  crowd: CrowdKind | null;
}

export interface SandboxActivity {
  id: number;
  code: string;
  mission_id: string;
  title: string;
  created_at: string;
  people: number | null;
  crowd: CrowdKind | null;
  duration_ms: number | null;
  done: boolean;
  paused: boolean;
  participantes: number;
  completaron: number;
}

export async function sandboxOverview(): Promise<{ companyId: number | null; matches: SandboxMatch[]; activities: SandboxActivity[] }> {
  const companyId = await sandboxCompanyId();
  if (!companyId) return { companyId: null, matches: [], activities: [] };
  const [matches, activities] = await Promise.all([
    all<SandboxMatch>(
      `SELECT m.id, m.game_id, g.title AS game_title, m.pin, m.status, m.created_at, s.bots, s.crowd,
              (SELECT COUNT(*) FROM live_players p WHERE p.match_id = m.id AND p.kicked_at IS NULL) AS players
       FROM live_matches m
       JOIN live_games g ON g.id = m.game_id
       LEFT JOIN sandbox_live_sims s ON s.match_id = m.id
       WHERE m.company_id = ?
       ORDER BY m.id DESC LIMIT 30`,
      [companyId]
    ),
    all<Omit<SandboxActivity, "done" | "paused"> & { done: number | null; paused_ms: number | null }>(
      `SELECT ac.id, ac.code, ac.mission_id, mi.title, ac.created_at, s.people, s.crowd, s.duration_ms, s.done, s.paused_ms,
              (SELECT COUNT(*) FROM participations p WHERE p.activity_code_id = ac.id) AS participantes,
              (SELECT COUNT(*) FROM participations p WHERE p.activity_code_id = ac.id AND p.completed_at IS NOT NULL) AS completaron
       FROM activity_codes ac
       JOIN missions mi ON mi.id = ac.mission_id
       LEFT JOIN sandbox_activity_sims s ON s.activity_code_id = ac.id
       WHERE ac.company_id = ?
       ORDER BY ac.id DESC LIMIT 30`,
      [companyId]
    ),
  ]);
  return {
    companyId,
    matches: matches.map((m) => ({
      ...m,
      id: Number(m.id),
      game_id: Number(m.game_id),
      players: Number(m.players),
      bots: m.bots === null ? null : Number(m.bots),
    })),
    activities: activities.map(({ paused_ms, ...a }) => ({
      ...a,
      id: Number(a.id),
      people: a.people === null ? null : Number(a.people),
      duration_ms: a.duration_ms === null ? null : Number(a.duration_ms),
      done: Number(a.done ?? 0) === 1,
      paused: paused_ms !== null,
      participantes: Number(a.participantes),
      completaron: Number(a.completaron),
    })),
  };
}

/** Borra todas las partidas y actividades del modo demo, con sus jugadores y respuestas. */
export async function resetSandbox(): Promise<void> {
  const companyId = await sandboxCompanyId();
  if (!companyId) return;
  await db().batch(
    [
      { sql: "DELETE FROM live_matches WHERE company_id = ?", args: [companyId] },
      { sql: "DELETE FROM activity_codes WHERE company_id = ?", args: [companyId] },
    ],
    "write"
  );
}
