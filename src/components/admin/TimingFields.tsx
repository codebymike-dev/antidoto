"use client";

// Tiempo para construir y para exponer de un reto de construcción (fase 9). Lo usan el formulario
// de asignar y las opciones de cada código: los nombres de los campos son los que leen
// assignActivity y setCodeTiming.

import { useId, useState } from "react";
import { colors } from "@/lib/theme";
import { BUILD_TIME, EXPO_TIME } from "@/lib/bricks/expo";

interface Props {
  /** Segundos para construir; null = sin reloj. */
  build: number | null;
  expo: number;
  /** Más apretado dentro del menú de opciones del código. */
  compact?: boolean;
}

export default function TimingFields({ build, expo, compact = false }: Props) {
  const id = useId();
  const [noClock, setNoClock] = useState(build === null);
  const input: React.CSSProperties = {
    height: compact ? 40 : 46,
    width: compact ? 96 : 120,
    borderRadius: compact ? 10 : 12,
    border: `1.5px solid ${colors.border}`,
    padding: "0 12px",
    fontSize: compact ? 13.5 : 15,
    fontVariantNumeric: "tabular-nums",
  };
  const label: React.CSSProperties = { fontSize: compact ? 12 : 13, fontWeight: 600, color: compact ? colors.accentDark : colors.ink };
  const hint: React.CSSProperties = { fontSize: compact ? 11.5 : 12.5, color: colors.muted, lineHeight: 1.4 };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: compact ? 10 : 14 }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <label htmlFor={`${id}-build`} style={label}>
          Tiempo para construir
        </label>
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <input
              id={`${id}-build`}
              name="buildMinutes"
              type="number"
              inputMode="decimal"
              step={0.5}
              min={BUILD_TIME.min / 60}
              max={BUILD_TIME.max / 60}
              defaultValue={build === null ? "" : build / 60}
              disabled={noClock}
              required={!noClock}
              style={{ ...input, opacity: noClock ? 0.5 : 1 }}
            />
            <span style={{ fontSize: 13.5, color: colors.inkSoft }}>minutos</span>
          </span>
          <label style={{ display: "inline-flex", alignItems: "center", gap: 7, fontSize: 13.5, color: colors.inkSoft, cursor: "pointer" }}>
            <input type="checkbox" name="noClock" checked={noClock} onChange={(e) => setNoClock(e.target.checked)} style={{ width: 17, height: 17, accentColor: colors.accent }} />
            Sin reloj
          </label>
        </div>
        <span style={hint}>Corre desde que cada persona empieza. Si lo cambias en plena actividad, los celulares se enteran en unos segundos.</span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <label htmlFor={`${id}-expo`} style={label}>
          Tiempo para exponer cada obra
        </label>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
          <input
            id={`${id}-expo`}
            name="expoSeconds"
            type="number"
            inputMode="numeric"
            step={5}
            min={EXPO_TIME.min}
            max={EXPO_TIME.max}
            defaultValue={expo}
            required
            style={input}
          />
          <span style={{ fontSize: 13.5, color: colors.inkSoft }}>segundos</span>
        </span>
        <span style={hint}>En la pantalla de exposición, la obra de cada persona queda destacada este tiempo. Allí también se puede ajustar.</span>
      </div>
    </div>
  );
}
