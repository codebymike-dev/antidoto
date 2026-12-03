"use client";

// Botón de ayuda (?) junto al título de cada pantalla del portal (pedido del 2026-12-03). Abre la
// guía paso a paso mostrando primero los recorridos que pasan por esa pantalla; antes la guía solo
// se abría desde el final del menú lateral y casi nadie la encontraba.

import { usePathname } from "next/navigation";
import { guidePanelStore } from "./guide-store";
import styles from "./guide.module.css";

export default function GuideHelp({ label = "Ayuda con esta pantalla" }: { label?: string }) {
  const pathname = usePathname();
  return (
    <button
      type="button"
      className={styles.help}
      onClick={() => guidePanelStore.open(pathname)}
      aria-haspopup="dialog"
      aria-label={label}
    >
      <span aria-hidden>?</span>
      <span className={styles.helpTip} aria-hidden>
        {label}
      </span>
    </button>
  );
}
