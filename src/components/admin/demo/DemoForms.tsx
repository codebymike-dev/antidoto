"use client";

import { useActionState, useState, type CSSProperties } from "react";
import { startActivityDemo, startBricksDemo, startLiveDemo, type DemoState } from "@/lib/sandbox-actions";
import { ARRIVALS, CROWDS, type Arrival, type CrowdKind } from "@/lib/sandbox/crowd";
import { colors } from "@/lib/theme";
import { fieldLabel, filledButton } from "@/lib/styles";

const select: CSSProperties = {
  height: 46,
  borderRadius: 12,
  border: `1.5px solid ${colors.border}`,
  padding: "0 12px",
  fontSize: 15,
  background: "#fff",
  color: colors.ink,
  width: "100%",
};

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <fieldset style={{ border: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 8, minWidth: 0 }}>
      <legend style={{ ...fieldLabel, padding: 0, marginBottom: 8 }}>{label}</legend>
      {children}
    </fieldset>
  );
}

/** Opciones como tarjetas: el texto de ayuda dice qué se va a ver, no solo el nombre. */
function Choices<K extends string>({
  name,
  options,
  value,
  onChange,
}: {
  name: string;
  options: { key: K; label: string; hint?: string }[];
  value: K;
  onChange: (k: K) => void;
}) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 8 }}>
      {options.map((o) => {
        const on = o.key === value;
        return (
          <label
            key={o.key}
            style={{
              position: "relative",
              display: "flex",
              flexDirection: "column",
              gap: 3,
              padding: "10px 12px",
              borderRadius: 12,
              cursor: "pointer",
              background: on ? colors.accentTint : "#fff",
              boxShadow: on ? `inset 0 0 0 1.5px ${colors.accent}` : `inset 0 0 0 1.5px ${colors.border}`,
              transition: "background 0.15s, box-shadow 0.15s",
            }}
          >
            <input type="radio" name={name} value={o.key} checked={on} onChange={() => onChange(o.key)} style={{ position: "absolute", opacity: 0, pointerEvents: "none" }} />
            <span style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 13.5, fontWeight: 700, color: on ? colors.accentDark : colors.ink }}>
              <span
                aria-hidden
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 99,
                  background: on ? colors.accent : colors.border,
                  flexShrink: 0,
                }}
              />
              {o.label}
            </span>
            {o.hint && <span style={{ fontSize: 12, lineHeight: 1.4, color: colors.muted }}>{o.hint}</span>}
          </label>
        );
      })}
    </div>
  );
}

function PeopleSlider({ name, max, value, onChange }: { name: string; max: number; value: number; onChange: (n: number) => void }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
      <input
        type="range"
        min={1}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-label="Cuántas personas"
        style={{ flex: 1, accentColor: colors.accent }}
      />
      <input
        type="number"
        name={name}
        min={1}
        max={max}
        value={value}
        onChange={(e) => onChange(Math.max(1, Math.min(max, Number(e.target.value) || 1)))}
        aria-label="Número de personas"
        style={{ ...select, width: 84, textAlign: "center", fontWeight: 700 }}
      />
    </div>
  );
}

function ErrorLine({ state }: { state: DemoState }) {
  if (!state?.error) return null;
  return (
    <p role="alert" style={{ margin: 0, fontSize: 13.5, color: colors.danger, background: "#FCE4E1", padding: "10px 14px", borderRadius: 10 }}>
      {state.error}
    </p>
  );
}

const crowdOptions = (Object.keys(CROWDS) as CrowdKind[]).map((key) => ({ key, label: CROWDS[key].label, hint: CROWDS[key].hint }));

