import "server-only";
import type { AdminUser } from "./auth";
import { listLibrary } from "./experience-data";
import { listBuildLibrary } from "./build-data";
import { experienceActivities, experienceMissionId } from "./experiences/catalog";
import type { ExperienceDef } from "./experiences/types";
import { KIND_LABEL } from "./bricks/challenges";
import { TEAM_MODES, TEAM_THUMB } from "./bricks/team";
import { BRICKS_VISIBLE } from "./bricks/visible";
import { listGames } from "./live-games";
import { listCompanyAssignments } from "./queries";
import { canEditGame } from "./scope";
import { ANTIDOTO_WHATSAPP } from "./contact";
import type { BuildKind } from "./bricks/challenges";

// La Biblioteca por categorías (rediseño aprobado el 2026-12-02): cada actividad se reduce a una
// tarjeta con el mismo orden de datos y una sola acción principal, según quién la mira.

export type CatalogKind = "escenas" | "juegos" | "construccion";

export type CatalogThumb =
  | { type: "scene"; scene: ExperienceDef["scene"] }
  | { type: "build"; kind: BuildKind }
  | { type: "game" };

export type CatalogAction =
  | { type: "link"; label: string; href: string; quiet?: boolean }
  | { type: "launch"; label: string; gameId: number }
  | { type: "external"; label: string; href: string; quiet?: boolean }
  | { type: "note"; label: string };

export interface CatalogItem {
  key: string;
  title: string;
  /** Tema en mayúsculas, como se guarda ("SEMANA DE LA SALUD"). */
  tag: string;
  description: string;
  href: string;
  thumb: CatalogThumb;
  /** Dato corto sobre la miniatura ("5 estaciones"). */
  note: string;
  facts: string[];
  usage: string;
  status: { label: string; tone: "ok" | "new" | "muted" } | null;
  action: CatalogAction;
  /** Juegos en vivo: global (del catálogo) o de una empresa. */
  origin?: "global" | "empresa";
}

function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

/** Abre WhatsApp con Antídoto y el pedido escrito; sin número configurado, solo se indica. */
export function requestAction(title: string | null, companyName: string | null): CatalogAction {
  if (!ANTIDOTO_WHATSAPP) return { type: "note", label: "Pídela a Antídoto" };
  const who = companyName ? ` para el equipo de ${companyName}` : " para mi equipo";
  const text = title ? `Hola, quiero la actividad «${title}»${who}.` : `Hola, busco una actividad${who}. Les cuento qué necesitamos:`;
  return { type: "external", label: "Solicitar", quiet: true, href: `https://wa.me/${ANTIDOTO_WHATSAPP}?text=${encodeURIComponent(text)}` };
}

/** Misiones que la empresa ya tiene asignadas (códigos sin archivar). */
async function assignedMissions(user: AdminUser): Promise<Set<string>> {
  if (user.role !== "empresa") return new Set();
  const rows = await listCompanyAssignments(user.company_id!);
  return new Set(rows.filter((r) => !r.archivado).map((r) => r.mission_id));
}

// Una empresa solo ve lo que tiene asignado: hay actividades hechas a la medida de otra
// empresa y no deben asomarse en su catálogo. Para pedir algo nuevo queda "¿Buscas otro tema?".

export async function listScenes(user: AdminUser): Promise<CatalogItem[]> {
  const isSuper = user.role === "super";
  const [items, assigned] = await Promise.all([listLibrary(user), assignedMissions(user)]);
  const visible = experienceActivities().filter((a) => {
    if (isSuper) return true;
    const missionId = items.find((i) => i.def.key === a.key)?.missionId ?? null;
    return assigned.has(experienceMissionId(a.key)) || (missionId !== null && assigned.has(missionId));
  });
  return visible.map((a) => {
    const usage = items.find((i) => i.def.key === a.key)!;
    const risks = a.stations.reduce((n, st) => n + st.risks.length, 0);
    const missionId = experienceMissionId(a.key);
    const mine = assigned.has(missionId) || (usage.missionId !== null && assigned.has(usage.missionId));
    const people = plural(usage.participantes, "participante", "participantes");
    return {
      key: a.key,
      title: a.name,
      tag: a.tag,
      description: a.description,
      href: `/admin/biblioteca/actividad/${a.key}`,
      thumb: { type: "scene", scene: a.stations[0].scene },
      note: a.stations.length === 1 ? "1 escena" : `${a.stations.length} estaciones`,
      facts: [plural(risks, "riesgo", "riesgos"), "A su ritmo", "Celular o PC"],
      usage: isSuper ? (usage.participantes ? people : "Sin jugar aún") : `${people} de tu equipo`,
      status: !isSuper && mine ? { label: "ASIGNADA", tone: "ok" } : null,
      action: isSuper
        ? { type: "link", label: "Asignar", href: `/admin/asignar?actividad=${a.key}` }
        : { type: "link", label: "Ver resultados", href: `/admin/actividades/${usage.missionId ?? missionId}` },
    };
  });
}

