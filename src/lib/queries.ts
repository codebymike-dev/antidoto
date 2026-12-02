import "server-only";
import { all, one } from "./db";
import type { AdminUser } from "./auth";
import type { Estado } from "./types";
import { companyFilter, LIVE_CODE, notSandbox, REAL_CODE } from "./scope";
import { isExpired } from "./expiry";
import { cleanCode, shortCode } from "./codes";
import { BRICKS_VISIBLE } from "./bricks/visible";

export interface GroupRow {
  id: number;
  codigo: string;
  empresa: string;
  company_id: number;
  participantes: number;
  avance: number;
  /** Puntaje promedio; null si nadie tiene puntaje (los retos de construcción no puntúan). */
  promedio: number | null;
  estado: Estado;
  fecha: string;
  expira: string | null;
}

export interface MissionOverview {
  id: string;
  tag: string;
  title: string;
  description: string;
  groupsCount: number;
  totalParticipantes: number;
  avgAvance: number;
}

const GROUP_METRICS = `
  COUNT(p.id) AS participantes,
  CAST(COALESCE(AVG(p.avance), 0) AS INTEGER) AS avance,
  ROUND(AVG(p.puntaje), 1) AS promedio
`;

/** El estado 'vencido' se deriva de la fecha, nunca se guarda. */
export function resolveEstado(estado: string, expiresAt: string | null): Estado {
  if (isExpired(expiresAt)) return "vencido";
  return estado === "pausado" ? "pausado" : "activo";
}

function scopeArgs(user: AdminUser): { clause: string; args: number[] } {
  return companyFilter(user.role, user.company_id);
}

/**
 * Actividades jugables (las de la biblioteca: escenas y retos de construcción) con su uso.
 * Las del prototipo no aparecen; tampoco cuentan los códigos ni las empresas archivadas.
 */
export async function listMissions(user: AdminUser, search = ""): Promise<MissionOverview[]> {
  const { clause, args } = scopeArgs(user);
  const rows = await all<{
    id: string;
    tag: string;
    title: string;
    description: string;
    groups_count: number;
    total_participantes: number;
    avg_avance: number;
  }>(
    `SELECT m.id, m.tag, m.title, m.description,
            COUNT(DISTINCT ac.id) AS groups_count,
            COUNT(p.id) AS total_participantes,
            CAST(COALESCE(AVG(p.avance), 0) AS INTEGER) AS avg_avance
     FROM missions m
     LEFT JOIN activity_codes ac ON ac.mission_id = m.id AND ${LIVE_CODE} ${clause}
     LEFT JOIN participations p ON p.activity_code_id = ac.id
     WHERE m.archived_at IS NULL
       AND (EXISTS (SELECT 1 FROM mission_experiences me WHERE me.mission_id = m.id)
         OR (${BRICKS_VISIBLE ? 1 : 0} = 1 AND EXISTS (SELECT 1 FROM mission_builds mb WHERE mb.mission_id = m.id)))
       AND (? = '' OR LOWER(m.title) LIKE '%' || LOWER(?) || '%')
     GROUP BY m.id
     ORDER BY m.created_at`,
    [...args, search.trim(), search.trim()]
  );

  return rows
    .map((r) => ({
      id: r.id,
      tag: r.tag,
      title: r.title,
      description: r.description,
      groupsCount: Number(r.groups_count),
      totalParticipantes: Number(r.total_participantes),
      avgAvance: Number(r.avg_avance),
    }))
    .filter((m) => user.role !== "empresa" || m.groupsCount > 0);
}

export async function getMission(missionId: string) {
  return one<{ id: string; tag: string; title: string; description: string }>(
    "SELECT id, tag, title, description FROM missions WHERE id = ? AND archived_at IS NULL",
    [missionId]
  );
}

