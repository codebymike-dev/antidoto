import "server-only";
import { all, one, run } from "./db";
import type { AdminUser } from "./auth";
import { companyFilter, LIVE_CODE } from "./scope";
import { BUILDS, buildMissionId, getBuild, type BuildDef, type BuildTextOverride, type BuildTexts } from "./bricks/challenges";
import { decodeBuild } from "./bricks/codec";
import { getKit, type KitDef } from "./bricks/kits";
import { effectiveTimeLimit } from "./bricks/expo";
import type { Brick } from "./bricks/world";

/** Qué reto de construcción usa una misión; null si es otra clase de actividad. */
export async function missionBuild(missionId: string): Promise<BuildDef | null> {
  const row = await one<{ build_key: string }>("SELECT build_key FROM mission_builds WHERE mission_id = ?", [missionId]);
  return row ? getBuild(row.build_key) : null;
}

/** El kit de piezas asignado con el código de esta participación; null = todas las piezas. */
export async function participationKit(participationId: string): Promise<KitDef | null> {
  const row = await one<{ kit_key: string }>(
    `SELECT k.kit_key FROM participations p JOIN activity_code_kit k ON k.activity_code_id = p.activity_code_id WHERE p.id = ?`,
    [participationId],
  );
  return row ? getKit(row.kit_key) : null;
}

/**
 * El tiempo para construir que vale para una participación: el que el admin le puso al código
 * (fase 9) o, si no lo cambió, el del reto. null = sin reloj.
 */
export async function participationTimeLimit(participationId: string, def: BuildDef): Promise<number | null> {
  const row = await one<{ has: number; build_seconds: number | null }>(
    `SELECT (t.activity_code_id IS NOT NULL) AS has, t.build_seconds
     FROM participations p LEFT JOIN activity_code_timing t ON t.activity_code_id = p.activity_code_id
     WHERE p.id = ?`,
    [participationId],
  );
  const override = row && Number(row.has) === 1 ? (row.build_seconds === null ? null : Number(row.build_seconds)) : undefined;
  return effectiveTimeLimit(def.timeLimit, override);
}

export async function loadBuildOverride(key: string): Promise<BuildTextOverride> {
  const row = await one<BuildTexts>("SELECT title, prompt, reflection FROM build_texts WHERE build_key = ?", [key]);
  return row ? { title: row.title, prompt: row.prompt, reflection: row.reflection } : null;
}

/**
 * Crea (si falta) la misión que representa al reto en actividades y códigos. Id fijo por reto:
 * correrlo dos veces no duplica nada. El título se resincroniza con los textos vigentes.
 */
export async function ensureBuildMission(def: BuildDef, title: string): Promise<string> {
  const id = buildMissionId(def.key);
  await run(
    `INSERT INTO missions (id, tag, title, description) VALUES (?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET title = excluded.title`,
    [id, def.tag, title, def.description],
  );
  await run("INSERT OR IGNORE INTO mission_builds (mission_id, build_key) VALUES (?, ?)", [id, def.key]);
  return id;
}

export interface BuildLibraryItem {
  def: BuildDef;
  texts: BuildTexts;
  edited: boolean;
  missionId: string | null;
  participantes: number;
  obras: number;
}

/** Los retos de la biblioteca con su uso (participantes y obras visibles para el usuario). */
export async function listBuildLibrary(user: AdminUser): Promise<BuildLibraryItem[]> {
  const { clause, args } = companyFilter(user.role, user.company_id);
  const rows = await all<{ build_key: string; mission_id: string; participantes: number; obras: number }>(
    `SELECT mb.build_key, mb.mission_id, COUNT(p.id) AS participantes, COUNT(w.submitted_at) AS obras
     FROM mission_builds mb
     JOIN missions m ON m.id = mb.mission_id AND m.archived_at IS NULL
     LEFT JOIN activity_codes ac ON ac.mission_id = mb.mission_id AND ${LIVE_CODE} ${clause}
     LEFT JOIN participations p ON p.activity_code_id = ac.id
     LEFT JOIN brick_works w ON w.participation_id = p.id
     GROUP BY mb.mission_id`,
    args,
  );
  const edits = await all<BuildTexts & { build_key: string }>("SELECT build_key, title, prompt, reflection FROM build_texts");
  return BUILDS.map((def) => {
    const row = rows.find((r) => r.build_key === def.key);
    const edit = edits.find((e) => e.build_key === def.key);
    return {
      def,
      texts: edit ? { title: edit.title, prompt: edit.prompt, reflection: edit.reflection } : def.defaults,
      edited: !!edit,
      missionId: row?.mission_id ?? null,
      participantes: Number(row?.participantes ?? 0),
      obras: Number(row?.obras ?? 0),
    };
  });
}

