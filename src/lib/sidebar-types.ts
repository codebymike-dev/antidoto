// Lo que el menú lateral del portal necesita saber (rediseño del 2026-12-02): tipos y la cookie,
// sin nada de servidor, porque los importan tanto sidebar-data.ts como los componentes del menú.

/** Cookie con el menú contraído ("rail"): la lee el layout para pintarlo bien desde el servidor. */
export const NAV_COOKIE = "antidoto_nav";

/** La sala en vivo abierta que se muestra como tiquete en el menú. */
export interface LiveSummary {
  matchId: number;
  title: string;
  /** Empresa de la partida; nula si la lanzó un superadmin con un juego global. */
  company: string | null;
  pin: string;
  players: number;
  /** Pregunta en curso (1..total); nula en el lobby. */
  position: number | null;
  total: number;
}

/** Empresa en la lista de fijadas, con su color de marca y su avance. */
export interface SidebarCompany {
  id: number;
  name: string;
  initials: string;
  /** Fondo del cuadrito con las iniciales y el color de su texto. */
  color: string;
  ink: string;
  /** Logo de la empresa (null = se muestran las iniciales) y el fondo para el que está pensado. */
  logoUrl: string | null;
  logoSurface: "claro" | "oscuro";
  /** Avance promedio de su gente en lo que tiene en curso, 0 a 100. */
  avance: number;
}

export interface SuperSidebar {
  role: "super";
  companiesCount: number;
  /** Actividades del catálogo agregadas en las últimas dos semanas. */
  newInLibrary: number;
  pinned: SidebarCompany[];
  /** true = no ha fijado ninguna: se muestran las de más movimiento. */
  pinnedIsAuto: boolean;
  expiring: { count: number; companies: string[]; href: string } | null;
}

/** El código de actividad que el admin de empresa reparte a su gente. */
export interface FeaturedActivity {
  missionId: string;
  title: string;
  code: string;
  joinUrl: string;
  host: string;
  participantes: number;
  completaron: number;
  /** Días que faltan para el cierre (0 = cierra hoy); nulo si no vence. */
  daysLeft: number | null;
}

export interface CompanySidebar {
  role: "empresa";
  companyId: number;
  companyName: string;
  color: string;
  ink: string;
  logoUrl: string | null;
  initials: string;
  activeActivities: number;
  featured: FeaturedActivity | null;
}

export type SidebarData = SuperSidebar | CompanySidebar;

export interface SearchResults {
  code: {
    codigo: string;
    title: string;
    empresa: string;
    companyId: number;
    missionId: string;
    estado: "activo" | "pausado" | "vencido";
    /** "22 sep 2026", o nulo si no vence. */
    expira: string | null;
    participantes: number;
    completaron: number;
    resultsHref: string;
  } | null;
  companies: { id: number; name: string }[];
  activities: { id: string; title: string; href: string }[];
  games: { id: number; title: string }[];
}