export async function listGroups(missionId: string, user: AdminUser): Promise<GroupRow[]> {
  const { clause, args } = scopeArgs(user);
  const rows = await all<{
    id: number;
    codigo: string;
    empresa: string;
    company_id: number;
    participantes: number;
    avance: number;
    promedio: number | null;
    estado: string;
    fecha: string;
    expira: string | null;
  }>(
    `SELECT ac.id, ac.code AS codigo, c.name AS empresa, ac.company_id,
            ac.estado, ac.created_at AS fecha, ac.expires_at AS expira, ${GROUP_METRICS}
     FROM activity_codes ac
     JOIN companies c ON c.id = ac.company_id
     LEFT JOIN participations p ON p.activity_code_id = ac.id
     WHERE ac.mission_id = ? AND ${LIVE_CODE} ${clause}
     GROUP BY ac.id
     ORDER BY avance DESC`,
    [missionId, ...args]
  );

  return rows.map((r) => ({
    ...r,
    participantes: Number(r.participantes),
    avance: Number(r.avance),
    promedio: r.promedio === null ? null : Number(r.promedio),
    estado: resolveEstado(r.estado, r.expira),
  }));
}

/** Avance promedio por semana durante las últimas 6, para la línea de tendencia. */
export async function getTrend(missionId: string, user: AdminUser): Promise<number[]> {
  const { clause, args } = scopeArgs(user);
  const rows = await all<{ weeks_ago: number; avance: number }>(
    `SELECT CAST((julianday('now') - julianday(p.started_at)) / 7 AS INTEGER) AS weeks_ago,
            CAST(COALESCE(AVG(p.avance), 0) AS INTEGER) AS avance
     FROM participations p
     JOIN activity_codes ac ON ac.id = p.activity_code_id
     WHERE ac.mission_id = ? AND ${LIVE_CODE} ${clause}
       AND p.started_at >= datetime('now', '-42 days')
     GROUP BY weeks_ago`,
    [missionId, ...args]
  );

  const byWeek = new Map(rows.map((r) => [Number(r.weeks_ago), Number(r.avance)]));
  // weeks_ago 5 es la más antigua: se invierte para que la línea avance hacia la derecha.
  return [5, 4, 3, 2, 1, 0].map((w) => byWeek.get(w) ?? 0);
}

export async function listParticipants(activityCodeId: number, limit = 3) {
  const rows = await all<{ nombre: string; avance: number; puntaje: number | null }>(
    `SELECT participant_name AS nombre, avance, puntaje
     FROM participations
     WHERE activity_code_id = ?
     ORDER BY avance DESC
     LIMIT ?`,
    [activityCodeId, limit]
  );
  return rows.map((r) => ({
    nombre: r.nombre,
    avance: Number(r.avance),
    puntaje: r.puntaje === null ? "–" : Number(r.puntaje).toFixed(1),
  }));
}

export interface CodeMatch {
  activity_code_id: number;
  /** El código o su empresa están archivados: ya no acepta participantes. */
  archivado: boolean;
  codigo: string;
  estado: Estado;
  expira: string | null;
  empresa: string;
  participantes: number;
  avance: number;
  mission_id: string;
  tag: string;
  title: string;
  description: string;
}

/**
 * Usado por la landing: valida el código que teclea el participante. Acepta la forma corta
 * (SJAN3E) y la larga de los códigos de antes (MI-JUAN-SJAN3E), con o sin guiones.
 */
export async function findByCode(code: string): Promise<CodeMatch | null> {
  const full = cleanCode(code);
  const short = shortCode(code);
  const row = await one<Omit<CodeMatch, "estado" | "archivado"> & { estado: string; vigente: number }>(
    `SELECT ac.id AS activity_code_id, ac.code AS codigo, ac.estado, ac.expires_at AS expira,
            (${LIVE_CODE}) AS vigente,
            c.name AS empresa, m.id AS mission_id, m.tag, m.title, m.description,
            COUNT(p.id) AS participantes,
            CAST(COALESCE(AVG(p.avance), 0) AS INTEGER) AS avance
     FROM activity_codes ac
     JOIN companies c ON c.id = ac.company_id
     JOIN missions m ON m.id = ac.mission_id
     LEFT JOIN participations p ON p.activity_code_id = ac.id
     WHERE UPPER(ac.code) IN (?, ?) OR (SUBSTR(ac.code, -7, 1) = '-' AND UPPER(SUBSTR(ac.code, -6)) = ?)
     GROUP BY ac.id
     ORDER BY UPPER(ac.code) IN (?, ?) DESC
     LIMIT 1`,
    [full, short, short, full, short]
  );
  if (!row) return null;

  const { vigente, ...rest } = row;
  return {
    ...rest,
    archivado: Number(vigente) !== 1,
    participantes: Number(row.participantes),
    avance: Number(row.avance),
    estado: resolveEstado(row.estado, row.expira),
  };
}