export async function listBuilds(user: AdminUser): Promise<CatalogItem[]> {
  if (!BRICKS_VISIBLE) return [];
  const isSuper = user.role === "super";
  const [builds, assigned] = await Promise.all([listBuildLibrary(user), assignedMissions(user)]);
  const visible = builds.filter((b) => isSuper || (b.missionId !== null && assigned.has(b.missionId)));
  const challenges: CatalogItem[] = visible.map(({ def, texts, missionId, participantes, obras }) => {
    const mine = missionId !== null && assigned.has(missionId);
    return {
      key: `reto-${def.key}`,
      title: texts.title,
      tag: def.tag,
      description: def.description,
      href: `/admin/biblioteca/construccion/${def.key}`,
      thumb: { type: "build", kind: def.kind },
      note: KIND_LABEL[def.kind],
      facts: [def.minutes, "Celular o PC", "Exposición"],
      usage: isSuper
        ? participantes
          ? `${plural(obras, "obra", "obras")} · ${plural(participantes, "participante", "participantes")}`
          : "Sin jugar aún"
        : plural(obras, "obra de tu equipo", "obras de tu equipo"),
      status: !isSuper && mine ? { label: "ASIGNADA", tone: "ok" } : null,
      action: isSuper
        ? { type: "link", label: "Asignar", href: `/admin/asignar?actividad=${def.key}` }
        : { type: "link", label: "Ver obras", href: `/admin/actividades/${missionId}` },
    };
  });
  const teams: CatalogItem[] = TEAM_MODES.map((mode) => ({
    key: `equipos-${mode.key}`,
    title: mode.title,
    tag: mode.tag,
    description: mode.description,
    href: `/admin/biblioteca/equipos/${mode.key}`,
    thumb: { type: "build", kind: TEAM_THUMB[mode.play] },
    note: "En equipo, en vivo",
    facts: [mode.sizes.length === 1 ? "En parejas" : `Equipos de ${Math.min(...mode.sizes)} a ${Math.max(...mode.sizes)}`, "Proyector y celulares"],
    usage: "Se juega en sala",
    status: null,
    action: { type: "link", label: "Jugar en vivo", href: `/admin/biblioteca/equipos/${mode.key}` },
  }));
  return [...challenges, ...teams];
}

export async function listLiveGames(user: AdminUser, search = ""): Promise<CatalogItem[]> {
  const games = await listGames(user, false, search);
  return games.map((g) => {
    const editable = canEditGame(user.role, user.company_id, g.company_id);
    const questions = plural(g.questions, "pregunta", "preguntas");
    const action: CatalogAction =
      g.questions > 0
        ? { type: "launch", label: "Lanzar", gameId: g.id }
        : editable
          ? { type: "link", label: "Agregar preguntas", href: `/admin/juegos/${g.id}`, quiet: true }
          : { type: "note", label: "Sin preguntas" };
    return {
      key: `juego-${g.id}`,
      title: g.title,
      tag: g.company_id === null ? "GLOBAL" : (g.company_name ?? "EMPRESA").toUpperCase(),
      description: g.description || "Sin descripción.",
      href: `/admin/juegos/${g.id}`,
      thumb: { type: "game" },
      note: questions,
      facts: [questions],
      usage: g.matches === 0 ? "Sin jugar aún" : `Jugado ${plural(g.matches, "vez", "veces")}`,
      status: g.questions === 0 ? { label: "BORRADOR", tone: "muted" } : null,
      action,
      origin: g.company_id === null ? "global" : "empresa",
    };
  });
}

/** ¿Puede abrir esta actividad de escenas? El superadmin todas; una empresa solo las suyas. */
export async function canOpenScene(user: AdminUser, activityKey: string): Promise<boolean> {
  if (user.role === "super") return true;
  return (await listScenes(user)).some((i) => i.key === activityKey);
}

/** ¿Puede abrir este reto de construcción? Igual que las escenas. */
export async function canOpenBuild(user: AdminUser, buildKey: string): Promise<boolean> {
  if (user.role === "super") return true;
  return (await listBuilds(user)).some((i) => i.key === `reto-${buildKey}`);
}

/** Cuántas actividades hay en cada categoría, para la portada. */
export async function catalogCounts(user: AdminUser) {
  const [scenes, builds, games] = await Promise.all([listScenes(user), listBuilds(user), listLiveGames(user)]);
  return { scenes, builds, games };
}

/** "SEMANA DE LA SALUD" → "Semana de la salud". */
export function topicLabel(tag: string): string {
  const lower = tag.toLocaleLowerCase("es-CO");
  return lower.charAt(0).toLocaleUpperCase("es-CO") + lower.slice(1);
}

/** Filtra por tema (?tema=) y por texto (?q=) y arma los botones de tema con sus enlaces. */
export function filterByTopic(items: CatalogItem[], base: string, tema: string, q: string) {
  const topics = [...new Set(items.map((i) => topicLabel(i.tag)))].sort((a, b) => a.localeCompare(b, "es"));
  const current = topics.includes(tema) ? tema : "";
  const needle = q.trim().toLocaleLowerCase("es-CO");
  const shown = items.filter(
    (i) =>
      (!current || topicLabel(i.tag) === current) &&
      (!needle || `${i.title} ${i.tag} ${i.description}`.toLocaleLowerCase("es-CO").includes(needle))
  );
  const link = (t: string) => {
    const params = new URLSearchParams();
    if (t) params.set("tema", t);
    if (q.trim()) params.set("q", q.trim());
    const qs = params.toString();
    return qs ? `${base}?${qs}` : base;
  };
  const filters = [{ label: "Todos", href: link(""), on: !current }, ...topics.map((t) => ({ label: t, href: link(t), on: t === current }))];
  return { shown, filters, current };
}
