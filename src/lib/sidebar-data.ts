import "server-only";
import { all, one } from "./db";
import type { AdminUser } from "./auth";
import { companyFilter } from "./scope";
import { listCompanies, listCompanyAssignments, listRunningAssignments, type Assignment } from "./queries";
import { getCompanyBrand } from "./company-brand";
import { logoUrl } from "./logo-file";
import { expiryInstant } from "./expiry";
import { readableText } from "./brand-palette";
import { publicOrigin } from "./public-origin";
import type { CompanySidebar, LiveSummary, SidebarCompany, SidebarData, SuperSidebar } from "./sidebar-types";

// Datos del menú lateral del portal. Se leen en el layout en cada navegación; la sala en vivo
// además se refresca sola desde el navegador (sidebar-actions.ts > refreshLive).

const DAY_MS = 86_400_000;
/** Una sala que nadie cerró deja de mostrarse pasado este tiempo. */
const LIVE_WINDOW = "-12 hours";
/** Colores para las empresas que no han configurado su marca: tonos de Antídoto y vecinos. */
const FALLBACK_COLORS = ["#0C5C7D", "#1C99CA", "#3B4A8C", "#2E7D5B", "#A3324A", "#6B3E26"];
const SMALL_WORDS = new Set(["de", "del", "la", "las", "el", "los", "y", "e", "sas", "s.a.s", "s.a.s.", "sa", "s.a.", "ltda", "ltda."]);

