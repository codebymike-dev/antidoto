import "server-only";
import { all, one, run } from "./db";
import type { AdminUser } from "./auth";
import { LIVE_CODE } from "./scope";
import { buildTexts, getBuild } from "./bricks/challenges";
import { EXPO_TIME } from "./bricks/expo";
import { getTeamMode, teamIdentity } from "./bricks/team";
import { loadBuildOverride } from "./build-data";
import { getSessionForHost, teamsOf } from "./brick-session";

// Exposición de las obras (fase 9 de docs/plan-construccion-3d.md): todas en una cuadrícula en el
// proyector y, cuando alguien expone, la suya destacada el tiempo que el admin definió. Sirve
// para los retos individuales (por actividad y empresa) y para las sesiones en equipo.

/** La clave del reto de construcción de una misión ("bld-<clave>"), o null si es otra cosa. */
export function buildKeyOf(missionId: string): string | null {
  if (!missionId.startsWith("bld-")) return null;
  const key = missionId.slice(4);
  return getBuild(key) ? key : null;
}

/** Los tiempos vigentes de un código: los suyos o, si no tiene, los del reto. */
export function codeTiming(a: { mission_id: string; timing: { buildSeconds: number | null; expoSeconds: number } | null }) {
  if (a.timing) return a.timing;
  const key = buildKeyOf(a.mission_id);
  return { buildSeconds: key ? getBuild(key)!.timeLimit : null, expoSeconds: EXPO_TIME.default };
}

export interface ExpoWork {
  /** Único en la exposición: id de la participación o "t<id del equipo>". */
  id: string;
  /** Ruta de la foto (privada, revisa el alcance del admin). */
  src: string;
  title: string | null;
  /** Quién la hizo: la persona o los integrantes del equipo. */
  author: string;
  argument: string | null;
  /** Color del equipo, para el punto junto al nombre. */
  color: string | null;
  brickCount: number;
}

export interface Expo {
  heading: string;
  subheading: string;
  works: ExpoWork[];
  /** Obras que su autor prefirió no mostrar: no salen en el proyector. */
  hidden: number;
  expoSeconds: number;
  backHref: string;
}

const canSee = (user: AdminUser, companyId: number) => user.role === "super" || user.company_id === companyId;

/** Las obras entregadas de un reto en una empresa, en el orden en que se entregaron. */
export async function individualExpo(missionId: string, companyId: number, user: AdminUser): Promise<Expo | null> {
  if (!canSee(user, companyId)) return null;
  const key = buildKeyOf(missionId);
  if (!key) return null;
  const company = await one<{ name: string }>("SELECT name FROM companies WHERE id = ?", [companyId]);
  if (!company) return null;
  const def = getBuild(key)!;
  const texts = buildTexts(def, await loadBuildOverride(key));
  const rows = await all<{
    participation_id: string;
    participant_name: string;
    title: string | null;
    phrase: string | null;
    argument: string | null;
    brick_count: number;
    hidden: number;
  }>(
    `SELECT w.participation_id, p.participant_name, w.title, w.phrase, a.body AS argument, w.brick_count,
            EXISTS (SELECT 1 FROM brick_work_hidden h WHERE h.participation_id = w.participation_id) AS hidden
     FROM brick_works w
     JOIN participations p ON p.id = w.participation_id
     JOIN activity_codes ac ON ac.id = p.activity_code_id
     LEFT JOIN brick_work_arguments a ON a.participation_id = w.participation_id
     WHERE ac.mission_id = ? AND ac.company_id = ? AND w.submitted_at IS NOT NULL AND w.image IS NOT NULL AND ${LIVE_CODE}
     ORDER BY w.submitted_at, w.participation_id`,
    [missionId, companyId],
  );
  const shown = rows.filter((r) => Number(r.hidden) !== 1);
  return {
    heading: texts.title,
    subheading: company.name,
    works: shown.map((r) => ({
      id: r.participation_id,
      src: `/obra/${r.participation_id}`,
      title: r.title,
      author: r.participant_name,
      // Las obras de antes de la fase 9 solo tienen frase: se expone con ella.
      argument: r.argument ?? r.phrase,
      color: null,
      brickCount: Number(r.brick_count),
    })),
    hidden: rows.length - shown.length,
    expoSeconds: await individualExpoSeconds(missionId, companyId),
    backHref: `/admin/empresas/${companyId}`,
  };
}

