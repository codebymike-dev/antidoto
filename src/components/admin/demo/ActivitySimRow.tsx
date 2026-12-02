"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ActivitySimStatus } from "@/lib/sandbox/sandbox";
import { CROWDS, type CrowdKind } from "@/lib/sandbox/crowd";
import { colors } from "@/lib/theme";
import { secondaryButton } from "@/lib/styles";
import CopyCode from "@/components/admin/CopyCode";

interface Props {
  codeId: number;
  code: string;
  title: string;
  resultsHref: string;
  reportHref: string;
  /** null = código de prueba sin simulación (no debería pasar, pero se muestra igual). */
  sim: { people: number; crowd: CrowdKind; durationMs: number; done: boolean; paused: boolean } | null;
  participantes: number;
  completaron: number;
}

const POLL_MS = 2500;

/**
 * Una actividad del modo demo. Mientras su simulación corre, esta fila pide un paso cada
 * pocos segundos: los participantes simulados solo avanzan con la página abierta.
 */
export default function ActivitySimRow({ codeId, code, title, resultsHref, reportHref, sim, participantes, completaron }: Props) {
  const router = useRouter();
  const [status, setStatus] = useState<ActivitySimStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const running = !!sim && !(status?.done ?? sim.done) && !(status?.paused ?? sim.paused);
  const inFlight = useRef(false);

  async function call(action: "tick" | "pause" | "resume") {
    if (inFlight.current && action === "tick") return;
    inFlight.current = true;
    try {
      const res = await fetch(`/api/demo/actividad/${codeId}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (!res.ok) return;
      const next: ActivitySimStatus = await res.json();
      setStatus((prev) => {
        // Al terminar, la página se recarga para que la lista y los enlaces queden al día.
        if (next.done && !prev?.done) router.refresh();
        return next;
      });
    } finally {
      inFlight.current = false;
    }
  }

  useEffect(() => {
    if (!running) return;
    const first = setTimeout(() => void call("tick"), 0);
    const id = setInterval(() => void call("tick"), POLL_MS);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, codeId]);

  const people = status?.people ?? sim?.people ?? participantes;
  const entered = status?.entered ?? participantes;
  const completed = status?.completed ?? completaron;
  const progress = status?.progress ?? (sim?.done ? 1 : 0);
  const paused = status?.paused ?? sim?.paused ?? false;
  const done = status?.done ?? sim?.done ?? true;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12, padding: "16px 0", borderBottom: `1px solid ${colors.accentTint}` }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 3, minWidth: 0 }}>
          <span style={{ fontSize: 15, fontWeight: 700, color: colors.ink }}>{title}</span>
          <span style={{ fontSize: 12.5, color: colors.muted }}>
            {sim ? `${CROWDS[sim.crowd].label} · ${sim.durationMs === 0 ? "al instante" : `en ${Math.round(sim.durationMs / 60_000)} min`}` : "Sin simulación"}
          </span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <CopyCode code={code} />
          <Link href={resultsHref} className="btn-secondary" style={{ ...secondaryButton, height: 36, display: "inline-flex", alignItems: "center" }}>
            Ver resultados
          </Link>
          <Link href={reportHref} target="_blank" className="btn-secondary" style={{ ...secondaryButton, height: 36, display: "inline-flex", alignItems: "center" }}>
            Informe
          </Link>
        </div>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <div
          role="progressbar"
          aria-label="Avance de la simulación"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress * 100)}
          style={{ flex: 1, height: 8, borderRadius: 99, background: colors.accentTint, overflow: "hidden" }}
        >
          <div
            style={{
              width: `${Math.round(progress * 100)}%`,
              height: "100%",
              borderRadius: 99,
              background: done ? colors.accentDark : colors.buttonGradient,
              transition: "width 0.6s ease",
            }}
          />
        </div>
        <span style={{ fontSize: 12.5, color: colors.inkSoft, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
          {entered}/{people} entraron · {completed} terminaron
        </span>
        {sim && !done && (
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await call(paused ? "resume" : "pause");
              setBusy(false);
            }}
            style={{ ...secondaryButton, height: 32, fontSize: 12.5, padding: "0 12px" }}
          >
            {paused ? "Reanudar" : "Pausar"}
          </button>
        )}
      </div>
      {running && (
        <p style={{ margin: 0, fontSize: 12, color: colors.muted }}>
          Avanzando. Deja esta página abierta para verla moverse; si la cierras, al volver se pone al día de una vez.
        </p>
      )}
    </div>
  );
}
