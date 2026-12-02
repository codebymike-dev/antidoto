import "server-only";
import { all } from "./db";
import type { AdminUser } from "./auth";
import { companyFilter, LIVE_CODE } from "./scope";
import { getTeamMode, teamIdentity } from "./bricks/team";

// Registro de obras (fase 9 de docs/plan-construccion-3d.md): todo lo que se armó, por empresa y
// por actividad, con su foto y su argumentación. Une los retos individuales (una actividad = un
// reto asignado a la empresa, con todos sus códigos) y las sesiones en equipo con empresa.

export interface RegistryWork {
  id: string;
  kind: "individual" | "equipo";
  src: string;
  title: string | null;
  author: string;
  argument: string | null;
  brickCount: number;
  /** "YYYY-MM-DD HH:MM:SS" (UTC) de la entrega o del cierre de la sesión. */
  date: string;
  /** Su autor prefirió no mostrarla en el mural ni en la exposición. */
  hidden: boolean;
  color: string | null;
}

export interface RegistryActivity {
  /** "m:<misión>" para un reto individual, "s:<sesión>" para una sesión en equipo. */
  key: string;
  title: string;
  kind: "individual" | "equipo";
  works: RegistryWork[];
  /** Para entrar a exponerla o a sus resultados. */
  expoHref: string;
  resultsHref: string;
  firstDate: string;
  lastDate: string;
}

export interface RegistryCompany {
  id: number;
  name: string;
  activities: RegistryActivity[];
}

export interface RegistryFilter {
  companyId: number | null;
  /** Clave de una actividad ("m:..." o "s:..."); null = todas. */
  activity: string | null;
}

interface IndividualRow {
  participation_id: string;
  participant_name: string;
  company_id: number;
  empresa: string;
  mission_id: string;
  mission_title: string;
  title: string | null;
  phrase: string | null;
  argument: string | null;
  brick_count: number;
  submitted_at: string;
  hidden: number;
}

interface TeamRow {
  team_id: number;
  position: number;
  session_id: number;
  mode: string;
  pin: string;
  company_id: number;
  empresa: string;
  bricks: string;
  finished_at: string | null;
  created_at: string;
  title: string | null;
  body: string | null;
  hidden: number;
}

const countBricks = (json: string) => {
  try {
    const v = JSON.parse(json);
    return Array.isArray(v) ? v.length : 0;
  } catch {
    return 0;
  }
};

