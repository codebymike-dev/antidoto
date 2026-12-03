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

  const btn = { minHeight: 34, padding: "0 12px", borderRadius: 10, border: "0", background: "#fff", boxShadow: "inset 0 0 0 1.5px #D5DEE3", font: "inherit", fontSize: 12.5, fontWeight: 600, cursor: "pointer", flex: 1 } as const;
  return (
    <aside
      aria-label="Simulación del modo demo"
      style={{ position: "absolute", left: 16, bottom: 16, zIndex: 5, width: 250, padding: "12px 14px", borderRadius: 14, background: "#fff", boxShadow: "0 6px 24px rgba(15,24,29,0.14)", display: "flex", flexDirection: "column", gap: 8, fontSize: 13, color: "#0F181D" }}
    >
      <span style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 700, letterSpacing: 0.6, textTransform: "uppercase", fontSize: 11, color: "#8A5A12" }}>
        <span aria-hidden style={{ width: 8, height: 8, borderRadius: 99, background: DEMO }} /> Modo demo
      </span>
      <div style={{ fontSize: 20, fontWeight: 700 }}>
        {sim.joined}
        <span style={{ fontSize: 13, fontWeight: 600, color: "#5B7280" }}> / {sim.bots} simuladas · {CROWDS[sim.crowd].label.toLowerCase()}</span>
      </div>
      {sim.status === "lobby" && sim.joined > 0 && <p style={{ margin: 0, fontSize: 12, color: "#5B7280" }}>Cuando estén todos, toca Empezar.</p>}
      <div style={{ display: "flex", gap: 6 }}>
        <button type="button" style={btn} onClick={() => void call(sim.paused ? "resume" : "pause")}>
          {sim.paused ? "Reanudar" : "Pausar"}
        </button>
        {sim.status !== "finished" && (
          <button type="button" style={btn} disabled={sim.bots >= 100} onClick={() => void call("add")}>
            ＋5 personas
          </button>
        )}
      </div>
      {error && <p role="alert" style={{ margin: 0, color: "#C0392B", fontSize: 12 }}>{error}</p>}
      <a href="/admin/demo" style={{ color: "#5B7280", fontSize: 12, textDecoration: "underline" }}>Volver al modo demo</a>
    </aside>
  );
}