/** "Café Altamira" → "CA"; "Bavaria" → "BA". */
export function companyInitials(name: string): string {
  const words = name
    .split(/\s+/)
    .map((w) => w.replace(/[^\p{L}\p{N}]/gu, ""))
    .filter((w, i, list) => w && (!SMALL_WORDS.has(w.toLowerCase()) || list.length === 1));
  if (words.length === 0) return "?";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

function companyColor(id: number, primary: string | null): { color: string; ink: string } {
  const color = primary ?? FALLBACK_COLORS[id % FALLBACK_COLORS.length];
  return { color, ink: readableText(color) };
}

/** La sala abierta más reciente que el admin puede ver; primero las que lanzó él. */
export async function getLiveSummary(user: AdminUser): Promise<LiveSummary | null> {
  const { clause, args } = companyFilter(user.role, user.company_id, "m.company_id", { includeSandbox: true });
  const row = await one<{
    id: number;
    title: string;
    company: string | null;
    pin: string;
    current_position: number | null;
    players: number;
    total: number;
  }>(
    `SELECT m.id, g.title, c.name AS company, m.pin, m.current_position,
            (SELECT COUNT(*) FROM live_players p WHERE p.match_id = m.id AND p.kicked_at IS NULL) AS players,
            (SELECT COUNT(*) FROM live_questions q WHERE q.game_id = m.game_id) AS total
     FROM live_matches m
     JOIN live_games g ON g.id = m.game_id
     LEFT JOIN companies c ON c.id = m.company_id
     WHERE m.status <> 'finished'
       AND NOT EXISTS (SELECT 1 FROM live_challenges lc WHERE lc.match_id = m.id)
       AND m.created_at >= datetime('now', '${LIVE_WINDOW}')
       ${clause}
     ORDER BY (m.host_user_id = ?) DESC, m.created_at DESC
     LIMIT 1`,
    [...args, user.id]
  );
  if (!row) return null;
  return {
    matchId: Number(row.id),
    title: row.title,
    company: row.company,
    pin: row.pin,
    players: Number(row.players),
    position: row.current_position === null ? null : Number(row.current_position),
    total: Number(row.total),
  };
}

/** Avance promedio de cada empresa en lo que tiene en curso, pesado por participantes. */
function progressByCompany(rows: Assignment[]) {
  const acc = new Map<number, { name: string; sum: number; people: number }>();
  for (const r of rows) {
    if (r.archivado) continue;
    const cur = acc.get(r.company_id) ?? { name: r.empresa, sum: 0, people: 0 };
    cur.sum += r.avance * r.participantes;
    cur.people += r.participantes;
    acc.set(r.company_id, cur);
  }
  return acc;
}

async function superSidebar(user: AdminUser): Promise<SuperSidebar> {
  const [companies, running, pinnedRows, brandRows, fresh] = await Promise.all([
    listCompanies(),
    listRunningAssignments(),
    all<{ id: number; name: string }>(
      `SELECT c.id, c.name
       FROM admin_pinned_companies pc
       JOIN companies c ON c.id = pc.company_id
       WHERE pc.admin_user_id = ?
         AND NOT EXISTS (SELECT 1 FROM company_archive ca WHERE ca.company_id = c.id)
       ORDER BY pc.created_at
       LIMIT 6`,
      [user.id]
    ),
    all<{ company_id: number; primary_color: string; logo_version: string | null; logo_surface: "claro" | "oscuro" | null }>(
      "SELECT company_id, primary_color, logo_version, logo_surface FROM company_branding"
    ),
    one<{ n: number }>(
      `SELECT COUNT(*) AS n FROM missions m
       JOIN mission_experiences e ON e.mission_id = m.id
       WHERE m.archived_at IS NULL AND m.created_at >= datetime('now', '-14 days')`
    ),
  ]);

  const brands = new Map(brandRows.map((b) => [Number(b.company_id), b]));
  const progress = progressByCompany(running);
  const toItem = (id: number, name: string): SidebarCompany => {
    const p = progress.get(id);
    const b = brands.get(id);
    return {
      id,
      name,
      initials: companyInitials(name),
      ...companyColor(id, b?.primary_color ?? null),
      logoUrl: b?.logo_version ? logoUrl(id, b.logo_version) : null,
      logoSurface: b?.logo_surface ?? "claro",
      avance: p && p.people > 0 ? Math.round(p.sum / p.people) : 0,
    };
  };

  let pinned = pinnedRows.map((r) => toItem(Number(r.id), r.name));
  const pinnedIsAuto = pinned.length === 0;
  if (pinnedIsAuto) {
    pinned = [...progress.entries()]
      .sort((a, b) => b[1].people - a[1].people)
      .slice(0, 3)
      .map(([id, p]) => toItem(id, p.name));
  }

  // Códigos que siguen activos y se cierran en los próximos 7 días.
  const now = Date.now();
  const soon = running.filter((r) => {
    if (r.archivado || r.estado !== "activo" || !r.expira) return false;
    const at = expiryInstant(r.expira);
    return at >= now && at - now <= 7 * DAY_MS;
  });
  const soonCompanies = [...new Map(soon.map((r) => [r.company_id, r.empresa])).entries()];

  return {
    role: "super",
    companiesCount: companies.length,
    newInLibrary: Number(fresh?.n ?? 0),
    pinned,
    pinnedIsAuto,
    expiring:
      soon.length === 0
        ? null
        : {
            count: soon.length,
            companies: soonCompanies.map(([, name]) => name),
            href: soonCompanies.length === 1 ? `/admin/empresas/${soonCompanies[0][0]}` : "/admin/empresas",
          },
  };
}

async function companySidebar(user: AdminUser): Promise<CompanySidebar> {
  const companyId = user.company_id!;
  const [brand, assignments, { host, origin }] = await Promise.all([
    getCompanyBrand(companyId),
    listCompanyAssignments(companyId),
    publicOrigin(),
  ]);
  const name = brand?.name ?? user.company_name ?? "Mi empresa";
  const open = assignments.filter((a) => !a.archivado && a.estado === "activo");
  // La que se reparte: la que cierra primero; si ninguna vence, la más nueva (vienen así).
  const featured =
    [...open].filter((a) => a.expira).sort((a, b) => expiryInstant(a.expira!) - expiryInstant(b.expira!))[0] ?? open[0] ?? null;
  const now = Date.now();

  return {
    role: "empresa",
    companyId,
    companyName: name,
    ...companyColor(companyId, brand?.primary ?? null),
    logoUrl: brand?.logoUrl ?? null,
    initials: companyInitials(name),
    activeActivities: new Set(open.map((a) => a.mission_id)).size,
    featured: featured && {
      missionId: featured.mission_id,
      title: featured.title,
      code: featured.codigo,
      joinUrl: `${origin}/?codigo=${encodeURIComponent(featured.codigo)}`,
      host,
      participantes: featured.participantes,
      completaron: featured.completaron,
      daysLeft: featured.expira ? Math.max(0, Math.floor((expiryInstant(featured.expira) - now) / DAY_MS)) : null,
    },
  };
}

export function getSidebarData(user: AdminUser): Promise<SidebarData> {
  return user.role === "empresa" ? companySidebar(user) : superSidebar(user);
}

/** Si el superadmin ya fijó esta empresa en su menú (botón de la página de la empresa). */
export async function isCompanyPinned(user: AdminUser, companyId: number): Promise<boolean> {
  if (user.role !== "super") return false;
  const row = await one<{ n: number }>(
    "SELECT 1 AS n FROM admin_pinned_companies WHERE admin_user_id = ? AND company_id = ?",
    [user.id, companyId]
  );
  return row !== null;
}
