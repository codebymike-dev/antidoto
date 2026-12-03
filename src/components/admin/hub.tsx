// Piezas compartidas del Inicio y la Biblioteca: íconos de trazo, miniatura por tipo y la
// perforación del tiquete. Marcado puro, sirve en componentes de servidor.
import type { ReactNode } from "react";
import s from "./hub.module.css";

export type LibraryKind = "escenas" | "juegos" | "construccion";

const PATHS = {
  plus: "M12 5v14M5 12h14",
  play: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM10 8.5l5 3.5-5 3.5z",
  building: "M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M16 9h3a1 1 0 0 1 1 1v11M8 7h4M8 11h4M8 15h4M2 21h20",
  chart: "M4 19V9M10 19V5M16 19v-7M22 19H2",
  report: "M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6M8 13h8M8 17h5",
  map: "M9 4 3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14",
  blocks: "M3 14h8v7H3zM13 14h8v7h-8zM8 7h8v7H8zM5 14v-1.5M9 14v-1.5M15 7V5.5M11 7V5.5",
  pause: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM10 9v6M14 9v6",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2",
  door: "M13 4h5a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-5M3 12h11M10 8l4 4-4 4",
  arrow: "M5 12h14M13 6l6 6-6 6",
  chevron: "M9 6l6 6-6 6",
  back: "M15 6l-6 6 6 6",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-3.5-3.5",
  team: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8",
  chat: "M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 18, stroke = 2 }: { name: IconName; size?: number; stroke?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}

export const KIND_META: Record<LibraryKind, { name: string; short: string; icon: IconName; dot: string; href: string }> = {
  escenas: { name: "Escenas interactivas", short: "escenas", icon: "map", dot: "#1C99CA", href: "/admin/biblioteca/escenas" },
  juegos: { name: "Juegos en vivo", short: "juegos", icon: "play", dot: "#E8862E", href: "/admin/biblioteca/juegos" },
  construccion: { name: "Construcción 3D", short: "retos", icon: "blocks", dot: "#7B5FD6", href: "/admin/biblioteca/construccion" },
};

/** Fondo de color del tipo con trama de puntos; `children` va encima (la escena o el ícono). */
export function KindThumb({
  kind,
  className = s.thumb,
  iconSize = 54,
  children,
  overlay,
}: {
  kind: LibraryKind;
  className?: string;
  iconSize?: number;
  children?: ReactNode;
  overlay?: ReactNode;
}) {
  return (
    <span className={`${className} ${s[kind]}${children ? ` ${s.thumbArt}` : ""}`}>
      {children ?? (
        <span className={s.thumbIcon}>
          <Icon name={KIND_META[kind].icon} size={iconSize} stroke={1.4} />
        </span>
      )}
      {overlay}
    </span>
  );
}

export function Perf() {
  return <div className={s.perf} aria-hidden="true" />;
}

export { s as hub };