export async function listCompanies() {
  return all<{ id: number; name: string; count: number }>(
    `SELECT c.id, c.name, COUNT(ac.id) AS count
     FROM companies c
     LEFT JOIN activity_codes ac ON ac.company_id = c.id AND ${LIVE_CODE}
     WHERE NOT EXISTS (SELECT 1 FROM company_archive ca WHERE ca.company_id = c.id)
       AND ${notSandbox("c.id")}
     GROUP BY c.id
     ORDER BY c.name`
  );
}

export async function getLegalTexts() {
  const rows = await all<{ key: string; body: string }>("SELECT key, body FROM legal_texts");
  const byKey = new Map(rows.map((r) => [r.key, r.body]));
  return {
    privacidad: byKey.get("privacidad") ?? "",
    terminos: byKey.get("terminos") ?? "",
  };
}

export async function listAuditLog(user: AdminUser, limit = 50) {
  // El superadmin no ve en su historial ni en la campana lo que pasa en el modo demo.
  const clause = user.role === "empresa" ? "WHERE company_id = ?" : `WHERE ${notSandbox("audit_log.company_id")}`;
  const args = user.role === "empresa" ? [user.company_id!] : [];
  return all<{ id: number; text: string; created_at: string }>(
    `SELECT id, text, created_at FROM audit_log ${clause} ORDER BY created_at DESC LIMIT ?`,
    [...args, limit]
  );
}

/** Las notificaciones son las entradas de auditoría posteriores a la última lectura. */
export async function listNotifications(user: AdminUser) {
  const entries = await listAuditLog(user, 8);
  const readAt = user.notifications_read_at ? new Date(user.notifications_read_at) : null;
  return entries.map((e) => ({
    id: e.id,
    text: e.text,
    time: e.created_at,
    read: readAt ? new Date(e.created_at) <= readAt : false,
  }));
}

/** Participantes de una empresa en una misión, para su reporte PDF. */
export async function listCompanyParticipants(missionId: string, companyId: number) {
  const rows = await all<{
    nombre: string;
    codigo: string;
    avance: number;
    puntaje: number | null;
    completed_at: string | null;
    cargo: string | null;
    municipio: string | null;
  }>(
    `SELECT p.participant_name AS nombre, ac.code AS codigo, p.avance, p.puntaje, p.completed_at, pp.cargo, pp.municipio
     FROM participations p
     JOIN activity_codes ac ON ac.id = p.activity_code_id
     LEFT JOIN participant_profiles pp ON pp.participation_id = p.id
     WHERE ac.mission_id = ? AND ac.company_id = ? AND ${LIVE_CODE}
     ORDER BY p.avance DESC, p.puntaje DESC, p.participant_name COLLATE NOCASE`,
    [missionId, companyId]
  );
  return rows.map((r) => ({
    ...r,
    avance: Number(r.avance),
    puntaje: r.puntaje === null ? null : Number(r.puntaje),
  }));
}

export interface CertificateRow {
  /** id de la participación: solo para derivar el número del certificado, nunca se muestra. */
  id: string;
  nombre: string;
  completed_at: string;
  cargo: string | null;
}

/** Quienes terminaron una actividad en una empresa: a cada uno le corresponde un certificado. */
export async function listCertificates(missionId: string, companyId: number): Promise<CertificateRow[]> {
  return all<CertificateRow>(
    `SELECT p.id, p.participant_name AS nombre, p.completed_at, pp.cargo
     FROM participations p
     JOIN activity_codes ac ON ac.id = p.activity_code_id
     LEFT JOIN participant_profiles pp ON pp.participation_id = p.id
     WHERE ac.mission_id = ? AND ac.company_id = ? AND p.completed_at IS NOT NULL AND ${LIVE_CODE}
     ORDER BY p.participant_name COLLATE NOCASE, p.completed_at`,
    [missionId, companyId]
  );
}

// --- Empresas y sus actividades ----------------------------------------------------

export interface Assignment {
  /** id del código de actividad. */
  id: number;
  codigo: string;
  mission_id: string;
  title: string;
  tag: string;
  company_id: number;
  empresa: string;
  estado: Estado;
  /** "YYYY-MM-DD" tal como se guardó, o null si no vence. */
  expira: string | null;
  fecha: string;
  archivado: boolean;
  participantes: number;
  completaron: number;
  avance: number;
  /**
   * Tiempos que el admin le puso al código (fase 9, solo retos de construcción). null = el código
   * no tiene tiempos propios y valen los del reto.
   */
  timing: { buildSeconds: number | null; expoSeconds: number } | null;
}