export async function worksRegistry(user: AdminUser, filter: RegistryFilter): Promise<RegistryCompany[]> {
  const companyId = user.role === "empresa" ? user.company_id : filter.companyId;
  const scope = companyFilter(user.role, user.company_id);
  const onlyCompany = companyId ? { clause: "AND ac.company_id = ?", args: [companyId] } : { clause: "", args: [] as number[] };
  const wantMission = filter.activity?.startsWith("m:") ? filter.activity.slice(2) : null;
  const wantSession = filter.activity?.startsWith("s:") ? Number(filter.activity.slice(2)) : null;

  const individual = wantSession
    ? []
    : await all<IndividualRow>(
        `SELECT w.participation_id, p.participant_name, ac.company_id, c.name AS empresa, ac.mission_id, m.title AS mission_title,
                w.title, w.phrase, a.body AS argument, w.brick_count, w.submitted_at,
                EXISTS (SELECT 1 FROM brick_work_hidden h WHERE h.participation_id = w.participation_id) AS hidden
         FROM brick_works w
         JOIN participations p ON p.id = w.participation_id
         JOIN activity_codes ac ON ac.id = p.activity_code_id
         JOIN companies c ON c.id = ac.company_id
         JOIN missions m ON m.id = ac.mission_id
         LEFT JOIN brick_work_arguments a ON a.participation_id = w.participation_id
         WHERE w.submitted_at IS NOT NULL AND ${LIVE_CODE} ${scope.clause} ${onlyCompany.clause}
           ${wantMission ? "AND ac.mission_id = ?" : ""}
         ORDER BY w.submitted_at`,
        [...scope.args, ...onlyCompany.args, ...(wantMission ? [wantMission] : [])],
      );

  // Las sesiones en equipo solo entran al registro si tienen empresa (las de prueba no).
  const teams = wantMission
    ? []
    : await all<TeamRow>(
        `SELECT t.id AS team_id, t.position, s.id AS session_id, s.mode, s.pin, s.company_id, c.name AS empresa, t.bricks,
                s.finished_at, s.created_at, ta.title, ta.body,
                EXISTS (SELECT 1 FROM brick_team_hidden h WHERE h.team_id = t.id) AS hidden
         FROM brick_teams t
         JOIN brick_sessions s ON s.id = t.session_id
         JOIN companies c ON c.id = s.company_id
         JOIN brick_team_photos ph ON ph.team_id = t.id
         LEFT JOIN brick_team_arguments ta ON ta.team_id = t.id
         WHERE s.status = 'finished'
           AND NOT EXISTS (SELECT 1 FROM company_archive xc WHERE xc.company_id = s.company_id)
           ${companyId ? "AND s.company_id = ?" : ""}
           ${wantSession ? "AND s.id = ?" : ""}
         ORDER BY s.id, t.position`,
        [...(companyId ? [companyId] : []), ...(wantSession ? [wantSession] : [])],
      );
  const members = teams.length
    ? await all<{ team_id: number; nickname: string }>(
        `SELECT team_id, nickname FROM brick_players WHERE team_id IN (${teams.map(() => "?").join(",")}) ORDER BY slot`,
        teams.map((t) => t.team_id),
      )
    : [];

  const companies = new Map<number, RegistryCompany>();
  const activityOf = (cid: number, name: string, key: string, make: () => Omit<RegistryActivity, "works" | "firstDate" | "lastDate">) => {
    let company = companies.get(cid);
    if (!company) companies.set(cid, (company = { id: cid, name, activities: [] }));
    let act = company.activities.find((a) => a.key === key);
    if (!act) company.activities.push((act = { ...make(), works: [], firstDate: "", lastDate: "" }));
    return act;
  };
  const push = (act: RegistryActivity, w: RegistryWork) => {
    act.works.push(w);
    if (!act.firstDate || w.date < act.firstDate) act.firstDate = w.date;
    if (w.date > act.lastDate) act.lastDate = w.date;
  };

  for (const r of individual) {
    const cid = Number(r.company_id);
    const act = activityOf(cid, r.empresa, `m:${r.mission_id}`, () => ({
      key: `m:${r.mission_id}`,
      title: r.mission_title,
      kind: "individual",
      expoHref: `/admin/exponer/${r.mission_id}/${cid}`,
      resultsHref: `/admin/empresas/${cid}/actividades/${r.mission_id}`,
    }));
    push(act, {
      id: r.participation_id,
      kind: "individual",
      src: `/obra/${r.participation_id}`,
      title: r.title,
      author: r.participant_name,
      argument: r.argument ?? r.phrase,
      brickCount: Number(r.brick_count),
      date: r.submitted_at,
      hidden: Number(r.hidden) === 1,
      color: null,
    });
  }

  for (const t of teams) {
    const cid = Number(t.company_id);
    const sid = Number(t.session_id);
    const bricks = countBricks(t.bricks);
    if (bricks === 0) continue;
    const act = activityOf(cid, t.empresa, `s:${sid}`, () => ({
      key: `s:${sid}`,
      title: `${getTeamMode(t.mode)?.title ?? "Construcción en equipo"} · PIN ${t.pin.slice(0, 3)} ${t.pin.slice(3)}`,
      kind: "equipo",
      expoHref: `/admin/equipos/${sid}/exponer`,
      resultsHref: `/admin/reporte/equipos/${sid}`,
    }));
    const identity = teamIdentity(Number(t.position));
    const names = members.filter((m) => Number(m.team_id) === Number(t.team_id)).map((m) => m.nickname);
    push(act, {
      id: `t${t.team_id}`,
      kind: "equipo",
      src: `/api/bricks/photo/${t.team_id}`,
      title: t.title,
      author: names.length ? `${identity.name}: ${names.join(", ")}` : identity.name,
      argument: t.body,
      brickCount: bricks,
      date: t.finished_at ?? t.created_at,
      hidden: Number(t.hidden) === 1,
      color: identity.color,
    });
  }

  const list = [...companies.values()].sort((a, b) => a.name.localeCompare(b.name, "es"));
  // Lo más reciente primero dentro de cada empresa.
  for (const c of list) c.activities.sort((a, b) => b.lastDate.localeCompare(a.lastDate));
  return list;
}

/** Las actividades con obras que el usuario puede ver, para el filtro. */
export async function registryActivityOptions(user: AdminUser, companyId: number | null): Promise<{ key: string; title: string }[]> {
  const all_ = await worksRegistry(user, { companyId, activity: null });
  const seen = new Map<string, string>();
  for (const c of all_) for (const a of c.activities) if (!seen.has(a.key)) seen.set(a.key, a.kind === "individual" || companyId ? a.title : `${a.title} (${c.name})`);
  return [...seen.entries()].map(([key, title]) => ({ key, title })).sort((a, b) => a.title.localeCompare(b.title, "es"));
}
