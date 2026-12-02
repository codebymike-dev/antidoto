"use client";

import { useEffect, useRef } from "react";
import type { SidebarData } from "@/lib/sidebar-types";
import { extraNav, mainNav } from "./nav-model";
import { XI } from "./icons";
import d from "./dialogs.module.css";

/** Lista de atajos de teclado del portal (se abre con "?"). */
export default function ShortcutsDialog({ data, showDocs, onClose }: { data: SidebarData; showDocs: boolean; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    box.current?.querySelector<HTMLElement>("button")?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const jumps = [...mainNav(data), ...extraNav(data, showDocs)].filter((n) => n.letter);

  return (
    <div className={d.backdrop} onClick={onClose}>
      <div ref={box} className={`${d.dialog} ${d.narrow}`} role="dialog" aria-modal="true" aria-labelledby="keys-title" onClick={(e) => e.stopPropagation()}>
        <div className={d.head}>
          <div>
            <h2 id="keys-title" className={d.title}>
              Atajos de teclado
            </h2>
            <p className={d.intro}>Para moverse por el portal sin el mouse. No funcionan mientras escribes en un campo.</p>
          </div>
          <button type="button" className={d.close} onClick={onClose} aria-label="Cerrar">
            <XI size={16} />
          </button>
        </div>
        <dl className={d.keys}>
          <div className={d.keyRow}>
            <dt>Buscar o pegar un código</dt>
            <dd>
              <kbd>Ctrl</kbd>
              <kbd>K</kbd>
            </dd>
          </div>
          <div className={d.keyRow}>
            <dt>Contraer o abrir el menú</dt>
            <dd>
              <kbd>[</kbd>
            </dd>
          </div>
          {jumps.map((n) => (
            <div key={n.key} className={d.keyRow}>
              <dt>Ir a {n.label}</dt>
              <dd>
                <kbd>G</kbd>
                <kbd>{n.letter!.toUpperCase()}</kbd>
              </dd>
            </div>
          ))}
          <div className={d.keyRow}>
            <dt>Ver esta lista</dt>
            <dd>
              <kbd>?</kbd>
            </dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