export function LiveDemoForm({ games, maxPlayers }: { games: { id: number; title: string; questions: number }[]; maxPlayers: number }) {
  const [state, action, pending] = useActionState<DemoState, FormData>(startLiveDemo, null);
  const [bots, setBots] = useState(30);
  const [crowd, setCrowd] = useState<CrowdKind>("mixto");
  const [arrival, setArrival] = useState<Arrival>("goteo");

  if (!games.length) {
    return <p style={{ margin: 0, fontSize: 14, color: colors.muted }}>Todavía no hay juegos con preguntas. Crea uno en Juegos en vivo.</p>;
  }
  return (
    <form action={action} style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <Field label="Juego">
        <select name="gameId" required defaultValue={games[0].id} style={select}>
          {games.map((g) => (
            <option key={g.id} value={g.id}>
              {g.title} · {g.questions} {g.questions === 1 ? "pregunta" : "preguntas"}
            </option>
          ))}
        </select>
      </Field>
      <Field label={`Personas simuladas (máximo ${maxPlayers})`}>
        <PeopleSlider name="bots" max={maxPlayers} value={bots} onChange={setBots} />
      </Field>
      <Field label="Cómo es el grupo">
        <Choices name="crowd" options={crowdOptions} value={crowd} onChange={setCrowd} />
      </Field>
      <Field label="Cómo llegan">
        <Choices
          name="arrival"
          options={(Object.keys(ARRIVALS) as Arrival[]).map((key) => ({ key, label: ARRIVALS[key].label, hint: ARRIVALS[key].hint }))}
          value={arrival}
          onChange={setArrival}
        />
      </Field>
      <ErrorLine state={state} />
      <div>
        <button type="submit" disabled={pending} className="btn-filled" style={{ ...filledButton, opacity: pending ? 0.7 : 1 }}>
          {pending ? "Abriendo…" : "Abrir partida de prueba ›"}
        </button>
        <p style={{ margin: "10px 0 0", fontSize: 12.5, color: colors.muted, lineHeight: 1.5 }}>
          Se abre la pantalla del proyector. Tú manejas la partida como siempre y las personas simuladas entran y
          responden solas. También puedes entrar con tu celular usando el PIN.
        </p>
      </div>
    </form>
  );
}

const MINUTES: { key: string; label: string; hint: string }[] = [
  { key: "0", label: "Al instante", hint: "Todo listo de una vez, con entradas repartidas en la última semana." },
  { key: "2", label: "En 2 minutos", hint: "Para ver los números moverse mientras miras." },
  { key: "5", label: "En 5 minutos", hint: "Ritmo de una sesión corta." },
  { key: "15", label: "En 15 minutos", hint: "Ritmo de una jornada real, comprimido." },
];

export function ActivityDemoForm({ activities, maxPeople }: { activities: { key: string; name: string; risks: number }[]; maxPeople: number }) {
  const [state, action, pending] = useActionState<DemoState, FormData>(startActivityDemo, null);
  const [people, setPeople] = useState(60);
  const [crowd, setCrowd] = useState<CrowdKind>("mixto");
  const [minutes, setMinutes] = useState("2");

  return (
    <form action={action} style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <Field label="Actividad">
        <select name="experience" required defaultValue={activities[0]?.key} style={select}>
          {activities.map((a) => (
            <option key={a.key} value={a.key}>
              {a.name} · {a.risks} riesgos
            </option>
          ))}
        </select>
      </Field>
      <Field label={`Participantes simulados (máximo ${maxPeople})`}>
        <PeopleSlider name="people" max={maxPeople} value={people} onChange={setPeople} />
      </Field>
      <Field label="Cómo es el grupo">
        <Choices name="crowd" options={crowdOptions} value={crowd} onChange={setCrowd} />
      </Field>
      <Field label="En cuánto tiempo">
        <Choices name="minutes" options={MINUTES} value={minutes} onChange={setMinutes} />
      </Field>
      <Field label="Ficha del participante">
        <div style={{ display: "flex", gap: 18, flexWrap: "wrap", fontSize: 14, color: colors.inkSoft }}>
          <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer" }}>
            <input type="checkbox" name="askCargo" defaultChecked style={{ accentColor: colors.accent, width: 16, height: 16 }} />
            Pedir cargo
          </label>
          <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer" }}>
            <input type="checkbox" name="askPlace" defaultChecked style={{ accentColor: colors.accent, width: 16, height: 16 }} />
            Pedir departamento y municipio
          </label>
        </div>
      </Field>
      <ErrorLine state={state} />
      <div>
        <button type="submit" disabled={pending} className="btn-filled" style={{ ...filledButton, opacity: pending ? 0.7 : 1 }}>
          {pending ? "Creando…" : "Crear actividad de prueba ›"}
        </button>
        <p style={{ margin: "10px 0 0", fontSize: 12.5, color: colors.muted, lineHeight: 1.5 }}>
          Se crea un código de prueba. Los resultados, el informe PDF y los certificados se ven igual que los de una
          empresa real, y tú también puedes jugarla con ese código.
        </p>
      </div>
    </form>
  );
}

export interface BrickModeOption {
  key: string;
  title: string;
  description: string;
  sizes: number[];
  times: number[];
  acceptsKit: boolean;
}

