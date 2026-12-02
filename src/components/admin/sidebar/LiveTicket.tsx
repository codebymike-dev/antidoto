"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { refreshLive } from "@/lib/sidebar-actions";
import type { LiveSummary } from "@/lib/sidebar-types";
import { UsersI } from "./icons";
import s from "./sidebar.module.css";

const POLL_MS = 15_000;

/**
 * La sala en vivo del menú, al día: arranca con lo que trajo el layout y cada 15 s (solo con la
 * pestaña a la vista) pregunta de nuevo cuántos jugadores van y en qué pregunta está.
 */
export function useLive(initial: LiveSummary | null): LiveSummary | null {
  const [live, setLive] = useState(initial);
  // Al navegar, el layout trae datos frescos: mandan sobre los del último sondeo.
  const [seen, setSeen] = useState(initial);
  if (seen !== initial) {
    setSeen(initial);
    setLive(initial);
  }

  useEffect(() => {
    let alive = true;
    const tick = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const next = await refreshLive();
        if (alive) setLive(next);
      } catch {
        // Sin red o sesión vencida: se deja lo último que se supo.
      }
    };
    const id = window.setInterval(tick, POLL_MS);
    const onVisible = () => void tick();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  return live;
}

export function liveStage(live: LiveSummary): string {
  if (live.position === null) return "En la sala de espera";
  return `Pregunta ${live.position} de ${live.total}`;
}

/** El PIN en fichas, partido en dos grupos de tres como se dicta en voz alta. */
export function PinFlaps({ value, big = false, label }: { value: string; big?: boolean; label?: string }) {
  const half = Math.ceil(value.length / 2);
  return (
    <span className={s.flaps} role="img" aria-label={label ?? `PIN ${value}`}>
      {value.split("").map((d, i) => (
        <span key={i} aria-hidden className={`${s.flap} ${big ? s.flapBig : ""} ${i === half && value.length === 6 ? s.flapGap : ""}`}>
          {d}
        </span>
      ))}
    </span>
  );
}

export function LiveTicket({ live }: { live: LiveSummary }) {
  const href = `/admin/vivo/${live.matchId}`;
  return (
    <section className={s.ticket} aria-label="Sala en vivo">
      <div className={s.ticketTop}>
        <div className={s.ticketRow}>
          <span className={s.live}>
            <span className={s.dot} aria-hidden />
            En vivo ahora
          </span>
          <span className={s.ticketMeta}>{liveStage(live)}</span>
        </div>
        <div className={s.ticketTitle} title={live.title}>
          {live.title}
        </div>
        {live.company && <div className={s.ticketMeta}>{live.company}</div>}
      </div>
      <div className={s.perf} aria-hidden />
      <div className={s.ticketBottom}>
        <div className={s.ticketRow}>
          <PinFlaps value={live.pin} />
          <span className={s.players} title="Jugadores en la sala">
            <UsersI />
            {live.players}
          </span>
        </div>
        <div className={s.ticketBtns}>
          <Link href={href} className={s.btnLight}>
            Ver sala
          </Link>
          {/* La pantalla de la sala es la del proyector: se abre aparte para llevarla a esa pantalla. */}
          <a href={href} target="_blank" rel="noopener" className={s.btnGhost}>
            Proyectar
          </a>
        </div>
      </div>
    </section>
  );
}

export function LiveRail({ live }: { live: LiveSummary }) {
  return (
    <Link
      href={`/admin/vivo/${live.matchId}`}
      className={`${s.railLive} ${s.hasTip}`}
      aria-label={`Sala en vivo: ${live.title}, PIN ${live.pin}, ${live.players} jugadores`}
    >
      <span className={s.dot} aria-hidden />
      <span className={s.railPin}>{live.pin.slice(0, 3)}</span>
      <span className={s.railPin}>{live.pin.slice(3)}</span>
      <span style={{ fontSize: 11, color: "#93AAB4" }}>{live.players}</span>
      <span className={s.tip}>
        {live.title} <em>{liveStage(live)}</em>
      </span>
    </Link>
  );
}