/** El tiempo de exposición del código más nuevo de la actividad en la empresa. */
async function individualExpoSeconds(missionId: string, companyId: number): Promise<number> {
  const row = await one<{ expo_seconds: number }>(
    `SELECT t.expo_seconds FROM activity_codes ac JOIN activity_code_timing t ON t.activity_code_id = ac.id
     WHERE ac.mission_id = ? AND ac.company_id = ? AND ${LIVE_CODE}
     ORDER BY ac.created_at DESC, ac.id DESC LIMIT 1`,
    [missionId, companyId],
  );
  return row ? Number(row.expo_seconds) : EXPO_TIME.default;
}

/** Las obras de una sesión en equipo que ya terminó, con la argumentación de cada equipo. */
export async function teamExpo(sessionId: number, user: AdminUser): Promise<(Expo & { missingPhotos: number }) | null> {
  const s = await getSessionForHost(sessionId, user);
  if (!s || s.status !== "finished") return null;
  const [teams, photos, hidden, args, expo, company] = await Promise.all([
    teamsOf(s.id),
    all<{ team_id: number }>("SELECT p.team_id FROM brick_team_photos p JOIN brick_teams t ON t.id = p.team_id WHERE t.session_id = ?", [s.id]),
    all<{ team_id: number }>("SELECT h.team_id FROM brick_team_hidden h JOIN brick_teams t ON t.id = h.team_id WHERE t.session_id = ?", [s.id]),
    all<{ team_id: number; title: string; body: string }>(
      "SELECT a.team_id, a.title, a.body FROM brick_team_arguments a JOIN brick_teams t ON t.id = a.team_id WHERE t.session_id = ?",
      [s.id],
    ),
    one<{ expo_seconds: number }>("SELECT expo_seconds FROM brick_session_expo WHERE session_id = ?", [s.id]),
    s.company_id === null ? null : one<{ name: string }>("SELECT name FROM companies WHERE id = ?", [s.company_id]),
  ]);
  const withPhoto = new Set(photos.map((p) => Number(p.team_id)));
  const hiddenIds = new Set(hidden.map((h) => Number(h.team_id)));
  const built = teams.filter((t) => t.bricks.length > 0 && t.members.length > 0);
  const visible = built.filter((t) => !hiddenIds.has(t.id));
  const shown = visible.filter((t) => withPhoto.has(t.id));
  return {
    heading: getTeamMode(s.mode)?.title ?? "Construcción en equipo",
    subheading: `${company ? `${company.name} · ` : ""}PIN ${s.pin.slice(0, 3)} ${s.pin.slice(3)}`,
    works: shown.map((t) => {
      const arg = args.find((a) => Number(a.team_id) === t.id);
      return {
        id: `t${t.id}`,
        src: `/api/bricks/photo/${t.id}`,
        title: arg?.title ?? null,
        author: `${teamIdentity(t.position).name}: ${t.members.map((m) => m.nickname).join(", ")}`,
        argument: arg?.body ?? null,
        color: t.color,
        brickCount: t.bricks.length,
      };
    }),
    hidden: built.length - visible.length,
    missingPhotos: visible.length - shown.length,
    expoSeconds: expo ? Number(expo.expo_seconds) : EXPO_TIME.default,
    backHref: `/admin/equipos/${s.id}`,
  };
}

/**
 * Guarda el tiempo de exposición que el admin ajustó en el proyector. En los retos individuales
 * va a todos los códigos vivos de la actividad en la empresa; si un código no tenía tiempos
 * propios, conserva el reloj del reto.
 */
export async function storeExpoSeconds(target: { missionId: string; companyId: number } | { sessionId: number }, seconds: number, user: AdminUser): Promise<boolean> {
  if ("sessionId" in target) {
    const s = await getSessionForHost(target.sessionId, user);
    if (!s) return false;
    await run(
      `INSERT INTO brick_session_expo (session_id, expo_seconds) VALUES (?, ?)
       ON CONFLICT(session_id) DO UPDATE SET expo_seconds = excluded.expo_seconds`,
      [s.id, seconds],
    );
    return true;
  }
  if (!canSee(user, target.companyId)) return false;
  const key = buildKeyOf(target.missionId);
  if (!key) return false;
  await run(
    `INSERT INTO activity_code_timing (activity_code_id, build_seconds, expo_seconds, updated_at)
     SELECT ac.id, ?, ?, datetime('now') FROM activity_codes ac
     WHERE ac.mission_id = ? AND ac.company_id = ? AND ${LIVE_CODE}
     ON CONFLICT(activity_code_id) DO UPDATE SET expo_seconds = excluded.expo_seconds, updated_at = excluded.updated_at`,
    [getBuild(key)!.timeLimit, seconds, target.missionId, target.companyId],
  );
  return true;
}
