"use client";

import { useEffect, useRef, useState } from "react";
import QrCode from "@/components/live/QrCode";
import type { CompanySidebar, FeaturedActivity } from "@/lib/sidebar-types";
import { CopyI, QrI, XI } from "./icons";
import { PinFlaps } from "./LiveTicket";
import s from "./sidebar.module.css";
import d from "./dialogs.module.css";

/** El mensaje listo para el chat del equipo: el mismo que arma "Compartir" en la página de la empresa. */
export function shareMessage(f: FeaturedActivity, company: string): string {
  return (
    `Hola. Ya está abierta la actividad "${f.title}" de ${company}. Entra desde tu celular con este enlace: ${f.joinUrl}\n` +
    `Si no abre, ve a ${f.host} y escribe el código ${f.code}.`
  );
}

function useCopy() {
  const [copied, setCopied] = useState<string | null>(null);
  async function copy(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      window.setTimeout(() => setCopied((c) => (c === key ? null : c)), 2500);
    } catch {
      setCopied("failed");
    }
  }
  return { copied, copy };
}

/** Avance de la gente en la actividad que se está repartiendo. */
export function ProgressCard({ data }: { data: CompanySidebar }) {
  const f = data.featured;
  if (!f) return null;
  const pct = f.participantes > 0 ? Math.round((f.completaron / f.participantes) * 100) : 0;
  const r = 26;
  const len = 2 * Math.PI * r;
  return (
    <a href={`/admin/empresas/${data.companyId}/actividades/${f.missionId}`} className={s.progress} aria-label={`Avance: ${pct} por ciento`}>
      <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden style={{ flex: "none" }}>
        <circle cx="32" cy="32" r={r} fill="none" stroke="rgba(255,255,255,.1)" strokeWidth="7" />
        <circle
          cx="32"
          cy="32"
          r={r}
          fill="none"
          stroke="#3BC8F3"
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={`${(len * pct) / 100} ${len}`}
          transform="rotate(-90 32 32)"
        />
        <text x="32" y="37" textAnchor="middle" fill="#fff" style={{ font: "400 16px 'Cal Sans', sans-serif" }}>
          {pct}%
        </text>
      </svg>
      <span className={s.progressText}>
        <b>
          {f.completaron} de {f.participantes} {f.participantes === 1 ? "persona" : "personas"}
        </b>
        <span>terminaron {f.title}</span>
        {f.daysLeft !== null && (
          <span className={s.closing}>
            {f.daysLeft === 0 ? "Cierra hoy" : f.daysLeft === 1 ? "Cierra mañana" : `Cierra en ${f.daysLeft} días`}
          </span>
        )}
      </span>
    </a>
  );
}

/** El código para la gente, con copiar, WhatsApp y QR a la mano. */
export function CodeCard({ data, onQr }: { data: CompanySidebar; onQr: () => void }) {
  const f = data.featured;
  const { copied, copy } = useCopy();
  if (!f) return null;
  return (
    <section className={s.share} aria-label="Código para tu gente">
      <span className={s.shareLabel}>Código para tu gente</span>
      {f.code.length <= 6 ? (
        <PinFlaps value={f.code} big label={`Código ${f.code}`} />
      ) : (
        <span style={{ font: "400 18px 'Cal Sans', sans-serif", color: "#80DCFF", letterSpacing: ".06em", overflowWrap: "anywhere" }}>{f.code}</span>
      )}
      <div className={s.ticketBtns} aria-live="polite">
        <button type="button" className={s.btnLight} onClick={() => copy("link", f.joinUrl)} title="Copia el enlace que entra con el código puesto">
          <CopyI />
          {copied === "link" ? "¡Copiado!" : "Copiar"}
        </button>
        <a
          href={`https://wa.me/?text=${encodeURIComponent(shareMessage(f, data.companyName))}`}
          target="_blank"
          rel="noopener noreferrer"
          className={s.btnGhost}
        >
          WhatsApp
        </a>
        <button type="button" className={`${s.btnGhost} ${s.btnSquare}`} onClick={onQr} aria-label="Ver código QR">
          <QrI />
        </button>
      </div>
      {copied === "failed" && <span className={s.shareLabel}>No se pudo copiar: ábrelo con el QR y cópialo a mano.</span>}
    </section>
  );
}

/** Ventana con el QR grande, el enlace y el mensaje: para proyectarlo o mandarlo. */
export function ShareDialog({ data, onClose }: { data: CompanySidebar; onClose: () => void }) {
  const f = data.featured!;
  const { copied, copy } = useCopy();
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    box.current?.querySelector<HTMLElement>("button")?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className={d.backdrop} onClick={onClose}>
      <div ref={box} className={`${d.dialog} ${d.narrow}`} role="dialog" aria-modal="true" aria-labelledby="share-title" onClick={(e) => e.stopPropagation()}>
        <div className={d.head}>
          <div>
            <h2 id="share-title" className={d.title}>
              Comparte {f.title}
            </h2>
            <p className={d.intro}>Quien escanee el QR entra con el código ya puesto y solo escribe su nombre.</p>
          </div>
          <button type="button" className={d.close} onClick={onClose} aria-label="Cerrar">
            <XI size={16} />
          </button>
        </div>
        <div className={d.qr}>
          <QrCode value={f.joinUrl} size={200} label={`Código QR para entrar con el código ${f.code}`} />
          <span className={d.code}>{f.code}</span>
          <span className={d.muted}>o en {f.host}</span>
        </div>
        <div className={d.actions} aria-live="polite">
          <button type="button" className={d.btn} onClick={() => copy("link", f.joinUrl)}>
            {copied === "link" ? "¡Enlace copiado!" : "Copiar enlace"}
          </button>
          <button type="button" className={d.btn} onClick={() => copy("msg", shareMessage(f, data.companyName))}>
            {copied === "msg" ? "¡Mensaje copiado!" : "Copiar mensaje"}
          </button>
          <a
            className={`${d.btn} ${d.btnPrimary}`}
            href={`https://wa.me/?text=${encodeURIComponent(shareMessage(f, data.companyName))}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            Enviar por WhatsApp
          </a>
        </div>
        {copied === "failed" && <p className={d.muted}>No se pudo copiar solo: selecciona el enlace y cópialo a mano.</p>}
      </div>
    </div>
  );
}
