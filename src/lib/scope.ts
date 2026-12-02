export interface CompanyScope {
  clause: string;
  args: number[];
}

type Role = "super" | "empresa";

/**
 * Lo que no es de la empresa del modo demo (columna con el id de la empresa). Una columna
 * nula (partida de un superadmin con un juego global) cuenta como real.
 */
export const notSandbox = (column: string) =>
  `NOT EXISTS (SELECT 1 FROM sandbox_company xs WHERE xs.company_id = ${column})`;

/**
 * Filtro SQL que limita una consulta a la empresa del admin. Por defecto apunta a
 * activity_codes (alias `ac`); `column` permite usarlo sobre otras tablas, por
 * ejemplo `m.company_id` en live_matches. Un superadmin ve todas las empresas menos la
 * del modo demo, salvo con `includeSandbox` (abrir una partida o un reporte puntual).
 */
export function companyFilter(
  role: Role,
  companyId: number | null,
  column = "ac.company_id",
  opts: { includeSandbox?: boolean } = {}
): CompanyScope {
  if (role === "empresa") return { clause: `AND ${column} = ?`, args: [companyId!] };
  return opts.includeSandbox ? { clause: "", args: [] } : { clause: `AND ${notSandbox(column)}`, args: [] };
}

/**
 * Juegos en vivo que el admin puede ver y lanzar (alias `g`): los de su empresa
 * más los globales (company_id nulo).
 */
export function visibleGamesFilter(role: Role, companyId: number | null): CompanyScope {
  return role === "empresa"
    ? { clause: "AND (g.company_id = ? OR g.company_id IS NULL)", args: [companyId!] }
    : { clause: "", args: [] };
}

/** Editar o archivar un juego: los globales son solo del superadmin. */
export function canEditGame(role: Role, companyId: number | null, gameCompanyId: number | null): boolean {
  return role === "super" || (gameCompanyId !== null && gameCompanyId === companyId);
}

/**
 * Códigos que siguen en uso (alias `ac`): ni el código ni su empresa están archivados.
 * Lo archivado no se borra, solo deja de contar en listas, reportes y en el ingreso.
 */
export const LIVE_CODE = `NOT EXISTS (SELECT 1 FROM activity_code_archive xa WHERE xa.activity_code_id = ac.id)
  AND NOT EXISTS (SELECT 1 FROM company_archive xc WHERE xc.company_id = ac.company_id)`;

/** LIVE_CODE sin el modo demo: para los totales y listas de todas las empresas. */
export const REAL_CODE = `${LIVE_CODE} AND ${notSandbox("ac.company_id")}`;
