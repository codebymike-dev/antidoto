"use client";

import { useEffect, useMemo, useRef, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { portalSearch } from "@/lib/sidebar-actions";
import { createGame } from "@/lib/live-games-actions";
import { logoutAction } from "@/lib/actions";
import type { SearchResults, SidebarData } from "@/lib/sidebar-types";
import { extraNav, mainNav } from "./nav-model";
import { BuildingI, CalendarI, ChartI, ChevronRightI, KeyboardI, LibraryI, ListPlusI, LogoutI, PlayI, PlusI, SearchI } from "./icons";
import d from "./dialogs.module.css";

interface Item {
  id: string;
  group: string;
  label: string;
  hint?: string;
  icon: ReactNode;
  href?: string;
  external?: boolean;
  run?: () => void;
  /** Fila grande del código encontrado. */
  code?: SearchResults["code"];
  /** Palabras extra que también la encuentran. */
  words?: string;
}

const EMPTY: SearchResults = { code: null, companies: [], activities: [], games: [] };

/** Sin tildes ni mayúsculas: "clinica" encuentra "Clínica". */
const fold = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

interface Props {
  data: SidebarData;
  showDocs: boolean;
  onClose: () => void;
  onShortcuts: () => void;
}

export default function CommandPalette({ data, showDocs, onClose, onShortcuts }: Props) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<SearchResults>(EMPTY);
  const [active, setActive] = useState(0);
  const [, startTransition] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const isSuper = data.role === "super";

  useEffect(() => {
    input.current?.focus();
  }, []);

  // Lo del servidor llega con una pausa corta para no consultar en cada tecla.
  useEffect(() => {
    const term = query.trim();
    if (term.length < 2) return;
    let alive = true;
    const id = window.setTimeout(async () => {
      try {
        const res = await portalSearch(term);
        if (alive) setFound(res);
      } catch {
        if (alive) setFound(EMPTY);
      }
    }, 180);
    return () => {
      alive = false;
      window.clearTimeout(id);
    };
  }, [query]);

  const fixed = useMemo<Item[]>(() => {
    const go: Item[] = [...mainNav(data), ...extraNav(data, showDocs)].map((n) => ({
      id: `nav-${n.key}`,
      group: "Saltar a",
      label: n.label,
      hint: n.letter ? `G ${n.letter.toUpperCase()}` : undefined,
      icon: <ChevronRightI />,
      href: n.href,
      external: n.external,
    }));
    const actions: Item[] = [];
    if (isSuper) {
      actions.push(
        { id: "a-asignar", group: "Acciones", label: "Asignar actividad", icon: <PlusI size={17} />, href: "/admin/asignar", words: "codigo nuevo" },
        { id: "a-sala", group: "Acciones", label: "Abrir sala en vivo", icon: <PlayI size={17} />, href: "/admin/juegos", words: "pin proyectar" },
        { id: "a-empresa", group: "Acciones", label: "Empresa nueva", icon: <BuildingI size={17} />, href: "/admin/empresas/nueva", words: "crear" }
      );
    }
    actions.push(
      { id: "a-juego", group: "Acciones", label: "Crear juego en vivo", icon: <ListPlusI size={17} />, run: () => startTransition(() => void createGame()), words: "preguntas trivia" },
      { id: "a-atajos", group: "Acciones", label: "Atajos de teclado", hint: "?", icon: <KeyboardI />, run: onShortcuts },
      { id: "a-salir", group: "Acciones", label: "Cerrar sesión", icon: <LogoutI />, run: () => startTransition(() => void logoutAction()), words: "salir" }
    );
    return [...actions, ...go];
  }, [data, showDocs, isSuper, onShortcuts]);

  const term = query.trim();
  const results = term.length >= 2 ? found : EMPTY;
  const items = useMemo<Item[]>(() => {
    const q = fold(term);
    const out: Item[] = [];
    const c = results.code;
    if (c) {
      out.push({ id: "code", group: "Es un código", label: c.codigo, icon: null, href: `/admin/empresas/${c.companyId}#codigo-${c.codigo}`, code: c });
      if (isSuper) {
        out.push(
          { id: "code-fecha", group: "Acciones con este código", label: "Cambiar la fecha de cierre", icon: <CalendarI />, href: `/admin/empresas/${c.companyId}#codigo-${c.codigo}` },
          {
            id: "code-pausa",
            group: "Acciones con este código",
            label: c.estado === "pausado" ? "Reanudar el código" : "Pausar el código",
            icon: <CalendarI />,
            href: `/admin/empresas/${c.companyId}#codigo-${c.codigo}`,
          }
        );
      }
      out.push({
        id: "code-res",
        group: "Acciones con este código",
        label: isSuper ? `Ver resultados de ${c.empresa}` : "Ver resultados",
        icon: <ChartI size={17} />,
        href: c.resultsHref,
      });
    }
    for (const co of results.companies) {
      out.push({ id: `co-${co.id}`, group: "Empresas", label: co.name, icon: <BuildingI size={17} />, href: `/admin/empresas/${co.id}` });
    }
    for (const a of results.activities) {
      out.push({ id: `ac-${a.id}`, group: "Actividades", label: a.title, icon: <LibraryI size={17} />, href: a.href });
    }
    for (const g of results.games) {
      out.push({ id: `ga-${g.id}`, group: "Juegos en vivo", label: g.title, icon: <PlayI size={17} />, href: `/admin/juegos/${g.id}` });
    }
    const match = q ? fixed.filter((it) => fold(`${it.label} ${it.words ?? ""}`).includes(q)) : fixed;
    return [...out, ...match];
  }, [term, results, fixed, isSuper]);

  const current = Math.min(active, Math.max(0, items.length - 1));

  useEffect(() => {
    list.current?.querySelector<HTMLElement>('[data-active="true"]')?.scrollIntoView({ block: "nearest" });
  }, [current]);

  function choose(it: Item) {
    onClose();
    if (it.run) return it.run();
    if (!it.href) return;
    if (it.external) window.open(it.href, "_blank", "noopener");
    else router.push(it.href);
  }

  function onKey(e: React.KeyboardEvent) {
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((current + 1) % Math.max(1, items.length));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((current - 1 + items.length) % Math.max(1, items.length));
    } else if (e.key === "Enter" && items[current]) {
      e.preventDefault();
      choose(items[current]);
    }
  }

  let lastGroup = "";
  return (
    <div className={d.backdrop} onClick={onClose}>
      <div className={d.dialog} role="dialog" aria-modal="true" aria-label="Buscar en el portal" onClick={(e) => e.stopPropagation()} onKeyDown={onKey}>
        <div className={d.bar}>
          <SearchI size={20} />
          <input
            ref={input}
            className={d.input}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            placeholder={isSuper ? "Empresa, actividad, juego o código" : "Actividad, juego o código"}
            aria-label="Buscar"
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-list"
            aria-activedescendant={items[current] ? `pal-${items[current].id}` : undefined}
            autoComplete="off"
            spellCheck={false}
          />
          <button type="button" className={d.esc} onClick={onClose}>
            Esc
          </button>
        </div>
        <div ref={list} id="palette-list" role="listbox" className={d.results}>
          {items.length === 0 && <p className={d.empty}>Nada con “{term}”. Prueba con otra palabra o pega un código de 6 letras.</p>}
          {items.map((it, i) => {
            const header = it.group !== lastGroup ? it.group : null;
            lastGroup = it.group;
            return (
              <div key={it.id} style={{ display: "contents" }}>
                {header && <div className={d.group}>{header}</div>}
                <button
                  type="button"
                  id={`pal-${it.id}`}
                  role="option"
                  aria-selected={i === current}
                  data-active={i === current}
                  className={`${d.row} ${it.code ? d.codeRow : ""}`}
                  onMouseMove={() => i !== current && setActive(i)}
                  onClick={() => choose(it)}
                >
                  {it.code ? (
                    <>
                      <span className={d.codeChip}>{it.code.codigo}</span>
                      <span className={d.codeText}>
                        <b>
                          {it.code.title} · {it.code.empresa}
                        </b>
                        <span>
                          {it.code.estado === "activo" ? "Activo" : it.code.estado === "pausado" ? "Pausado" : "Vencido"}
                          {it.code.expira ? (it.code.estado === "vencido" ? `, venció el ${it.code.expira}` : `, cierra el ${it.code.expira}`) : ", sin fecha de cierre"}
                          {` · ${it.code.participantes} ${it.code.participantes === 1 ? "persona entró" : "personas entraron"}, ${it.code.completaron} terminaron`}
                        </span>
                      </span>
                      <span className={d.rowHint}>Abrir</span>
                    </>
                  ) : (
                    <>
                      {it.icon}
                      <span className={d.rowLabel}>{it.label}</span>
                      {it.hint && <span className={d.rowHint}>{it.hint}</span>}
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
        <div className={d.foot}>
          <span>↑ ↓ moverse</span>
          <span>Enter abrir</span>
          <span>Esc cerrar</span>
          <span>{isSuper ? "Busca empresas, actividades, juegos y códigos" : "Busca tus actividades, juegos y códigos"}</span>
        </div>
      </div>
    </div>
  );
}