type AssignmentRow = Omit<Assignment, "estado" | "archivado" | "timing"> & {
  estado: string;
  archivado: number;
  has_timing: number;
  build_seconds: number | null;
  expo_seconds: number | null;
};

const ASSIGNMENT_SELECT = `
  SELECT ac.id, ac.code AS codigo, ac.mission_id, m.title, m.tag, ac.company_id, c.name AS empresa,
         ac.estado, ac.expires_at AS expira, ac.created_at AS fecha,
         EXISTS (SELECT 1 FROM activity_code_archive xa WHERE xa.activity_code_id = ac.id) AS archivado,
         COUNT(p.id) AS participantes,
         COUNT(p.completed_at) AS completaron,
         CAST(COALESCE(AVG(p.avance), 0) AS INTEGER) AS avance,
         (t.activity_code_id IS NOT NULL) AS has_timing, t.build_seconds, t.expo_seconds
  FROM activity_codes ac
  JOIN missions m ON m.id = ac.mission_id
  JOIN companies c ON c.id = ac.company_id
  LEFT JOIN activity_code_timing t ON t.activity_code_id = ac.id
  LEFT JOIN participations p ON p.activity_code_id = ac.id`;

function toAssignment({ has_timing, build_seconds, expo_seconds, ...r }: AssignmentRow): Assignment {
  return {
    ...r,
    timing: Number(has_timing) === 1 ? { buildSeconds: build_seconds === null ? null : Number(build_seconds), expoSeconds: Number(expo_seconds) } : null,
    archivado: Number(r.archivado) === 1,
    participantes: Number(r.participantes),
    completaron: Number(r.completaron),
    avance: Number(r.avance),
    estado: resolveEstado(r.estado, r.expira),
  };
}

/** Todas las actividades (códigos) de una empresa, archivadas incluidas, las más nuevas primero. */
export async function listCompanyAssignments(companyId: number): Promise<Assignment[]> {
  const rows = await all<AssignmentRow>(
    `${ASSIGNMENT_SELECT}
     WHERE ac.company_id = ?
     GROUP BY ac.id
     ORDER BY ac.created_at DESC, ac.id DESC`,
    [companyId]
  );
  return rows.map(toAssignment);
}

/** Lo que está en marcha en todas las empresas: para la portada del superadmin. */
export async function listRunningAssignments(): Promise<Assignment[]> {
  const rows = await all<AssignmentRow>(
    `${ASSIGNMENT_SELECT}
     WHERE ${REAL_CODE}
     GROUP BY ac.id
     ORDER BY c.name COLLATE NOCASE, ac.created_at DESC`
  );
  return rows.map(toAssignment);
}

export async function getCompany(companyId: number) {
  const row = await one<{ id: number; name: string; archived_at: string | null }>(
    `SELECT c.id, c.name, ca.archived_at
     FROM companies c LEFT JOIN company_archive ca ON ca.company_id = c.id
     WHERE c.id = ?`,
    [companyId]
  );
  return row ? { ...row, id: Number(row.id), archived: row.archived_at !== null } : null;
}

export interface PortalUser {
  id: number;
  username: string;
  created_at: string;
  disabled: boolean;
}

/** Quién entra al portal: los admins de una empresa, o los superadmins si companyId es null. */
export async function listPortalUsers(companyId: number | null): Promise<PortalUser[]> {
  const rows = await all<{ id: number; username: string; created_at: string; disabled_at: string | null }>(
    `SELECT u.id, u.username, u.created_at, d.disabled_at
     FROM admin_users u LEFT JOIN admin_user_disabled d ON d.admin_user_id = u.id
     WHERE ${companyId === null ? "u.role = 'super'" : "u.role = 'empresa' AND u.company_id = ?"}
     ORDER BY d.disabled_at IS NOT NULL, u.username`,
    companyId === null ? [] : [companyId]
  );
  return rows.map((r) => ({ id: Number(r.id), username: r.username, created_at: r.created_at, disabled: r.disabled_at !== null }));
}
