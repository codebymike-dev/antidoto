import "server-only";
import { all } from "./db";
import type { AdminUser } from "./auth";
import { companyFilter, LIVE_CODE } from "./scope";
import { resolveEstado } from "./queries";
import { expiryInstant } from "./expiry";
import { shortCode } from "./codes";
import { BRICKS_VISIBLE } from "./bricks/visible";
import { getLiveSummary } from "./sidebar-data";
import type { LiveSummary } from "./sidebar-types";

// Datos del Inicio del portal (rediseño aprobado el 2026-12-02): lo que pasa ahora, lo que pide
// atención, los cierres que vienen y lo nuevo del catálogo. Todo sale de tablas que ya existen.

const DAY_MS = 86_400_000;
/** Un grupo con gente que no avanza en estos días pide atención. */
const STALE_DAYS = 5;
/** Un grupo creado hace estos días al que nadie ha entrado pide atención. */
const EMPTY_DAYS = 2;
/** Los cierres dentro de esta ventana salen en "Requiere atención" si falta gente. */
const CLOSING_DAYS = 7;
/** Lo agregado al catálogo en estos días lleva la marca "Nuevo". */
const NEW_DAYS = 14;

export interface HomeMission {
  id: string;
  title: string;
  tag: string;
  kind: "escenas" | "construccion";
  groups: number;
  participantes: number;
  pendientes: number;
  avance: number;
  /** Empresa(s) donde corre: "Café Altamira" o "3 empresas". Nulo para el admin de empresa. */
  where: string | null;
  /** "Cierra en 13 días", "Cierra hoy" o nulo si no vence. */
  closing: string | null;
}

export interface HomeAlert {
  kind: "stale" | "empty" | "closing";
  title: string;
  detail: string;
  cta: string;
  href: string;
}

export interface HomeUpcoming {
  day: string;
  month: string;
  title: string;
  detail: string;
  pendientes: number;
  href: string;
}

export interface HomeNews {
  id: string;
  title: string;
  kind: "escenas" | "construccion";
  isNew: boolean;
  href: string;
}

export interface HomeStat {
  label: string;
  value: string;
  context: string;
  /** El contexto es una buena noticia (se pinta en verde). */
  up: boolean;
}

export interface HomeData {
  live: LiveSummary | null;
  stats: HomeStat[];
  missions: HomeMission[];
  alerts: HomeAlert[];
  upcoming: HomeUpcoming[];
  news: HomeNews[];
}

interface CodeRow {
  id: number;
  code: string;
  mission_id: string;
  title: string;
  tag: string;
  is_build: number;
  company_id: number;
  empresa: string;
  estado: string;
  expires_at: string | null;
  created_at: string;
  participantes: number;
  completaron: number;
  avance: number;
  last_move: string | null;
  new_week: number | null;
  done_week: number | null;
}

/** Actividades jugables: escenas y, si están visibles, retos de construcción. */
const PLAYABLE = `(EXISTS (SELECT 1 FROM mission_experiences me WHERE me.mission_id = m.id)
  OR (${BRICKS_VISIBLE ? 1 : 0} = 1 AND EXISTS (SELECT 1 FROM mission_builds mb WHERE mb.mission_id = m.id)))`;

/** "2026-12-02 15:04:05" de SQLite (UTC) a milisegundos. */
function sqlTime(value: string): number {
  return Date.parse(value.includes("T") ? value : `${value.replace(" ", "T")}Z`);
}

function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

function closingLabel(expira: string | null, now: number): string | null {
  if (!expira) return null;
  const days = Math.floor((expiryInstant(expira) - now) / DAY_MS);
  if (days <= 0) return "Cierra hoy";
  if (days === 1) return "Cierra mañana";
  return `Cierra en ${days} días`;
}

const DATE_PARTS = new Intl.DateTimeFormat("es-CO", { timeZone: "America/Bogota", day: "2-digit", month: "short" });

function dayMonth(expira: string): { day: string; month: string } {
  const parts = DATE_PARTS.formatToParts(new Date(expiryInstant(expira)));
  const day = parts.find((p) => p.type === "day")?.value ?? "";
  const month = (parts.find((p) => p.type === "month")?.value ?? "").replace(".", "").toUpperCase();
  return { day, month };
}