export interface WorkDraft {
  bricks: Brick[];
  /** Milisegundos que lleva corriendo el reloj del reto. */
  elapsedMs: number;
  started: boolean;
}

/** La obra en curso de un participante, para retomarla donde iba. */
export async function loadDraft(participationId: string, base: number): Promise<WorkDraft> {
  const row = await one<{ data: ArrayBuffer | null; started_ms: number }>(
    "SELECT data, started_ms FROM brick_works WHERE participation_id = ?",
    [participationId],
  );
  if (!row) return { bricks: [], elapsedMs: 0, started: false };
  let bricks: Brick[] = [];
  if (row.data) {
    try {
      const decoded = decodeBuild(new Uint8Array(row.data));
      if (decoded.base === base) bricks = decoded.bricks;
    } catch {
      // Una obra ilegible no debe impedir seguir jugando: se arranca de cero.
    }
  }
  return { bricks, elapsedMs: Math.max(0, Date.now() - Number(row.started_ms)), started: true };
}

export interface WorkSummary {
  participationId: string;
  title: string | null;
  phrase: string | null;
  argument: string | null;
  brickCount: number;
  bricks: Brick[];
  hasImage: boolean;
  submittedAt: string | null;
}

export async function loadWork(participationId: string): Promise<WorkSummary | null> {
  const row = await one<{ data: ArrayBuffer | null; title: string | null; phrase: string | null; argument: string | null; brick_count: number; has_image: number; submitted_at: string | null }>(
    `SELECT w.data, w.title, w.phrase, a.body AS argument, w.brick_count, w.image IS NOT NULL AS has_image, w.submitted_at
     FROM brick_works w LEFT JOIN brick_work_arguments a ON a.participation_id = w.participation_id
     WHERE w.participation_id = ?`,
    [participationId],
  );
  if (!row) return null;
  let bricks: Brick[] = [];
  try {
    if (row.data) bricks = decodeBuild(new Uint8Array(row.data)).bricks;
  } catch {
    bricks = [];
  }
  return {
    participationId,
    title: row.title,
    phrase: row.phrase,
    argument: row.argument,
    brickCount: Number(row.brick_count),
    bricks,
    hasImage: Number(row.has_image) === 1,
    submittedAt: row.submitted_at,
  };
}

export interface GalleryWork {
  participationId: string;
  participant: string;
  empresa: string;
  title: string | null;
  phrase: string | null;
  /** La argumentación que escribió al entregar (fase 9); null en los retos que no la piden. */
  argument: string | null;
  brickCount: number;
  submittedAt: string;
  /** Su autor prefirió no mostrarla en el mural. */
  hidden: boolean;
}

/** Obras entregadas de una actividad, con el mismo alcance por empresa que los reportes. */
export async function listWorks(missionId: string, user: AdminUser): Promise<GalleryWork[]> {
  const { clause, args } = companyFilter(user.role, user.company_id);
  const rows = await all<{
    participation_id: string;
    participant_name: string;
    empresa: string;
    title: string | null;
    phrase: string | null;
    argument: string | null;
    brick_count: number;
    submitted_at: string;
    hidden: number;
  }>(
    `SELECT w.participation_id, p.participant_name, c.name AS empresa, w.title, w.phrase, a.body AS argument, w.brick_count, w.submitted_at,
            EXISTS (SELECT 1 FROM brick_work_hidden h WHERE h.participation_id = w.participation_id) AS hidden
     FROM brick_works w
     LEFT JOIN brick_work_arguments a ON a.participation_id = w.participation_id
     JOIN participations p ON p.id = w.participation_id
     JOIN activity_codes ac ON ac.id = p.activity_code_id
     JOIN companies c ON c.id = ac.company_id
     WHERE ac.mission_id = ? AND w.submitted_at IS NOT NULL AND ${LIVE_CODE} ${clause}
     ORDER BY w.submitted_at DESC`,
    [missionId, ...args],
  );
  return rows.map((r) => ({
    participationId: r.participation_id,
    participant: r.participant_name,
    empresa: r.empresa,
    title: r.title,
    phrase: r.phrase,
    argument: r.argument,
    brickCount: Number(r.brick_count),
    submittedAt: r.submitted_at,
    hidden: Number(r.hidden) === 1,
  }));
}

