"use client";

import { useEffect, useRef, useState } from "react";
import type { BrickSimStatus } from "@/lib/sandbox/sandbox";
import { CROWDS, type Arrival, type CrowdKind } from "@/lib/sandbox/crowd";

const TICK_MS = 1200;
const DEMO = "#E8A33D";

interface Props {
  sessionId: number;
  initial: { bots: number; crowd: CrowdKind; arrival: Arrival };
}

/** Modo demo en el proyector de ladrillos: mueve a los constructores simulados mientras esté abierto. */
export default function BrickSimPanel({ sessionId, initial }: Props) {
  const [sim, setSim] = useState<BrickSimStatus>({ ...initial, joined: 0, paused: false, status: "lobby" });
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);

  async function call(action: "tick" | "pause" | "resume" | "add") {
    if (action === "tick" && inFlight.current) return;
    inFlight.current = true;
    try {
      const res = await fetch(`/api/demo/equipos/${sessionId}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action, n: 5 }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        if (action !== "tick") setError(data?.error ?? "No se pudo.");
        return;
      }
      setError(null);
      setSim(data as BrickSimStatus);
    } catch {
      // Sin conexión: el siguiente paso lo reintenta.
    } finally {
      inFlight.current = false;
    }
  }

  const running = !sim.paused;
  useEffect(() => {
    if (!running) return;
    const first = setTimeout(() => void call("tick"), 0);
    const id = setInterval(() => void call("tick"), TICK_MS);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, sessionId]);

  const btn = { height: 30, padding: "0 10px", borderRadius: 99, border: "0", background: "#fff", boxShadow: "inset 0 0 0 1.5px #E5C48F", font: "inherit", fontSize: 12, fontWeight: 600, color: "#5E3D0B", cursor: "pointer" } as const;
  // Píldora en el centro de la barra superior: ahí no tapa nada en ninguna fase de la sala.
  return (
    <aside
      aria-label="Simulación del modo demo"
      title={sim.status === "lobby" ? "Cuando estén todos, toca ¡A construir!" : undefined}
      style={{ position: "absolute", top: 19, left: "50%", transform: "translateX(-50%)", zIndex: 3, height: 38, padding: "0 4px 0 14px", borderRadius: 99, background: "#FDF1DE", display: "flex", alignItems: "center", gap: 8, fontSize: 12.5, color: "#5E3D0B", whiteSpace: "nowrap" }}
    >
      <span aria-hidden style={{ width: 8, height: 8, borderRadius: 99, background: DEMO, boxShadow: running ? "0 0 0 4px rgba(232,163,61,0.25)" : "none" }} />
      <a href="/admin/demo" style={{ color: "inherit", fontWeight: 700, textDecoration: "none" }}>
        Modo demo
      </a>
      <span style={{ fontVariantNumeric: "tabular-nums" }}>
        {sim.joined}/{sim.bots} · {CROWDS[sim.crowd].label.replace("Grupo ", "")}
      </span>
      <button type="button" style={btn} onClick={() => void call(sim.paused ? "resume" : "pause")}>
        {sim.paused ? "Reanudar" : "Pausar"}
      </button>
      {sim.status !== "finished" && (
        <button type="button" style={{ ...btn, opacity: sim.bots >= 100 ? 0.5 : 1 }} disabled={sim.bots >= 100} onClick={() => void call("add")}>
          ＋5
        </button>
      )}
      {error && (
        <span role="alert" style={{ color: "#C0392B", fontSize: 12, paddingRight: 8 }}>
          {error}
        </span>
      )}
    </aside>
  );
}
