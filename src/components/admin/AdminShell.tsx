"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { NAV_COOKIE, type LiveSummary, type SidebarData } from "@/lib/sidebar-types";
import Sidebar from "./sidebar/Sidebar";
import CommandPalette from "./sidebar/CommandPalette";
import ShortcutsDialog from "./sidebar/ShortcutsDialog";
import MobileBar, { LiveStrip, MobileSearch } from "./sidebar/MobileBar";
import { ShareDialog } from "./sidebar/CompanyShare";
import { useLive } from "./sidebar/LiveTicket";
import { extraNav, mainNav } from "./sidebar/nav-model";
import NotificationsBell from "./NotificationsBell";
import Toaster from "./Toaster";
import GuideAssistant from "./guide/GuideAssistant";

interface Props {
  accountName: string;
  accountRole: string;
  /** La documentación de ingeniería solo la ve el superadmin. */
  showDocs: boolean;
  sidebar: SidebarData;
  live: LiveSummary | null;
  /** El admin dejó el menú contraído la última vez. */
  initialRail: boolean;
  notifications: { id: number; text: string; time: string; read: boolean }[];
  children: React.ReactNode;
}

/** No se disparan atajos mientras se escribe en un campo. */
function typing(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el) return false;
  return el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName);
}

export default function AdminShell({ accountName, accountRole, showDocs, sidebar, live: initialLive, initialRail, notifications, children }: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const live = useLive(initialLive);
  const [rail, setRail] = useState(initialRail);
  const [menuOpen, setMenuOpen] = useState(false);
  const [palette, setPalette] = useState(false);
  const [shortcuts, setShortcuts] = useState(false);
  const [share, setShare] = useState(false);
  const pendingG = useRef<number | null>(null);

  const toggleRail = useCallback(() => {
    setRail((v) => {
      const next = !v;
      document.cookie = `${NAV_COOKIE}=${next ? "rail" : "open"}; path=/admin; max-age=31536000; samesite=lax`;
      return next;
    });
  }, []);

  const closePalette = useCallback(() => setPalette(false), []);
  const openShortcuts = useCallback(() => setShortcuts(true), []);
  const closeShortcuts = useCallback(() => setShortcuts(false), []);
  const closeShare = useCallback(() => setShare(false), []);

  // Atajos: Ctrl K busca, [ contrae, ? muestra la lista y G + letra salta a una sección.
  useEffect(() => {
    const jumps = new Map(
      [...mainNav(sidebar), ...extraNav(sidebar, showDocs)].filter((n) => n.letter && !n.external).map((n) => [n.letter!, n.href])
    );
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette((v) => !v);
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey || typing(e.target) || document.querySelector('[aria-modal="true"]')) return;
      if (pendingG.current !== null) {
        window.clearTimeout(pendingG.current);
        pendingG.current = null;
        const href = jumps.get(e.key.toLowerCase());
        if (href) {
          e.preventDefault();
          router.push(href);
        }
        return;
      }
      if (e.key === "g" || e.key === "G") {
        pendingG.current = window.setTimeout(() => (pendingG.current = null), 1200);
      } else if (e.key === "/") {
        e.preventDefault();
        setPalette(true);
      } else if (e.key === "[") {
        toggleRail();
      } else if (e.key === "?") {
        setShortcuts(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sidebar, showDocs, router, toggleRail]);

  // El cajón del celular se cierra con Escape.
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const role = sidebar.role === "empresa" ? "empresa" : "super";
  const companyId = sidebar.role === "empresa" ? sidebar.companyId : null;
  // En el cajón del celular el menú va siempre abierto, aunque en escritorio esté contraído.
  const showRail = rail && !menuOpen;

  return (
    <div className="admin-shell">
      <Sidebar
        data={sidebar}
        live={live}
        pathname={pathname}
        rail={showRail}
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        onToggleRail={toggleRail}
        onSearch={() => {
          setMenuOpen(false);
          setPalette(true);
        }}
        onShortcuts={openShortcuts}
        onShareCode={() => setShare(true)}
        accountName={accountName}
        accountRole={accountRole}
        showDocs={showDocs}
        guide={<GuideAssistant role={role} companyId={companyId} variant={showRail ? "rail" : "sidebar"} />}
      />

      <main className="admin-main">
        <div className="admin-topbar">
          {/* Solo en el celular: la marca y el buscador, que ya no están a la izquierda. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/antidoto-wordmark.svg" alt="Antídoto" className="admin-topbar-logo" />
          <MobileSearch onClick={() => setPalette(true)} />
          <NotificationsBell notifications={notifications} />
        </div>
        {/* Una sola columna centrada para todas las páginas del portal. */}
        <div className="admin-content">
          {live && <LiveStrip live={live} />}
          {children}
        </div>
      </main>

      <MobileBar
        data={sidebar}
        live={live}
        pathname={pathname}
        menuOpen={menuOpen}
        onMenu={() => setMenuOpen((v) => !v)}
        onShareCode={() => setShare(true)}
      />

      {palette && <CommandPalette data={sidebar} showDocs={showDocs} onClose={closePalette} onShortcuts={openShortcuts} />}
      {shortcuts && <ShortcutsDialog data={sidebar} showDocs={showDocs} onClose={closeShortcuts} />}
      {share && sidebar.role === "empresa" && sidebar.featured && <ShareDialog data={sidebar} onClose={closeShare} />}

      {/* useSearchParams pide un Suspense alrededor. */}
      <Suspense fallback={null}>
        <Toaster />
      </Suspense>
    </div>
  );
}
