import Link from "next/link";
import { requireSuper } from "@/lib/admin-guard";
import { listGames } from "@/lib/live-games";
import { MAX_PLAYERS } from "@/lib/live-match";
import { experienceActivities } from "@/lib/experiences/catalog";
import { MAX_SIM_PEOPLE, sandboxOverview, type SandboxBrickSession, type SandboxMatch } from "@/lib/sandbox/sandbox";
import { MAX_SESSION_PLAYERS } from "@/lib/brick-session";
import { modeAcceptsKit, TEAM_MODES } from "@/lib/bricks/team";
import { KITS } from "@/lib/bricks/kits";
import { BRICKS_VISIBLE } from "@/lib/bricks/visible";
import { CROWDS } from "@/lib/sandbox/crowd";
import { resetDemo } from "@/lib/sandbox-actions";
import { colors, calSans } from "@/lib/theme";
import { card, secondaryButton } from "@/lib/styles";
import { ActivityDemoForm, BricksDemoForm, LiveDemoForm } from "@/components/admin/demo/DemoForms";
import ActivitySimRow from "@/components/admin/demo/ActivitySimRow";
import ConfirmDeleteButton from "@/components/admin/ConfirmDeleteButton";
import SavedToast from "@/components/admin/SavedToast";

export const dynamic = "force-dynamic";

const DEMO = "#E8A33D";

const STATUS: Record<string, string> = {
  lobby: "Esperando jugadores",
  question: "En juego",
  reveal: "En juego",
  leaderboard: "En juego",
  finished: "Terminada",
};

function SectionTitle({ id, title, children }: { id?: string; title: string; children?: React.ReactNode }) {
  return (
    <div id={id} style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12, flexWrap: "wrap", margin: "0 0 4px" }}>
      <h2 style={{ ...calSans, fontSize: 20, fontWeight: 400, margin: 0, color: colors.ink }}>{title}</h2>
      {children}
    </div>
  );
}

function MatchRow({ m }: { m: SandboxMatch }) {
  const open = m.status !== "finished";
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap", padding: "14px 0", borderBottom: `1px solid ${colors.accentTint}` }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 3, minWidth: 0 }}>
        <span style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 15, fontWeight: 700, color: colors.ink }}>
          <span aria-hidden style={{ width: 8, height: 8, borderRadius: 99, background: open ? DEMO : colors.mutedLight, flexShrink: 0 }} />
          {m.game_title}
        </span>
        <span style={{ fontSize: 12.5, color: colors.muted }}>
          {STATUS[m.status] ?? m.status} · PIN {m.pin} · {m.players} {m.players === 1 ? "jugador" : "jugadores"}
          {m.bots !== null && m.crowd && ` · ${m.bots} simulados, ${CROWDS[m.crowd].label.toLowerCase()}`}
        </span>
      </div>
      <div style={{ display: "flex", gap: 8 }}>
        {open && (
          <Link href={`/admin/vivo/${m.id}`} className="btn-secondary" style={{ ...secondaryButton, height: 36, display: "inline-flex", alignItems: "center" }}>
            Abrir proyector
          </Link>
        )}
        <Link
          href={`/admin/juegos/${m.game_id}/partidas/${m.id}`}
          className="btn-secondary"
          style={{ ...secondaryButton, height: 36, display: "inline-flex", alignItems: "center" }}
        >
          Ver reporte
        </Link>
      </div>
    </div>
  );
}

const ROOM_STATUS: Record<SandboxBrickSession["status"], string> = {
  lobby: "Esperando constructores",
  building: "Construyendo",
  finished: "Terminada",
};

