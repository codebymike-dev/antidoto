// Qué hay en el menú de cada rol, con sus atajos (G y una letra). Lo usan el menú lateral, la
// barra del celular, el buscador y el teclado, para que los cuatro digan lo mismo.

import type { ReactNode } from "react";
import { BRICKS_VISIBLE } from "@/lib/bricks/visible";
import type { SidebarData } from "@/lib/sidebar-types";
import { BricksI, BuildingI, ChartI, FlaskI, HomeI, LibraryI, PlayI, ReportI } from "./icons";

export interface NavEntry {
  key: string;
  href: string;
  label: string;
  icon: ReactNode;
  /** Letra del atajo: G y esta letra. */
  letter?: string;
  /** Se abre en otra pestaña (el informe para imprimir). */
  external?: boolean;
}

export function mainNav(data: SidebarData): NavEntry[] {
  if (data.role === "super") {
    return [
      { key: "inicio", href: "/admin", label: "Inicio", icon: <HomeI />, letter: "i" },
      { key: "empresas", href: "/admin/empresas", label: "Empresas", icon: <BuildingI />, letter: "e" },
      { key: "biblioteca", href: "/admin/biblioteca", label: "Biblioteca", icon: <LibraryI />, letter: "b" },
      { key: "juegos", href: "/admin/juegos", label: "Juegos en vivo", icon: <PlayI />, letter: "j" },
      ...(BRICKS_VISIBLE ? [{ key: "obras", href: "/admin/obras", label: "Obras", icon: <BricksI />, letter: "o" }] : []),
      // Pruebas con gente simulada; lo de aquí no sale en ningún listado real.
      { key: "demo", href: "/admin/demo", label: "Modo demo", icon: <FlaskI />, letter: "m" },
    ];
  }
  const base = `/admin/empresas/${data.companyId}`;
  const f = data.featured;
  return [
    { key: "inicio", href: "/admin", label: "Inicio", icon: <HomeI />, letter: "i" },
    { key: "empresa", href: base, label: "Mi empresa", icon: <BuildingI />, letter: "e" },
    { key: "actividades", href: `${base}#actividades`, label: "Actividades", icon: <LibraryI />, letter: "a" },
    ...(f ? [{ key: "resultados", href: `${base}/actividades/${f.missionId}`, label: "Resultados", icon: <ChartI />, letter: "r" }] : []),
    { key: "juegos", href: "/admin/juegos", label: "Juegos en vivo", icon: <PlayI />, letter: "j" },
    ...(BRICKS_VISIBLE ? [{ key: "obras", href: "/admin/obras", label: "Obras", icon: <BricksI />, letter: "o" }] : []),
    ...(f
      ? [{ key: "informe", href: `/admin/reporte/actividad/${f.missionId}/${data.companyId}`, label: "Descargar informe", icon: <ReportI />, external: true }]
      : []),
  ];
}

/** Destinos que no están en el menú principal pero sí en el teclado y el buscador. */
export function extraNav(data: SidebarData, showDocs: boolean): NavEntry[] {
  const out: NavEntry[] = [];
  if (data.role === "super") {
    out.push({ key: "ajustes", href: "/admin/ajustes", label: "Ajustes", icon: null, letter: "a" });
    if (showDocs) out.push({ key: "docs", href: "/admin/docs", label: "Documentación", icon: null, letter: "d" });
  } else {
    out.push({ key: "biblioteca", href: "/admin/biblioteca", label: "Biblioteca", icon: null, letter: "b" });
  }
  out.push({ key: "cuenta", href: "/admin/cuenta", label: "Mi cuenta", icon: null, letter: "c" });
  return out;
}

/** Ítem del menú que corresponde a la página abierta. */
export function activeKey(pathname: string, data: SidebarData): string {
  const at = (p: string) => pathname === p || pathname.startsWith(`${p}/`);
  if (at("/admin/juegos") || at("/admin/vivo")) return "juegos";
  if (at("/admin/obras")) return "obras";
  if (at("/admin/cuenta")) return "cuenta";
  if (at("/admin/docs")) return "docs";
  if (at("/admin/ajustes")) return "ajustes";
  if (at("/admin/demo")) return "demo";
  if (data.role === "super") {
    // Los resultados de una actividad en todas las empresas se abren desde la biblioteca.
    if (at("/admin/biblioteca") || at("/admin/actividades")) return "biblioteca";
    if (at("/admin/empresas") || at("/admin/asignar")) return "empresas";
    return "inicio";
  }
  if (pathname === "/admin") return "inicio";
  if (at("/admin/biblioteca")) return "biblioteca";
  if (at(`/admin/empresas/${data.companyId}/actividades`) || at("/admin/actividades")) return "resultados";
  return "empresa";
}