/**
 * La foto de una obra, si quien la pide puede verla: el mismo participante (su cookie) o un
 * admin con alcance sobre la empresa del código.
 */
export async function workImage(participationId: string, viewer: { participationId: string | null; user: AdminUser | null }) {
  const row = await one<{ image: ArrayBuffer | null; image_mime: string | null; company_id: number }>(
    `SELECT w.image, w.image_mime, ac.company_id
     FROM brick_works w
     JOIN participations p ON p.id = w.participation_id
     JOIN activity_codes ac ON ac.id = p.activity_code_id
     WHERE w.participation_id = ?`,
    [participationId],
  );
  if (!row?.image || !row.image_mime) return null;
  const own = viewer.participationId === participationId;
  const admin = viewer.user && (viewer.user.role === "super" || viewer.user.company_id === Number(row.company_id));
  if (!own && !admin) return null;
  return { body: new Uint8Array(row.image), mime: row.image_mime };
}

// --- Visor en tiempo real ---------------------------------------------------------------------

export interface WatchedWork {
  id: string;
  name: string;
  started: boolean;
  submitted: boolean;
  count: number;
  /** Epoch en ms del último guardado; null si no ha empezado. */
  updatedMs: number | null;
  /** La obra codificada en base64, solo si cambió desde `since`. */
  data?: string;
}

/**
 * Las obras de un reto en una empresa, para el visor del admin. El constructor de cada persona
 * guarda solo unos segundos después de cada cambio; el visor pregunta seguido y recibe completas
 * solo las obras que cambiaron desde la última vez (`since`, la hora que le dio el servidor).
 */
export async function watchWorks(
  missionId: string,
  companyId: number,
  user: AdminUser,
  since: string | null,
): Promise<{ ok: true; now: string; base: number; works: WatchedWork[] } | { ok: false }> {
  if (user.role === "empresa" && user.company_id !== companyId) return { ok: false };
  const def = await missionBuild(missionId);
  if (!def) return { ok: false };
  const now = (await one<{ now: string }>("SELECT datetime('now') AS now"))!.now;
  const rows = await all<{
    id: string;
    name: string;
    completed_at: string | null;
    started: number;
    brick_count: number | null;
    updated_at: string | null;
    data: ArrayBuffer | null;
  }>(
    `SELECT p.id, p.participant_name AS name, p.completed_at,
            (w.participation_id IS NOT NULL) AS started, w.brick_count, w.updated_at,
            CASE WHEN w.updated_at >= ? THEN w.data END AS data
     FROM participations p
     JOIN activity_codes ac ON ac.id = p.activity_code_id
     LEFT JOIN brick_works w ON w.participation_id = p.id
     WHERE ac.mission_id = ? AND ac.company_id = ?
       AND NOT EXISTS (SELECT 1 FROM activity_code_archive a WHERE a.activity_code_id = ac.id)
     ORDER BY p.started_at`,
    [since ?? "", missionId, companyId],
  );
  return {
    ok: true,
    now,
    base: def.base,
    works: rows.map((r) => ({
      id: r.id,
      name: r.name,
      started: Number(r.started) === 1,
      submitted: r.completed_at !== null,
      count: Number(r.brick_count ?? 0),
      updatedMs: r.updated_at ? Date.parse(`${r.updated_at.replace(" ", "T")}Z`) : null,
      ...(r.data ? { data: Buffer.from(new Uint8Array(r.data)).toString("base64") } : {}),
    })),
  };
}
