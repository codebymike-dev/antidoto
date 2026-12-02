"use client";

import { useEffect, useRef, useState } from "react";
import type { LiveSimStatus } from "@/lib/sandbox/sandbox";
import { ARRIVALS, CROWDS, type Arrival, type CrowdKind } from "@/lib/sandbox/crowd";
import { game, liveGhostButton } from "../game-theme";

const TICK_MS = 900;
const DEMO = "#E8A33D";

interface Props {
  matchId: number;
  initial: { bots: number; crowd: CrowdKind; arrival: Arrival };
  finished: boolean;
}

/**
 * Modo demo en la pantalla del proyector: mueve a las personas simuladas (entran y
 * responden) pidiendo un paso al servidor cada segundo, y deja pausarlas o sumar más.
 * Se ve siempre, para que nadie confunda una partida de prueba con una real.
 */
export default function SimPanel({ matchId, initial, finished }: Props) {
  const [sim, setSim] = useState<LiveSimStatus>({ ...initial, joined: 0, paused: false, finished });
  const [open, setOpen] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);

  async function call(action: "tick" | "pause" | "resume" | "add", n?: number) {
    if (action === "tick" && inFlight.current) return;
    inFlight.current = true;
    try {
      const res = await fetch(`/api/demo/vivo/${matchId}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action, n }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        if (action !== "tick") setError(data?.error ?? "No se pudo.");
        return;
      }
      setError(null);
      setSim(data as LiveSimStatus);
    } catch {
      // Sin conexión: el siguiente paso lo reintenta.
    } finally {
      inFlight.current = false;
    }
  }

  const running = !finished && !sim.finished && !sim.paused;
  useEffect(() => {
    if (!running) return;
    const first = setTimeout(() => void call("tick"), 0);
    const id = setInterval(() => void call("tick"), TICK_MS);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, matchId]);

  const dot = (
    <span
      aria-hidden
      style={{
        width: 9,
        height: 9,
        borderRadius: 99,
        background: DEMO,
        boxShadow: running ? "0 0 0 4px rgba(232,163,61,0.25)" : "none",
        flexShrink: 0,
      }}
    />
  );

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="btn-live"
        style={{ ...liveGhostButton, position: "absolute", top: 14, left: 14, zIndex: 15, height: 34, fontSize: 12.5, padding: "0 12px", display: "flex", alignItems: "center", gap: 8 }}
      >
        {dot} Modo demo · {sim.joined}/{sim.bots}
      </button>
    );
  }

  return (
    <aside
      aria-label="Simulación del modo demo"
      style={{
        position: "absolute",
        top: 14,
        left: 14,
        zIndex: 15,
        width: 270,
        padding: "14px 16px",
        borderRadius: 16,
        background: "rgba(15,24,29,0.92)",
        border: `1px solid ${game.border}`,
        backdropFilter: "blur(6px)",
        display: "flex",
        flexDirection: "column",
        gap: 10,
        fontSize: 13,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <span style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 700, letterSpacing: 0.6, textTransform: "uppercase", fontSize: 11.5, color: DEMO }}>
          {dot} Modo demo
        </span>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Minimizar"
          style={{ background: "none", border: "none", color: game.muted, cursor: "pointer", padding: 4, display: "flex" }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
        </button>
      </div>
      <div>
        <div style={{ fontSize: 22, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
          {sim.joined}
          <span style={{ color: game.muted, fontSize: 15, fontWeight: 600 }}> / {sim.bots} personas simuladas</span>
        </div>
        <div style={{ color: game.muted, marginTop: 2 }}>
          {CROWDS[sim.crowd].label} · {ARRIVALS[sim.arrival].label.toLowerCase()}
        </div>
      </div>
      {!sim.finished && !finished && (
        <div style={{ display: "flex", gap: 6 }}>
          <button
            type="button"
            className="btn-live"
            onClick={() => void call(sim.paused ? "resume" : "pause")}
            style={{ ...liveGhostButton, height: 32, fontSize: 12.5, padding: "0 12px", flex: 1 }}
          >
            {sim.paused ? "Reanudar" : "Pausar"}
          </button>
          <button
            type="button"
            className="btn-live"
            disabled={sim.bots >= 100}
            onClick={() => void call("add", 10)}
            style={{ ...liveGhostButton, height: 32, fontSize: 12.5, padding: "0 12px", flex: 1, opacity: sim.bots >= 100 ? 0.5 : 1 }}
          >
            ＋10 personas
          </button>
        </div>
      )}
      {sim.paused && <p style={{ margin: 0, color: game.muted, fontSize: 12 }}>En pausa: nadie entra ni responde hasta reanudar.</p>}
      {error && (
        <p role="alert" style={{ margin: 0, color: game.danger, fontSize: 12 }}>
          {error}
        </p>
      )}
      <a href="/admin/demo" style={{ color: game.muted, fontSize: 12, textDecoration: "underline" }}>
        Volver al modo demo
      </a>
    </aside>
  );
}
