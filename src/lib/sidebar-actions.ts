"use server";

import { revalidatePath } from "next/cache";
import { all, one, run } from "./db";
import { requireSuper, requireUser } from "./admin-guard";
import { cleanCode, shortCode } from "./codes";
import { formatExpiryDate } from "./expiry";
import { LIVE_CODE, notSandbox, visibleGamesFilter } from "./scope";
import { resolveEstado } from "./queries";
import { getLiveSummary } from "./sidebar-data";
import type { LiveSummary, SearchResults } from "./sidebar-types";

// Acciones del menú lateral del portal. Todo lo que se exporta aquí se puede llamar desde el
// navegador: cada una revisa la sesión y el alcance de la empresa por su cuenta.

/** Fija o suelta una empresa en el menú del superadmin. Devuelve si quedó fijada. */
export async function togglePinnedCompany(companyId: number): Promise<boolean> {
  const user = await requireSuper();
  if (!Number.isInteger(companyId) || companyId <= 0) return false;
  const existing = await one<{ n: number }>(
    "SELECT 1 AS n FROM admin_pinned_companies WHERE admin_user_id = ? AND company_id = ?",
    [user.id, companyId]
  );
  if (existing) {
    await run("DELETE FROM admin_pinned_companies WHERE admin_user_id = ? AND company_id = ?", [user.id, companyId]);
  } else {
    const company = await one<{ id: number }>("SELECT id FROM companies WHERE id = ?", [companyId]);
    if (!company) return false;
    await run("INSERT OR IGNORE INTO admin_pinned_companies (admin_user_id, company_id) VALUES (?, ?)", [user.id, companyId]);
  }
  revalidatePath("/admin", "layout");
  return !existing;
}

/** La sala en vivo del tiquete del menú, para refrescar jugadores y pregunta sin recargar. */
export async function refreshLive(): Promise<LiveSummary | null> {
  const user = await requireUser();
  return getLiveSummary(user);
}

const EMPTY: SearchResults = { code: null, companies: [], activities: [], games: [] };

/** El buscador del menú (Ctrl K): empresas, actividades, juegos y códigos de actividad. */
export async function portalSearch(query: string): Promise<SearchResults> {
  const user = await requireUser();
  const term = String(query ?? "").trim().slice(0, 60);
  if (term.length < 2) return EMPTY;
  const like = `%${term.replace(/[%_\\]/g, "")}%`;
  const isEmpresa = user.role === "empresa";
  const companyId = user.company_id;

  const games = visibleGamesFilter(user.role, companyId);
  const looksLikeCode = /^[A-Za-z0-9-]{4,}$/.test(term);

  const [companies, activities, gameRows, codeRow] = await Promise.all([
    isEmpresa
      ? Promise.resolve([] as { id: number; name: string }[])
      : all<{ id: number; name: string }>(
          `SELECT c.id, c.name FROM companies c
           WHERE c.name LIKE ?
             AND NOT EXISTS (SELECT 1 FROM company_archive ca WHERE ca.company_id = c.id)
             AND ${notSandbox("c.id")}
           ORDER BY c.name COLLATE NOCASE LIMIT 5`,
          [like]
        ),
    all<{ id: string; title: string }>(
      `SELECT m.id, m.title FROM missions m
       JOIN mission_experiences e ON e.mission_id = m.id
       WHERE m.archived_at IS NULL AND (m.title LIKE ? OR m.tag LIKE ?)
       ${isEmpresa ? "AND EXISTS (SELECT 1 FROM activity_codes ac WHERE ac.mission_id = m.id AND ac.company_id = ? AND " + LIVE_CODE + ")" : ""}
       ORDER BY m.title COLLATE NOCASE LIMIT 5`,
      isEmpresa ? [like, like, companyId!] : [like, like]
    ),
    all<{ id: number; title: string }>(
      `SELECT g.id, g.title FROM live_games g
       WHERE g.archived_at IS NULL AND g.title LIKE ? ${games.clause}
       ORDER BY g.updated_at DESC LIMIT 5`,
      [like, ...games.args]
    ),
    looksLikeCode
      ? one<{
          codigo: string;
          estado: string;
          expira: string | null;
          company_id: number;
          empresa: string;
          mission_id: string;
          title: string;
          participantes: number;
          completaron: number;
        }>(
          `SELECT ac.code AS codigo, ac.estado, ac.expires_at AS expira, ac.company_id, c.name AS empresa,
                  m.id AS mission_id, m.title,
                  COUNT(p.id) AS participantes, COUNT(p.completed_at) AS completaron
           FROM activity_codes ac
           JOIN companies c ON c.id = ac.company_id
           JOIN missions m ON m.id = ac.mission_id
           LEFT JOIN participations p ON p.activity_code_id = ac.id
           WHERE (UPPER(ac.code) IN (?, ?) OR (SUBSTR(ac.code, -7, 1) = '-' AND UPPER(SUBSTR(ac.code, -6)) = ?))
             AND ${LIVE_CODE}
             ${isEmpresa ? "AND ac.company_id = ?" : ""}
           GROUP BY ac.id
           LIMIT 1`,
          [cleanCode(term), shortCode(term), shortCode(term), ...(isEmpresa ? [companyId!] : [])]
        )
      : Promise.resolve(null),
  ]);

  return {
    code: codeRow && {
      codigo: codeRow.codigo,
      title: codeRow.title,
      empresa: codeRow.empresa,
      companyId: Number(codeRow.company_id),
      missionId: codeRow.mission_id,
      estado: resolveEstado(codeRow.estado, codeRow.expira),
      expira: codeRow.expira ? formatExpiryDate(codeRow.expira) : null,
      participantes: Number(codeRow.participantes),
      completaron: Number(codeRow.completaron),
      resultsHref: `/admin/empresas/${codeRow.company_id}/actividades/${codeRow.mission_id}`,
    },
    companies: companies.map((c) => ({ id: Number(c.id), name: c.name })),
    activities: activities.map((a) => ({
      id: a.id,
      title: a.title,
      href: isEmpresa ? `/admin/empresas/${companyId}/actividades/${a.id}` : `/admin/actividades/${a.id}`,
    })),
    games: gameRows.map((g) => ({ id: Number(g.id), title: g.title })),
  };
}