function RoomRow({ r }: { r: SandboxBrickSession }) {
  const open = r.status !== "finished";
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap", padding: "14px 0", borderBottom: `1px solid ${colors.accentTint}` }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 3, minWidth: 0 }}>
        <span style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 15, fontWeight: 700, color: colors.ink }}>
          <span aria-hidden style={{ width: 8, height: 8, borderRadius: 99, background: open ? DEMO : colors.mutedLight, flexShrink: 0 }} />
          {r.title}
        </span>
        <span style={{ fontSize: 12.5, color: colors.muted }}>
          {ROOM_STATUS[r.status]} · PIN {r.pin} · {r.players} {r.players === 1 ? "persona" : "personas"} en {r.teams} {r.teams === 1 ? "equipo" : "equipos"}
          {r.bots !== null && r.crowd && ` · ${r.bots} simuladas, ${CROWDS[r.crowd].label.toLowerCase()}`}
        </span>
      </div>
      <div style={{ display: "flex", gap: 8 }}>
        <Link href={`/admin/equipos/${r.id}`} className="btn-secondary" style={{ ...secondaryButton, height: 36, display: "inline-flex", alignItems: "center" }}>
          {open ? "Abrir proyector" : "Ver galería"}
        </Link>
        {!open && (
          <Link href={`/admin/reporte/equipos/${r.id}`} className="btn-secondary" style={{ ...secondaryButton, height: 36, display: "inline-flex", alignItems: "center" }}>
            Ver reporte
          </Link>
        )}
      </div>
    </div>
  );
}