const minutesText = (s: number) => (s % 60 === 0 ? `${s / 60} min` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")} min`);

export function BricksDemoForm({
  modes,
  kits,
  maxPlayers,
}: {
  modes: BrickModeOption[];
  kits: { key: string; name: string; maxPeople: number }[];
  maxPlayers: number;
}) {
  const [state, action, pending] = useActionState<DemoState, FormData>(startBricksDemo, null);
  const [modeKey, setModeKey] = useState(modes[0]?.key ?? "");
  const mode = modes.find((m) => m.key === modeKey) ?? modes[0];
  const [size, setSize] = useState(mode?.sizes[0] ?? 4);
  const [time, setTime] = useState(mode?.times[0] ?? 180);
  const [kit, setKit] = useState("");
  const [bots, setBots] = useState(16);
  const [crowd, setCrowd] = useState<CrowdKind>("mixto");
  const [arrival, setArrival] = useState<Arrival>("goteo");
  if (!mode) return null;

  const teamSize = mode.sizes.includes(size) ? size : mode.sizes[0];
  const timeLimit = mode.times.includes(time) ? time : mode.times[0];
  const usableKits = mode.acceptsKit ? kits.filter((k) => k.maxPeople >= teamSize) : [];
  const kitValue = usableKits.some((k) => k.key === kit) ? kit : "";
  const teams = Math.ceil(bots / teamSize);

  return (
    <form action={action} style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <Field label="Modo">
        <Choices
          name="mode"
          options={modes.map((m) => ({ key: m.key, label: m.title }))}
          value={mode.key}
          onChange={(k) => setModeKey(k)}
        />
        <span style={{ fontSize: 12.5, color: colors.muted, lineHeight: 1.45 }}>{mode.description}</span>
      </Field>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 14 }}>
        <Field label="Personas por equipo">
          <select name="teamSize" value={teamSize} onChange={(e) => setSize(Number(e.target.value))} style={select}>
            {[...mode.sizes].sort((a, b) => a - b).map((n) => (
              <option key={n} value={n}>
                {n} personas
              </option>
            ))}
          </select>
        </Field>
        <Field label="Duración">
          <select name="timeLimit" value={timeLimit} onChange={(e) => setTime(Number(e.target.value))} style={select}>
            {[...mode.times].sort((a, b) => a - b).map((s) => (
              <option key={s} value={s}>
                {minutesText(s)}
              </option>
            ))}
          </select>
        </Field>
        {usableKits.length > 0 && (
          <Field label="Piezas">
            <select name="kit" value={kitValue} onChange={(e) => setKit(e.target.value)} style={select}>
              <option value="">Todas las piezas</option>
              {usableKits.map((k) => (
                <option key={k.key} value={k.key}>
                  Kit {k.name}
                </option>
              ))}
            </select>
          </Field>
        )}
      </div>
      <Field label={`Personas simuladas (máximo ${maxPlayers})`}>
        <PeopleSlider name="bots" max={maxPlayers} value={bots} onChange={setBots} />
        <span style={{ fontSize: 12.5, color: colors.muted }}>
          Quedan {teams} {teams === 1 ? "equipo" : "equipos"} de {teamSize}.
        </span>
      </Field>
      <Field label="Cómo es el grupo">
        <Choices name="crowd" options={crowdOptions} value={crowd} onChange={setCrowd} />
      </Field>
      <Field label="Cómo llegan">
        <Choices
          name="arrival"
          options={(Object.keys(ARRIVALS) as Arrival[]).map((key) => ({ key, label: ARRIVALS[key].label, hint: ARRIVALS[key].hint }))}
          value={arrival}
          onChange={setArrival}
        />
      </Field>
      <ErrorLine state={state} />
      <div>
        <button type="submit" disabled={pending} className="btn-filled" style={{ ...filledButton, opacity: pending ? 0.7 : 1 }}>
          {pending ? "Abriendo…" : "Abrir sala de prueba ›"}
        </button>
        <p style={{ margin: "10px 0 0", fontSize: 12.5, color: colors.muted, lineHeight: 1.5 }}>
          Se abre la pantalla del proyector. Cuando hayan entrado, tocas ¡A construir! y los equipos arman sus obras en vivo. Al
          terminar escriben qué construyeron y votan en la galería. También puedes entrar con tu celular usando el PIN.
        </p>
      </div>
    </form>
  );
}
