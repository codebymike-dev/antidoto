"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { createGame } from "@/lib/live-games-actions";
import type { LiveSummary, SidebarData } from "@/lib/sidebar-types";
import { activeKey } from "./nav-model";
import { BuildingI, ChartI, HomeI, LibraryI, ListPlusI, MenuI, PlayI, PlusI, SearchI, ShareI } from "./icons";
import { liveStage } from "./LiveTicket";
import m from "./mobile.module.css";

interface Props {
  data: SidebarData;
  live: LiveSummary | null;
  pathname: string;
  menuOpen: boolean;
  onMenu: () => void;
  onShareCode: () => void;
}

/** Barra inferior del celular: cuatro destinos y, al centro, crear (o compartir el código). */
export default function MobileBar({ data, live, pathname, menuOpen, onMenu, onShareCode }: Props) {
  const current = activeKey(pathname, data);
  const [sheet, setSheet] = useState(false);
  const box = useRef<HTMLElement>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (!sheet) return;
    const onDown = (e: PointerEvent) => box.current && !box.current.contains(e.target as Node) && setSheet(false);
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [sheet]);

  const tab = (key: string, href: string, label: string, icon: React.ReactNode, dot = false) => (
    <Link href={href} className={m.tab} aria-current={current === key ? "page" : undefined}>
      {icon}
      <span>{label}</span>
      {dot && <i className={m.dot} aria-label="sala abierta" />}
    </Link>
  );

  const isSuper = data.role === "super";
  const home = isSuper ? "/admin" : `/admin/empresas/${data.companyId}`;

  return (
    <nav ref={box} className={m.bar} aria-label="Accesos rápidos">
      {isSuper ? tab("inicio", home, "Inicio", <HomeI size={21} />) : tab("empresa", home, "Mi empresa", <BuildingI size={21} />)}
      {isSuper
        ? tab("empresas", "/admin/empresas", "Empresas", <BuildingI size={21} />)
        : data.featured
          ? tab("resultados", `${home}/actividades/${data.featured.missionId}`, "Resultados", <ChartI size={21} />)
          : tab("biblioteca", "/admin/biblioteca", "Biblioteca", <LibraryI size={21} />)}

      {isSuper ? (
        <button type="button" className={m.center} aria-label="Crear" aria-haspopup="menu" aria-expanded={sheet} onClick={() => setSheet((v) => !v)}>
          <PlusI size={24} />
        </button>
      ) : data.featured ? (
        <button type="button" className={m.center} aria-label="Compartir el código" onClick={onShareCode}>
          <ShareI />
        </button>
      ) : (
        <span />
      )}

      {tab("juegos", "/admin/juegos", "En vivo", <PlayI size={21} />, Boolean(live))}
      <button type="button" className={m.tab} onClick={onMenu} aria-expanded={menuOpen} aria-controls="admin-nav">
        <MenuI />
        <span>Más</span>
      </button>

      {sheet && (
        <div className={m.sheet} role="menu">
          <Link href="/admin/asignar" role="menuitem" className={m.sheetItem} onClick={() => setSheet(false)}>
            <PlusI size={19} />
            Asignar actividad
          </Link>
          <Link href="/admin/juegos" role="menuitem" className={m.sheetItem} onClick={() => setSheet(false)}>
            <PlayI />
            Abrir sala en vivo
          </Link>
          <button
            type="button"
            role="menuitem"
            className={m.sheetItem}
            disabled={pending}
            onClick={() => startTransition(() => void createGame())}
          >
            <ListPlusI size={19} />
            {pending ? "Creando…" : "Crear juego en vivo"}
          </button>
          <Link href="/admin/empresas/nueva" role="menuitem" className={m.sheetItem} onClick={() => setSheet(false)}>
            <BuildingI />
            Empresa nueva
          </Link>
        </div>
      )}
    </nav>
  );
}

/** Franja fija arriba en el celular mientras haya una sala abierta. */
export function LiveStrip({ live }: { live: LiveSummary }) {
  return (
    <Link href={`/admin/vivo/${live.matchId}`} className={m.strip}>
      <span className={m.liveDot} aria-hidden />
      <span className={m.stripText}>
        <b>{live.title}</b>
        <span>
          {live.players} {live.players === 1 ? "jugador" : "jugadores"} · {liveStage(live).toLowerCase()}
        </span>
      </span>
      <span className={m.stripPin} aria-label={`PIN ${live.pin}`}>
        {live.pin.slice(0, 3)} {live.pin.slice(3)}
      </span>
    </Link>
  );
}

/** Botón de buscar de la barra superior del celular. */
export function MobileSearch({ onClick }: { onClick: () => void }) {
  return (
    <span className={m.search}>
      <button type="button" className={`${m.searchBtn} ${m.search}`} onClick={onClick} aria-label="Buscar">
        <SearchI size={19} />
      </button>
    </span>
  );
}
