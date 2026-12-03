"use client";

import { useEffect, useRef, useState, useTransition, type ReactNode, type RefObject } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import NavPill from "@/components/motion/NavPill";
import { logoutAction } from "@/lib/actions";
import { createGame } from "@/lib/live-games-actions";
import { togglePinnedCompany } from "@/lib/sidebar-actions";
import { ANTIDOTO_WHATSAPP } from "@/lib/contact";
import type { LiveSummary, SidebarCompany, SidebarData, SuperSidebar } from "@/lib/sidebar-types";
import { activeKey, mainNav, type NavEntry } from "./nav-model";
import {
  BuildingI,
  ChatI,
  ChevronDownI,
  ChevronRightI,
  ClockI,
  CollapseI,
  DocI,
  DotsI,
  GearI,
  KeyboardI,
  KeyI,
  ListPlusI,
  LogoutI,
  PlayI,
  PlusI,
  QrI,
  SearchI,
  XI,
} from "./icons";
import { LiveRail, LiveTicket } from "./LiveTicket";
import { CodeCard, ProgressCard } from "./CompanyShare";
import s from "./sidebar.module.css";

interface Props {
  data: SidebarData;
  live: LiveSummary | null;
  pathname: string;
  /** Columna de íconos (solo escritorio). */
  rail: boolean;
  /** Cajón abierto en el celular. */
  open: boolean;
  onClose: () => void;
  onToggleRail: () => void;
  onSearch: () => void;
  onShortcuts: () => void;
  onShareCode: () => void;
  accountName: string;
  accountRole: string;
  showDocs: boolean;
  /** El lanzador de la guía paso a paso, ya armado para esta variante. */
  guide: ReactNode;
}

/** Cierra un menú emergente al tocar afuera o con Escape. */
function useDismiss(ref: RefObject<HTMLElement | null>, open: boolean, close: () => void) {
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [ref, open, close]);
}