export async function getHomeData(user: AdminUser): Promise<HomeData> {
  const isSuper = user.role === "super";
  const { clause, args } = companyFilter(user.role, user.company_id);
  const now = Date.now();

  const [rows, newsRows, live] = await Promise.all([
    all<CodeRow>(
      `SELECT ac.id, ac.code, ac.mission_id, m.title, m.tag,
              EXISTS (SELECT 1 FROM mission_builds mb WHERE mb.mission_id = m.id) AS is_build,
              ac.company_id, c.name AS empresa, ac.estado, ac.expires_at, ac.created_at,
              COUNT(p.id) AS participantes,
              COUNT(p.completed_at) AS completaron,
              CAST(COALESCE(AVG(p.avance), 0) AS INTEGER) AS avance,
              MAX(COALESCE(p.completed_at, p.started_at)) AS last_move,
              SUM(p.started_at >= datetime('now', '-7 days')) AS new_week,
              SUM(p.completed_at >= datetime('now', '-7 days')) AS done_week
       FROM activity_codes ac
       JOIN missions m ON m.id = ac.mission_id AND m.archived_at IS NULL
       JOIN companies c ON c.id = ac.company_id
       LEFT JOIN participations p ON p.activity_code_id = ac.id
       WHERE ${LIVE_CODE} AND ${PLAYABLE} ${clause}
       GROUP BY ac.id`,
      args
    ),
    // Solo el superadmin ve el catálogo: hay actividades hechas a la medida de
    // una empresa y no se le muestran a otra.
    isSuper
      ? all<{ id: string; title: string; is_build: number; created_at: string }>(
          `SELECT m.id, m.title, m.created_at,
                  EXISTS (SELECT 1 FROM mission_builds mb WHERE mb.mission_id = m.id) AS is_build
           FROM missions m
           WHERE m.archived_at IS NULL AND ${PLAYABLE}
           ORDER BY m.created_at DESC
           LIMIT 3`
        )
      : Promise.resolve([]),
    getLiveSummary(user),
  ]);

  const codes = rows.map((r) => ({
    ...r,
    participantes: Number(r.participantes),
    completaron: Number(r.completaron),
    avance: Number(r.avance),
    newWeek: Number(r.new_week ?? 0),
    doneWeek: Number(r.done_week ?? 0),
    estado: resolveEstado(r.estado, r.expires_at),
    group: shortCode(r.code),
  }));
  const active = codes.filter((c) => c.estado === "activo");

  // Actividades en curso: una tarjeta por actividad, sumando sus grupos abiertos.
  const byMission = new Map<string, typeof active>();
  for (const c of active) byMission.set(c.mission_id, [...(byMission.get(c.mission_id) ?? []), c]);
  const missions: HomeMission[] = [...byMission.values()]
    .map((list) => {
      const first = list[0];
      const participantes = list.reduce((n, c) => n + c.participantes, 0);
      const avance = participantes ? Math.round(list.reduce((n, c) => n + c.avance * c.participantes, 0) / participantes) : 0;
      const companies = [...new Set(list.map((c) => c.empresa))];
      const soonest = list
        .map((c) => c.expires_at)
        .filter((e): e is string => !!e)
        .sort((a, b) => expiryInstant(a) - expiryInstant(b))[0];
      return {
        id: first.mission_id,
        title: first.title,
        tag: first.tag,
        kind: Number(first.is_build) === 1 ? ("construccion" as const) : ("escenas" as const),
        groups: list.length,
        participantes,
        pendientes: list.reduce((n, c) => n + (c.participantes - c.completaron), 0),
        avance,
        where: isSuper ? (companies.length === 1 ? companies[0] : `${companies.length} empresas`) : null,
        closing: closingLabel(soonest ?? null, now),
      };
    })
    .sort((a, b) => b.participantes - a.participantes);

  // Requiere atención: lo que se puede resolver hoy con un clic.
  const alerts: (HomeAlert & { weight: number })[] = [];
  for (const c of active) {
    const where = isSuper ? ` · ${c.empresa}` : "";
    const href = `/admin/actividades/${c.mission_id}`;
    const pendientes = c.participantes - c.completaron;
    const closesIn = c.expires_at ? expiryInstant(c.expires_at) - now : null;
    if (c.participantes === 0 && now - sqlTime(c.created_at) > EMPTY_DAYS * DAY_MS) {
      const days = Math.floor((now - sqlTime(c.created_at)) / DAY_MS);
      alerts.push({ kind: "empty", weight: 2, title: `Nadie ha entrado al grupo ${c.group}`, detail: `${c.title}${where} · creado hace ${days} días`, cta: "Compartir", href });
    } else if (closesIn !== null && closesIn >= 0 && closesIn <= CLOSING_DAYS * DAY_MS && pendientes > 0) {
      alerts.push({
        kind: "closing",
        weight: 3,
        title: `${plural(pendientes, "persona", "personas")} sin terminar`,
        detail: `${c.title}${where} · ${closingLabel(c.expires_at, now)!.toLowerCase()}`,
        cta: "Ver grupo",
        href,
      });
    } else if (c.participantes > 0 && pendientes > 0 && c.last_move && now - sqlTime(c.last_move) > STALE_DAYS * DAY_MS) {
      const days = Math.floor((now - sqlTime(c.last_move)) / DAY_MS);
      alerts.push({ kind: "stale", weight: 1, title: `Grupo ${c.group} sin avance`, detail: `${c.title}${where} · nadie avanza hace ${days} días`, cta: "Ver grupo", href });
    }
  }
  alerts.sort((a, b) => b.weight - a.weight);

  // Lo que viene: los cierres de los grupos abiertos, del más cercano al más lejano.
  const upcoming: HomeUpcoming[] = active
    .filter((c) => c.expires_at && expiryInstant(c.expires_at) >= now)
    .sort((a, b) => expiryInstant(a.expires_at!) - expiryInstant(b.expires_at!))
    .slice(0, 4)
    .map((c) => ({
      ...dayMonth(c.expires_at!),
      title: `Cierre · ${c.title}`,
      detail: isSuper ? `${c.empresa} · grupo ${c.group}` : `Grupo ${c.group}`,
      pendientes: c.participantes - c.completaron,
      href: `/admin/actividades/${c.mission_id}`,
    }));

  const news: HomeNews[] = newsRows.map((m) => {
    const kind = Number(m.is_build) === 1 ? ("construccion" as const) : ("escenas" as const);
    return {
      id: m.id,
      title: m.title,
      kind,
      isNew: now - sqlTime(m.created_at) <= NEW_DAYS * DAY_MS,
      href: `/admin/biblioteca/${kind}`,
    };
  });

  // Cifras de lo que está abierto, con una línea que dice cómo va la semana.
  const people = active.reduce((n, c) => n + c.participantes, 0);
  const avance = people ? Math.round(active.reduce((n, c) => n + c.avance * c.participantes, 0) / people) : 0;
  const newWeek = active.reduce((n, c) => n + c.newWeek, 0);
  const doneWeek = active.reduce((n, c) => n + c.doneWeek, 0);
  const companies = new Set(active.map((c) => c.company_id)).size;
  const closingWeek = active.filter((c) => c.expires_at && expiryInstant(c.expires_at) - now <= CLOSING_DAYS * DAY_MS && expiryInstant(c.expires_at) >= now).length;
  const stats: HomeStat[] = [
    {
      label: "Actividades en curso",
      value: String(missions.length),
      context: isSuper ? (companies === 0 ? "Ninguna empresa jugando" : `En ${plural(companies, "empresa", "empresas")}`) : missions[0]?.closing ?? "Sin fecha de cierre",
      up: false,
    },
    {
      label: "Grupos abiertos",
      value: String(active.length),
      context: closingWeek > 0 ? `${plural(closingWeek, "cierra", "cierran")} esta semana` : "Ninguno cierra esta semana",
      up: false,
    },
    { label: "Participantes", value: String(people), context: newWeek > 0 ? `+${newWeek} en los últimos 7 días` : "Nadie nuevo esta semana", up: newWeek > 0 },
    { label: "Avance promedio", value: `${avance}%`, context: doneWeek > 0 ? `${plural(doneWeek, "terminó", "terminaron")} esta semana` : "Nadie terminó esta semana", up: doneWeek > 0 },
  ];

  return {
    live,
    stats,
    missions,
    alerts: alerts.slice(0, 4).map((a) => ({ kind: a.kind, title: a.title, detail: a.detail, cta: a.cta, href: a.href })),
    upcoming,
    news,
  };
}
