import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentParticipation } from "@/lib/participation";
import { leaveActivity } from "@/lib/actions";
import { colors, LOGO_SRC, calSans } from "@/lib/theme";
import { card } from "@/lib/styles";
import { getCompanyBrand } from "@/lib/company-brand";
import { brandCssVars, brandPalette } from "@/lib/brand-palette";
import { CoBrand } from "@/components/BrandLogo";
import { loadAllOverrides, missionStations, participationAnswers, resultsFor } from "@/lib/experience-data";
import { publicExperience } from "@/lib/experiences/texts";
import ExperiencePlayer from "@/components/experience/ExperiencePlayer";
import LeaveConfirm from "@/components/LeaveConfirm";
import { participantProfile, profileConfigFor } from "@/lib/participant-profile";
import { loadBuildOverride, loadDraft, missionBuild, participationKit, participationTimeLimit } from "@/lib/build-data";
import { buildTexts, publicBuild } from "@/lib/bricks/challenges";
import BuilderShell from "@/components/bricks/builder/BuilderShell";
import { BRICKS_VISIBLE } from "@/lib/bricks/visible";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Tu misión",
  robots: { index: false, follow: false },
};

export default async function MisionPage() {
  const p = await currentParticipation();
  if (!p) redirect("/");
  if (p.completed_at) redirect("/mision/completada");
  const brand = await getCompanyBrand(p.company_id);

  // Las actividades de la biblioteca (escenas interactivas) tienen su propio jugador.
  // Una serie (la Ruta del café) se juega estación por estación con el mismo código.
  const stations = await missionStations(p.mission_id);
  if (stations) {
    const [overrides, answers, profile, profileConfig] = await Promise.all([
      loadAllOverrides(stations),
      participationAnswers(p.id),
      participantProfile(p.id),
      profileConfigFor(p.id),
    ]);
    return (
      <ExperiencePlayer
        stations={stations.map((d) => publicExperience(d, overrides.get(d.key)!))}
        participant={p.participant_name}
        initialResults={resultsFor(stations, overrides, answers)}
        mode="play"
        paused={p.estado !== "activo"}
        exitAction={leaveActivity}
        brand={brand}
        company={p.empresa}
        // Quien ya tenía avance antes de que existiera la bienvenida no la ve de nuevo.
        onboarding={{ done: !!profile || answers.length > 0, config: profileConfig }}
      />
    );
  }

  // Los retos de construcción abren el constructor 3D, con la obra guardada si ya había empezado.
  const build = await missionBuild(p.mission_id);
  // Juegos de ladrillos apagados: quien ya tenía la sesión abierta solo ve el aviso y la salida.
  if (build && !BRICKS_VISIBLE) {
    const pal = brandPalette(brand);
    return (
      <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 20, background: pal.pageGradient }}>
        <div style={{ ...card, maxWidth: 420, padding: 28, textAlign: "center" }}>
          <p style={{ margin: "0 0 16px", fontSize: 15, color: colors.ink, lineHeight: 1.5 }}>Esta actividad no está disponible por ahora.</p>
          <form action={leaveActivity}>
            <button type="submit" style={{ border: 0, borderRadius: 10, padding: "10px 18px", background: pal.strong, color: "#fff", font: "inherit", fontWeight: 700, cursor: "pointer" }}>
              Salir
            </button>
          </form>
        </div>
      </div>
    );
  }
  if (build) {
    const [override, draft, profile, profileConfig, kit, timeLimit] = await Promise.all([
      loadBuildOverride(build.key),
      loadDraft(p.id, build.base),
      participantProfile(p.id),
      profileConfigFor(p.id),
      participationKit(p.id),
      participationTimeLimit(p.id, build),
    ]);
    const texts = buildTexts(build, override);
    return (
      <BuilderShell
        title={texts.title}
        exitAction={leaveActivity}
        challenge={publicBuild(build, texts, kit, timeLimit)}
        initial={draft.bricks}
        session={{
          mode: "play",
          participant: p.participant_name,
          company: p.empresa,
          welcome: brand?.welcome ?? null,
          paused: p.estado !== "activo",
          started: draft.started,
          elapsedMs: draft.elapsedMs,
          profile: profileConfig,
          onboarded: !!profile,
        }}
      />
    );
  }

  // Sin marca configurada, la paleta es la de Antídoto y la pantalla queda como siempre.
  const pal = brandPalette(brand);

  return (
    <div
      style={{
        position: "relative",
        minHeight: "100vh",
        background: pal.pageGradient,
        ...brandCssVars(pal),
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        padding: "32px 20px",
      }}
    >
      <div style={{ width: "100%", maxWidth: 640, display: "flex", flexDirection: "column", gap: 26 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <LeaveConfirm
            action={leaveActivity}
            className="btn-text"
            style={{
              background: "none",
              border: "none",
              cursor: "pointer",
              fontSize: 14,
              color: pal.strong,
              fontWeight: 600,
              padding: 0,
            }}
            title="¿Salir de la actividad?"
            body={<p style={{ margin: 0 }}>Este dispositivo olvidará tu sesión. Para volver, entra con tu mismo nombre y código.</p>}
            confirmLabel="Salir"
          >
            ‹ Salir
          </LeaveConfirm>
          {brand ? (
            <CoBrand brand={brand} surface="claro" height={44} />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={LOGO_SRC} alt="Antídoto" style={{ height: 120 }} />
          )}
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <h2 style={{ ...calSans, fontSize: 28, margin: 0, color: colors.ink }}>¡Hola, {p.participant_name}!</h2>
          <div
            style={{
              display: "inline-flex",
              alignSelf: "flex-start",
              alignItems: "center",
              gap: 8,
              background: pal.tint,
              padding: "6px 14px",
              borderRadius: 100,
              fontSize: 13,
              color: pal.strong,
              fontWeight: 600,
            }}
          >
            Participas junto a {p.empresa} · {p.participantes}{" "}
            {p.participantes === 1 ? "persona ya se unió" : "personas ya se unieron"}
          </div>
          {brand?.welcome && (
            <p style={{ margin: "4px 0 0", fontSize: 14.5, lineHeight: 1.6, color: colors.inkSoft, maxWidth: 520 }}>{brand.welcome}</p>
          )}
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {p.estado === "pausado" && (
            <div
              style={{
                background: "#FFF3D6",
                borderRadius: 12,
                padding: "12px 16px",
                fontSize: 13,
                color: "#A66B00",
                fontWeight: 600,
              }}
            >
              Esta actividad está pausada temporalmente por tu administrador.
            </div>
          )}
          <div style={{ ...card, borderTop: `4px solid ${pal.soft}`, display: "flex", flexDirection: "column", gap: 14, padding: "30px 26px" }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: pal.accent, letterSpacing: 1.2 }}>
              {p.mission_tag}
            </span>
            <h3 style={{ ...calSans, fontSize: 24, margin: 0, color: colors.ink }}>{p.mission_title}</h3>
            <p style={{ fontSize: 14.5, lineHeight: 1.6, color: colors.inkSoft, margin: 0 }}>
              {p.mission_description}
            </p>
            {/* Las misiones comunes ya no tienen contenido jugable: antes este botón las daba por
                completadas con un puntaje inventado. Solo un código viejo puede llegar aquí. */}
            <p style={{ fontSize: 14, lineHeight: 1.6, color: pal.strong, fontWeight: 600, margin: "4px 0 0" }}>
              Esta misión ya no está disponible para jugar. Pide a tu administrador el código de la nueva actividad.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