export default async function DemoPage({ searchParams }: { searchParams: Promise<{ creada?: string; vaciado?: string }> }) {
  const user = await requireSuper();
  const { creada, vaciado } = await searchParams;
  const [games, overview] = await Promise.all([listGames(user, false), sandboxOverview()]);
  const playable = games.filter((g) => Number(g.questions) > 0).map((g) => ({ id: g.id, title: g.title, questions: Number(g.questions) }));
  const activities = experienceActivities().map((a) => ({
    key: a.key,
    name: a.name,
    risks: a.stations.reduce((n, s) => n + s.risks.length, 0),
  }));
  const { companyId, matches, activities: simActivities, rooms } = overview;
  const empty = !matches.length && !simActivities.length && !rooms.length;
  const brickModes = TEAM_MODES.map((m) => ({
    key: m.key,
    title: m.title,
    description: m.description,
    sizes: m.sizes,
    times: m.times,
    acceptsKit: modeAcceptsKit(m),
  }));
  const kits = KITS.map((k) => ({ key: k.key, name: k.name, maxPeople: k.maxPeople }));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div>
          <h1 style={{ ...calSans, fontSize: 28, margin: "0 0 4px 0", color: colors.ink, display: "flex", alignItems: "center", gap: 12 }}>
            Modo demo
            <span
              style={{
                fontFamily: "inherit",
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: 0.8,
                textTransform: "uppercase",
                color: "#8A5A12",
                background: "#FDF1DE",
                padding: "4px 9px",
                borderRadius: 99,
              }}
            >
              Pruebas
            </span>
          </h1>
          <p style={{ fontSize: 14, color: colors.muted, margin: 0, maxWidth: 720, lineHeight: 1.55 }}>
            Abre partidas y actividades con gente simulada para probar, ensayar una presentación o mostrarle a un cliente cómo
            se ve todo con un grupo grande. Todo queda en una empresa de prueba que no aparece en Inicio, Empresas, la
            biblioteca, los juegos ni en los informes reales.
          </p>
        </div>
        {creada && (
          <SavedToast>
            Listo: la actividad de prueba quedó con el código <b>{creada}</b>. Abajo la ves avanzar.
          </SavedToast>
        )}
        {vaciado && <SavedToast>Listo: el modo demo quedó vacío.</SavedToast>}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 440px), 1fr))", gap: 20, alignItems: "start" }}>
        <section style={{ ...card, display: "flex", flexDirection: "column", gap: 16 }}>
          <div>
            <h2 style={{ ...calSans, fontSize: 20, fontWeight: 400, margin: "0 0 4px", color: colors.ink }}>Juego en vivo con público</h2>
            <p style={{ margin: 0, fontSize: 13.5, color: colors.muted, lineHeight: 1.5 }}>
              Personas que entran con el PIN, piensan, responden a su ritmo, aciertan y fallan como un grupo de verdad.
            </p>
          </div>
          <LiveDemoForm games={playable} maxPlayers={MAX_PLAYERS} />
        </section>

        <section style={{ ...card, display: "flex", flexDirection: "column", gap: 16 }}>
          <div>
            <h2 style={{ ...calSans, fontSize: 20, fontWeight: 400, margin: "0 0 4px", color: colors.ink }}>Actividad con participantes</h2>
            <p style={{ margin: 0, fontSize: 13.5, color: colors.muted, lineHeight: 1.5 }}>
              Gente que entra con el código, llena su ficha, encuentra riesgos, se equivoca, abandona o termina.
            </p>
          </div>
          <ActivityDemoForm activities={activities} maxPeople={MAX_SIM_PEOPLE} />
        </section>

        {BRICKS_VISIBLE && (
          <section style={{ ...card, display: "flex", flexDirection: "column", gap: 16 }}>
            <div>
              <h2 style={{ ...calSans, fontSize: 20, fontWeight: 400, margin: "0 0 4px", color: colors.ink }}>Construcción 3D en equipo</h2>
              <p style={{ margin: 0, fontSize: 13.5, color: colors.muted, lineHeight: 1.5 }}>
                Bricks Serious Play con equipos que entran con el PIN, arman sus obras pieza por pieza en el proyector,
                escriben qué construyeron y votan.
              </p>
            </div>
            <BricksDemoForm modes={brickModes} kits={kits} maxPlayers={MAX_SESSION_PLAYERS} />
          </section>
        )}
      </div>

      {empty ? (
        <p style={{ ...card, margin: 0, fontSize: 14, color: colors.muted, boxShadow: "none", background: colors.accentTint }}>
          Todavía no hay nada en el modo demo. Lo que abras aquí aparece abajo para volver a verlo o borrarlo.
        </p>
      ) : (
        <>
          {matches.length > 0 && (
            <section style={{ ...card, paddingTop: 18, paddingBottom: 6 }}>
              <SectionTitle title="Partidas de prueba" />
              {matches.map((m) => (
                <MatchRow key={m.id} m={m} />
              ))}
            </section>
          )}
          {rooms.length > 0 && (
            <section style={{ ...card, paddingTop: 18, paddingBottom: 6 }}>
              <SectionTitle title="Salas de construcción de prueba" />
              {rooms.map((r) => (
                <RoomRow key={r.id} r={r} />
              ))}
            </section>
          )}
          {simActivities.length > 0 && companyId && (
            <section style={{ ...card, paddingTop: 18, paddingBottom: 6 }}>
              <SectionTitle id="actividades" title="Actividades de prueba">
                <Link href={`/admin/empresas/${companyId}`} style={{ fontSize: 13, fontWeight: 600, color: colors.accent }}>
                  Ver la empresa de prueba ›
                </Link>
              </SectionTitle>
              {simActivities.map((a) => (
                <ActivitySimRow
                  key={a.id}
                  codeId={a.id}
                  code={a.code}
                  title={a.title}
                  resultsHref={`/admin/empresas/${companyId}/actividades/${a.mission_id}`}
                  reportHref={`/admin/reporte/actividad/${a.mission_id}/${companyId}`}
                  sim={a.people !== null && a.crowd ? { people: a.people, crowd: a.crowd, durationMs: a.duration_ms ?? 0, done: a.done, paused: a.paused } : null}
                  participantes={a.participantes}
                  completaron={a.completaron}
                />
              ))}
            </section>
          )}
          <form
            action={resetDemo}
            style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap", padding: "0 4px" }}
          >
            <span style={{ fontSize: 13, color: colors.muted }}>
              Vaciar borra todas las partidas, actividades y salas de prueba con sus jugadores, obras y respuestas. No toca nada real.
            </span>
            <ConfirmDeleteButton confirmLabel="¿Vaciar todo?">Vaciar el modo demo</ConfirmDeleteButton>
          </form>
        </>
      )}
    </div>
  );
}