export default function Sidebar(p: Props) {
  const { data, live, rail } = p;
  const navRef = useRef<HTMLElement>(null);

  // Al abrir el cajón del celular, el foco entra en él.
  useEffect(() => {
    if (p.open) navRef.current?.querySelector<HTMLElement>("a, button")?.focus();
  }, [p.open]);

  const className = [s.nav, rail ? s.rail : "", p.open ? s.open : ""].join(" ");

  return (
    <>
      {p.open && <div className={s.backdrop} aria-hidden onClick={p.onClose} />}
      <nav
        id="admin-nav"
        ref={navRef}
        aria-label="Menú del portal"
        className={className}
        // Tocar un enlace del cajón lo cierra: la página nueva queda a la vista.
        onClick={(e) => p.open && (e.target as HTMLElement).closest("a") && p.onClose()}
      >
        <Head {...p} />

        {rail ? (
          <button type="button" className={`${s.square} ${s.hasTip}`} onClick={p.onSearch} aria-label="Buscar (Ctrl K)">
            <SearchI size={18} />
            <span className={s.tip}>
              Buscar <em>Ctrl K</em>
            </span>
          </button>
        ) : (
          <button type="button" className={s.search} onClick={p.onSearch}>
            <SearchI />
            <span>{data.role === "super" ? "Buscar o pegar código" : "Buscar"}</span>
            <span className={s.kbds} aria-hidden>
              <kbd className={s.kbd}>Ctrl</kbd>
              <kbd className={s.kbd}>K</kbd>
            </span>
          </button>
        )}

        {data.role === "super" ? (
          <CreateMenu rail={rail} />
        ) : (
          data.featured &&
          (rail ? (
            <button type="button" className={`${s.createSolo} ${s.hasTip}`} onClick={p.onShareCode} aria-label="Compartir el código">
              <QrI size={18} />
              <span className={s.tip}>
                Compartir el código <em>{data.featured.code}</em>
              </span>
            </button>
          ) : (
            <>
              <ProgressCard data={data} />
              <CodeCard data={data} onQr={p.onShareCode} />
            </>
          ))
        )}

        {live && (rail ? <LiveRail live={live} /> : <LiveTicket live={live} />)}

        <div className={s.scroll}>
          {rail && <div className={s.sep} />}
          <Menu data={data} live={live} pathname={p.pathname} rail={rail} />
          {data.role === "super" && <Pinned data={data} pathname={p.pathname} rail={rail} />}
        </div>

        {data.role === "super" && data.expiring && <Expiring data={data} rail={rail} />}
        {data.role === "empresa" && !rail && ANTIDOTO_WHATSAPP && (
          <a
            className={s.help}
            href={`https://wa.me/${ANTIDOTO_WHATSAPP}?text=${encodeURIComponent(`Hola, soy de ${data.companyName} y tengo una duda con el portal de Antídoto.`)}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <ChatI />
            <span className={s.alertText}>
              <b style={{ color: "#fff" }}>¿Dudas? Habla con Antídoto</b>
              <span>Te respondemos por WhatsApp</span>
            </span>
          </a>
        )}

        <div className={s.foot}>
          {p.guide}
          <Account {...p} />
        </div>
      </nav>
    </>
  );
}

// --- Cabecera: marca y botón de contraer ------------------------------------------------

function Head({ data, rail, onToggleRail }: Props) {
  if (data.role === "empresa") {
    const mark = (
      <span className={s.brandMark} style={{ background: data.logoUrl ? "#fff" : data.color, color: data.ink }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {data.logoUrl ? <img src={data.logoUrl} alt="" /> : data.initials}
      </span>
    );
    if (rail) {
      return (
        <button type="button" onClick={onToggleRail} aria-label={`${data.companyName}: abrir el menú`} style={{ border: "none", background: "none", padding: 0, cursor: "pointer" }}>
          {mark}
        </button>
      );
    }
    return (
      <div className={s.head}>
        <div className={s.brand}>
          {mark}
          <span className={s.brandText}>
            <span className={s.brandName}>{data.companyName}</span>
            <span className={s.brandWith}>
              con
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/antidoto-wordmark.svg" alt="Antídoto" />
            </span>
          </span>
        </div>
        <CollapseButton onClick={onToggleRail} />
      </div>
    );
  }
  if (rail) {
    return (
      <button type="button" className={s.monogram} onClick={onToggleRail} aria-label="Abrir el menú">
        <BottleMark />
      </button>
    );
  }
  return (
    <div className={s.head}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/antidoto-wordmark.svg" alt="Antídoto" className={s.logo} />
      <CollapseButton onClick={onToggleRail} />
    </div>
  );
}

/** La botella que hace de "o" en el logo de Antídoto, recortada del wordmark. */
function BottleMark() {
  return (
    <svg viewBox="2822 786 394 528" className={s.monogramMark} aria-hidden="true">
      <defs>
        <clipPath id="sidebar-bottle-clip">
          <circle cx="3019.12" cy="1118.15" r="191.4" />
          <rect x="2955" y="770" width="128" height="260" />
          <rect x="2926" y="870" width="186" height="32" />
        </clipPath>
      </defs>
      <g fill="currentColor">
        <path d="M3069.41,856.58h-100.58c-2.38,0-4.54-1.42-5.48-3.61-7.67-17.83-15.34-35.67-23.01-53.5-.01-.03-.02-.06-.04-.08-1.69-3.93,1.19-8.32,5.48-8.32h146.68c4.28,0,7.17,4.38,5.48,8.32-7.68,17.86-15.37,35.72-23.05,53.58-.94,2.19-3.09,3.61-5.48,3.61Z" />
        <path d="M2930.75,1118.03c0,48.81,39.57,88.37,88.37,88.37s88.37-39.57,88.37-88.37c0-1.62-1.32-2.94-2.94-2.94h-170.86c-1.62,0-2.94,1.32-2.94,2.94Z" />
        <path clipPath="url(#sidebar-bottle-clip)" d="M3083.02,937.9v-36.91h14.58c6.73,0,12.19-5.46,12.19-12.19s-5.46-12.19-12.19-12.19h-156.95c-6.73,0-12.19,5.46-12.19,12.19s5.46,12.19,12.19,12.19h14.58v23.94c-94.98,1.81-167.68,21.76-213.28,37.92-42.04,14.9-73.76,31.08-98.26,47.84-18.26,14.25-40.42,34.09-62.09,60.82-7.3,9.01-8.58,11.33-47.72,68.05-31.65,45.86-36.64,52.74-48.69,60.8-28.14,18.82-57.63,19.25-65.81,19.27-5.91,0-35.74-.37-66.28-19.27-17.14-10.61-28.56-24.97-50.69-53.26-24.12-30.83-17.32-27.52-39.92-56.13-9.25-11.71-30.79-38.07-62.48-68.43-.32-.3-4.79-4.62-8.29-7.81-29.21-26.68-63.28-57.41-117.31-74.07-25.05-7.73-78.37-24.48-136.35-4.15-67.74,23.75-128.08,93.16-129.34,176.73-1.58,104.33,89.41,197.39,193.25,196.12,73.97-.9,143.16-49.54,175.65-123.69-7.09-12.87-16.12-27.24-27.6-42.16-14.67-19.08-29.63-34.22-42.83-45.93.86,9.02,3.29,45.2-21.5,78.29-3.53,4.71-34.54,44.77-83.73,43.82-51.35-1-101.11-46.1-101.54-101.54-.35-45.15,32.15-81.11,65.7-95.03,27.89-11.57,53.31-6.58,73.6-2.59,52.52,10.32,86.59,42.15,104.4,59.22,21.83,20.92,36.08,42.19,47.88,59.46,28.45,41.63,26.67,44.2,44.25,67.16,14.32,18.7,56.2,71.98,126.82,93.59.14.04.27.08.41.12,24.61,7.48,45.81,9.02,58.92,9.27,0,0,28.68.38,56.83-8.59,49.85-15.89,90.12-65.49,92.12-68.01,2.18-2.74,10.41-14.9,26.82-39.25,35.39-52.52,36.96-56.69,45.04-67.12,25.31-32.71,54.45-49.43,81.29-64.84,50.33-28.89,98.52-39.76,132.03-44.09-18.15,29.24-28.64,63.74-28.64,100.69,0,105.6,85.61,191.21,191.21,191.21s191.21-85.61,191.21-191.21c0-83.19-53.13-153.96-127.31-180.25ZM3019.12,1219.69c-56.08,0-101.54-45.46-101.54-101.54s45.46-101.54,101.54-101.54,101.54,45.46,101.54,101.54-45.46,101.54-101.54,101.54Z" />
      </g>
    </svg>
  );
}

function CollapseButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className={`${s.iconBtn} ${s.collapseBtn}`} onClick={onClick} aria-label="Contraer el menú" title="Contraer el menú  [">
      <CollapseI />
    </button>
  );
}

// --- Crear: asignar actividad y el resto -------------------------------------------------

function CreateMenu({ rail }: { rail: boolean }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const [pending, startTransition] = useTransition();
  useDismiss(box, open, () => setOpen(false));

  const items = (
    <div className={`${s.pop} ${rail ? s.railPop : s.popDown}`} role="menu">
      {rail && (
        <Link href="/admin/asignar" role="menuitem" className={s.popItem} onClick={() => setOpen(false)}>
          <span className={s.popIcon}>
            <PlusI size={16} />
          </span>
          <span className={s.popText}>
            <b>Asignar actividad</b>
            <span>Un código nuevo para una empresa</span>
          </span>
        </Link>
      )}
      <Link href="/admin/juegos" role="menuitem" className={s.popItem} onClick={() => setOpen(false)}>
        <span className={s.popIcon}>
          <PlayI size={16} />
        </span>
        <span className={s.popText}>
          <b>Abrir sala en vivo</b>
          <span>Elige un juego y proyecta el PIN</span>
        </span>
      </Link>
      <button
        type="button"
        role="menuitem"
        className={s.popItem}
        disabled={pending}
        onClick={() => {
          setOpen(false);
          startTransition(() => void createGame());
        }}
      >
        <span className={s.popIcon}>
          <ListPlusI />
        </span>
        <span className={s.popText}>
          <b>{pending ? "Creando…" : "Crear juego en vivo"}</b>
          <span>Preguntas propias desde cero</span>
        </span>
      </button>
      <Link href="/admin/empresas/nueva" role="menuitem" className={s.popItem} onClick={() => setOpen(false)}>
        <span className={s.popIcon}>
          <BuildingI size={16} />
        </span>
        <span className={s.popText}>
          <b>Empresa nueva</b>
          <span>Con su logo, colores y accesos</span>
        </span>
      </Link>
    </div>
  );

  if (rail) {
    return (
      <div ref={box} style={{ position: "relative" }}>
        <button
          type="button"
          className={`${s.createSolo} ${open ? "" : s.hasTip}`}
          onClick={() => setOpen((v) => !v)}
          aria-label="Crear"
          aria-haspopup="menu"
          aria-expanded={open}
        >
          <PlusI size={20} />
          <span className={s.tip}>Crear</span>
        </button>
        {open && items}
      </div>
    );
  }

  return (
    <div ref={box} className={s.create}>
      <Link href="/admin/asignar" className={s.createMain}>
        <PlusI />
        Asignar actividad
      </Link>
      <button
        type="button"
        className={s.createMore}
        onClick={() => setOpen((v) => !v)}
        aria-label="Más cosas para crear"
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <ChevronDownI />
      </button>
      {open && items}
    </div>
  );
}

// --- Menú principal ----------------------------------------------------------------------

function Menu({ data, live, pathname, rail }: { data: SidebarData; live: LiveSummary | null; pathname: string; rail: boolean }) {
  const current = activeKey(pathname, data);
  const entries = mainNav(data);

  function extras(n: NavEntry): ReactNode {
    if (data.role === "super") {
      if (n.key === "empresas" && data.companiesCount > 0) return <span className={s.count}>{data.companiesCount}</span>;
      if (n.key === "biblioteca" && data.newInLibrary > 0)
        return (
          <>
            <span className={s.fresh}>{data.newInLibrary === 1 ? "1 nueva" : `${data.newInLibrary} nuevas`}</span>
            <span className={s.freshDot} aria-hidden />
          </>
        );
    } else if (n.key === "actividades" && data.activeActivities > 0) {
      return <span className={s.count}>{data.activeActivities === 1 ? "1 activa" : `${data.activeActivities} activas`}</span>;
    } else if (n.key === "informe") {
      return <span className={s.shortcut} style={{ opacity: 1 }}>PDF</span>;
    }
    if (n.key === "juegos" && live) return <span className={s.redDot} title="Hay una sala abierta" />;
    return null;
  }

  function tipNote(n: NavEntry): string {
    if (n.key === "juegos" && live) return "1 sala abierta";
    if (data.role === "super" && n.key === "biblioteca" && data.newInLibrary > 0) return `${data.newInLibrary} nuevas`;
    return n.letter ? `G ${n.letter.toUpperCase()}` : "";
  }

  const link = (n: NavEntry) => {
    const on = current === n.key;
    const body = (
      <>
        {n.icon}
        <span className={s.itemLabel}>{n.label}</span>
        {n.letter && <span className={s.shortcut}>G {n.letter.toUpperCase()}</span>}
        {extras(n)}
        <span className={s.tip} aria-hidden>
          {n.label} {tipNote(n) && <em>{tipNote(n)}</em>}
        </span>
      </>
    );
    const cls = `${s.item} ${s.hasTip} ${on ? "btn-navlink-active" : "btn-navlink"}`;
    if (n.external) {
      return (
        <a key={n.key} href={n.href} target="_blank" rel="noopener" className={cls} aria-label={`${n.label} (se abre en otra pestaña)`}>
          {body}
        </a>
      );
    }
    const item = (
      <Link key={n.key} href={n.href} className={cls} aria-current={on ? "page" : undefined} aria-label={n.label}>
        {body}
      </Link>
    );
    // Contraído, Empresas abre al pasar el cursor un panel con las fijadas.
    if (rail && n.key === "empresas" && data.role === "super") {
      return (
        <div key={n.key} className={s.flyWrap}>
          {item}
          <CompaniesFly data={data} />
        </div>
      );
    }
    return item;
  };

  return (
    <div className={s.menu}>
      <NavPill activeKey={`${current}-${rail ? "r" : "e"}`}>{entries.map(link)}</NavPill>
    </div>
  );
}

function CompaniesFly({ data }: { data: SuperSidebar }) {
  return (
    <div className={s.fly}>
      <div className={s.flyHead}>
        Empresas <span>G E</span>
      </div>
      {data.pinned.length > 0 && <div className={s.flyLabel}>{data.pinnedIsAuto ? "Con más movimiento" : "Fijadas"}</div>}
      {data.pinned.map((c) => (
        <Link key={c.id} href={`/admin/empresas/${c.id}`} className={s.flyLink}>
          <Mono c={c} />
          <span className={s.pinName} style={{ flex: 1 }}>
            {c.name}
          </span>
          <span className={s.pct}>{c.avance}%</span>
        </Link>
      ))}
      <div className={s.popSep} style={{ background: "rgba(255,255,255,.08)" }} />
      <Link href="/admin/empresas/nueva" className={`${s.flyLink} ${s.flyAccent}`}>
        <PlusI size={16} />
        Empresa nueva
      </Link>
      <Link href="/admin/empresas" className={s.flyLink}>
        <ChevronRightI />
        Ver {data.companiesCount === 1 ? "la empresa" : `las ${data.companiesCount} empresas`}
      </Link>
    </div>
  );
}

// --- Empresas fijadas --------------------------------------------------------------------

/** Con logo: placa del fondo para el que está pensado. Sin logo: iniciales sobre su color. */
function monoStyle(c: SidebarCompany) {
  if (!c.logoUrl) return { background: c.color, color: c.ink };
  return { background: c.logoSurface === "oscuro" ? "#0F181D" : "#fff", color: c.ink };
}

function MonoFace({ c }: { c: SidebarCompany }) {
  return c.logoUrl ? <img src={c.logoUrl} alt="" className={s.monoLogo} /> : <>{c.initials}</>;
}

function Mono({ c, big = false }: { c: SidebarCompany; big?: boolean }) {
  return (
    <span className={`${s.mono} ${big ? s.railMono : ""}`} style={monoStyle(c)} aria-hidden>
      <MonoFace c={c} />
    </span>
  );
}

function Pinned({ data, pathname, rail }: { data: SuperSidebar; pathname: string; rail: boolean }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [, startTransition] = useTransition();
  if (data.pinned.length === 0) return null;

  if (rail) {
    return (
      <>
        <div className={s.sep} />
        {data.pinned.map((c) => (
          <Link key={c.id} href={`/admin/empresas/${c.id}`} className={`${s.mono} ${s.railMono} ${s.hasTip}`} style={monoStyle(c)} aria-label={c.name}>
            <MonoFace c={c} />
            <span className={s.tip}>
              {c.name} <em>{c.avance}%</em>
            </span>
          </Link>
        ))}
      </>
    );
  }

  function unpin(id: number) {
    startTransition(async () => {
      await togglePinnedCompany(id);
      router.refresh();
    });
  }

  return (
    <div className={s.group}>
      <div className={s.groupHead}>
        <span>{data.pinnedIsAuto ? "Con más movimiento" : "Fijadas"}</span>
        {!data.pinnedIsAuto && (
          <button type="button" className={s.groupBtn} onClick={() => setEditing((v) => !v)} aria-pressed={editing}>
            {editing ? "Listo" : "Editar"}
          </button>
        )}
      </div>
      {data.pinned.map((c) => {
        const href = `/admin/empresas/${c.id}`;
        const body = (
          <>
            <Mono c={c} />
            <span className={s.pinBody}>
              <span className={s.pinName}>{c.name}</span>
              <span className={s.bar} aria-hidden>
                <span style={{ width: `${c.avance}%`, background: c.avance < 20 ? "#FFAA5A" : undefined }} />
              </span>
            </span>
          </>
        );
        if (editing) {
          return (
            <div key={c.id} className={s.pin}>
              {body}
              <button type="button" className={s.unpin} aria-label={`Quitar ${c.name} de fijadas`} onClick={() => unpin(c.id)}>
                <XI />
              </button>
            </div>
          );
        }
        return (
          <Link key={c.id} href={href} className={s.pin} aria-current={pathname === href ? "page" : undefined}>
            {body}
            <span className={s.pct} aria-label={`avance ${c.avance}%`}>
              {c.avance}%
            </span>
          </Link>
        );
      })}
      {data.pinnedIsAuto && <p className={s.hint}>Fija tus empresas desde su página con el botón “Fijar en el menú”.</p>}
    </div>
  );
}

// --- Requiere atención --------------------------------------------------------------------

function Expiring({ data, rail }: { data: SuperSidebar; rail: boolean }) {
  const e = data.expiring!;
  const title = e.count === 1 ? "1 código vence esta semana" : `${e.count} códigos vencen esta semana`;
  if (rail) {
    return (
      <Link href={e.href} className={`${s.railAlert} ${s.hasTip}`} aria-label={title}>
        <ClockI size={19} />
        <span className={s.badge}>{e.count}</span>
        <span className={s.tip}>{title}</span>
      </Link>
    );
  }
  return (
    <Link href={e.href} className={s.alert}>
      <ClockI />
      <span className={s.alertText}>
        <b>{title}</b>
        <span>{e.companies.join(", ")}</span>
      </span>
      <ChevronRightI />
    </Link>
  );
}

// --- Cuenta ------------------------------------------------------------------------------

function Account({ data, rail, accountName, accountRole, showDocs, onShortcuts }: Props) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useDismiss(box, open, () => setOpen(false));
  const initial = (accountName.charAt(0) || "?").toUpperCase();
  const avatarStyle = data.role === "empresa" ? { background: data.color, color: data.ink } : undefined;

  const menu = open && (
    <div className={`${s.pop} ${rail ? s.railPopUp : s.popUp}`} role="menu">
      <Link href="/admin/cuenta" role="menuitem" className={s.popItem} onClick={() => setOpen(false)}>
        <KeyI />
        Mi cuenta y contraseña
      </Link>
      {data.role === "super" && (
        <Link href="/admin/ajustes" role="menuitem" className={s.popItem} onClick={() => setOpen(false)}>
          <GearI />
          Ajustes
        </Link>
      )}
      {showDocs && (
        <Link href="/admin/docs" role="menuitem" className={s.popItem} onClick={() => setOpen(false)}>
          <DocI />
          Documentación
        </Link>
      )}
      <button
        type="button"
        role="menuitem"
        className={s.popItem}
        onClick={() => {
          setOpen(false);
          onShortcuts();
        }}
      >
        <KeyboardI />
        Atajos de teclado
        <kbd className={s.popKbd}>?</kbd>
      </button>
      <div className={s.popSep} />
      <form action={logoutAction}>
        <button type="submit" role="menuitem" className={`${s.popItem} ${s.popDanger}`}>
          <LogoutI />
          Cerrar sesión
        </button>
      </form>
    </div>
  );

  if (rail) {
    return (
      <div ref={box} style={{ position: "relative" }}>
        <button
          type="button"
          className={`${s.avatar} ${open ? "" : s.hasTip}`}
          style={{ ...avatarStyle, position: "relative" }}
          onClick={() => setOpen((v) => !v)}
          aria-label={`${accountName}: opciones de la cuenta`}
          aria-haspopup="menu"
          aria-expanded={open}
        >
          {initial}
          <span className={s.tip}>{accountName}</span>
        </button>
        {menu}
      </div>
    );
  }

  return (
    <div ref={box} className={s.account}>
      <span className={s.avatar} style={avatarStyle} aria-hidden>
        {initial}
      </span>
      <span className={s.who}>
        <b>{accountName}</b>
        <span>{accountRole}</span>
      </span>
      <button
        type="button"
        className={s.iconBtn}
        onClick={() => setOpen((v) => !v)}
        aria-label="Opciones de la cuenta"
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <DotsI />
      </button>
      {menu}
    </div>
  );
}
