import { Fragment } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { AdminUser } from "@/lib/auth";
import {
  getMission,
  listGroups,
  getTrend,
  listParticipants,
} from "@/lib/queries";
import { colors, calSans } from "@/lib/theme";
import {
  filledButton,
  secondaryButton,
  card,
  tabButton,
  tabButtonActive,
} from "@/lib/styles";
import { trendToPoints } from "@/lib/utils";
import GroupsTable from "@/components/admin/GroupsTable";
import { experienceRiskStats, missionStations, profileOptions } from "@/lib/experience-data";
import { listWorks, missionBuild } from "@/lib/build-data";
import MuralButton from "@/components/bricks/MuralButton";
import { paragraphs } from "@/lib/bricks/expo";
import { lugar } from "@/lib/colombia";
import ProfileFilters from "@/components/admin/ProfileFilters";
import type { Estado } from "@/lib/types";

const ESTADOS: ("todos" | Estado)[] = ["todos", "activo", "pausado", "vencido"];

interface Props {
  missionId: string;
  user: AdminUser;
  /** Con empresa, todo se filtra a ella; sin empresa, se ven todas (solo superadmin). */
  company: { id: number; name: string } | null;
  q: string;
  estado: string;
  /** Filtro por la ficha del participante (cargo, departamento, municipio); vacío = todos. */
  filter?: { cargo?: string; dpto?: string; mpio?: string };
}

/** Resultados de una actividad: de todas las empresas o de una sola. */
export default async function ActivityResults({ missionId: id, user, company, q, estado, filter = {} }: Props) {
  const mission = await getMission(id);
  if (!mission) notFound();

  // Ver una empresa es ver exactamente lo que vería su admin: mismo filtro de alcance.
  const viewer: AdminUser = company ? { ...user, role: "empresa", company_id: company.id, company_name: company.name } : user;
  const allGroups = await listGroups(id, viewer);
  // Una empresa sin códigos en esta actividad no debe ver ni su metadata.
  if (viewer.role === "empresa" && allGroups.length === 0) notFound();

  const trend = await getTrend(id, viewer);
  const stations = await missionStations(id);
  const experience = stations?.[0] ?? null;
  const build = stations ? null : await missionBuild(id);
  const works = build ? await listWorks(id, viewer) : [];
  const f = { cargo: filter.cargo ?? "", dpto: filter.dpto ?? "", mpio: filter.mpio ?? "" };
  const filtered = !!(f.cargo || f.dpto || f.mpio);
  const riskReport = stations
    ? await experienceRiskStats(id, stations, viewer, f)
    : null;
  const options = stations ? await profileOptions(id, viewer) : { cargos: [], municipios: [] };
  const places = options.municipios.flatMap((code) => {
    const l = lugar(code);
    return l ? [{ code, municipio: l.municipio, dpto: code.slice(0, 2), departamento: l.departamento }] : [];
  });

  const groups = allGroups.filter(
    (g) =>
      (estado === "todos" || g.estado === estado) &&
      (!q.trim() || g.empresa.toLowerCase().includes(q.trim().toLowerCase())),
  );

  // La muestra de participantes se carga por grupo para la fila expandible.
  const withParticipants = await Promise.all(
    groups.map(async (g) => ({
      ...g,
      participantsPreview: await listParticipants(g.id),
    })),
  );

  const totalParticipantes = allGroups.reduce((a, g) => a + g.participantes, 0);
  const avgAvance = allGroups.length
    ? Math.round(allGroups.reduce((a, g) => a + g.avance, 0) / allGroups.length)
    : 0;

  const exportQuery = new URLSearchParams({ q, estado, ...(company ? { empresa: String(company.id) } : {}) }).toString();
  const filterParams = Object.fromEntries(Object.entries(f).filter(([, v]) => v));
  const basePath = company ? `/admin/empresas/${company.id}/actividades/${id}` : `/admin/actividades/${id}`;
  // Un reporte PDF por empresa, con su marca: las empresas con códigos en esta actividad.
  const reportCompanies = [...new Map(allGroups.map((g) => [g.company_id, g.empresa])).entries()].sort((a, b) =>
    a[1].localeCompare(b[1], "es"),
  );

  return (
    <div>
      <Link
        href={company ? `/admin/empresas/${company.id}` : "/admin/biblioteca"}
        style={{ fontSize: 13, color: colors.accentDark, fontWeight: 600 }}
      >
        ‹ {company ? company.name : "Biblioteca"}
      </Link>
      <div
        style={{
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "space-between",
          gap: 20,
          flexWrap: "wrap",
          margin: "14px 0 20px 0",
        }}
      >
        <div>
          <span
            style={{
              fontSize: 11.5,
              fontWeight: 700,
              color: colors.accent,
              letterSpacing: 1,
            }}
          >
            {company ? `RESULTADOS DE ${company.name.toUpperCase()}` : "RESULTADOS DE TODAS LAS EMPRESAS"}
          </span>
          <h1
            style={{
              ...calSans,
              fontSize: 26,
              margin: "4px 0 6px 0",
              color: colors.ink,
            }}
          >
            {mission.title}
          </h1>
          <p
            style={{
              fontSize: 14,
              color: colors.muted,
              margin: 0,
              maxWidth: 520,
            }}
          >
            {mission.description}
          </p>
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <a
            href={`/admin/actividades/${id}/export?${exportQuery}`}
            className="btn-secondary"
            style={{
              ...secondaryButton,
              display: "inline-flex",
              alignItems: "center",
            }}
          >
            CSV de códigos
          </a>
          {experience && (
            <a
              href={`/admin/actividades/${id}/participantes?${new URLSearchParams({ ...(company ? { empresa: String(company.id) } : {}), ...filterParams })}`}
              className="btn-secondary"
              style={{
                ...secondaryButton,
                display: "inline-flex",
                alignItems: "center",
              }}
            >
              CSV de participantes
            </a>
          )}
          {reportCompanies.length === 0 ? null : reportCompanies.length === 1 ? (
            <Link
              href={`/admin/reporte/actividad/${id}/${reportCompanies[0][0]}`}
              className="btn-secondary"
              style={{ ...secondaryButton, display: "inline-flex", alignItems: "center" }}
            >
              Reporte PDF
            </Link>
          ) : (
            <details className="report-menu" style={{ position: "relative" }}>
              <summary
                className="btn-secondary"
                style={{ ...secondaryButton, display: "inline-flex", alignItems: "center", gap: 6, listStyle: "none" }}
              >
                Reporte PDF <span aria-hidden style={{ fontSize: 10 }}>▾</span>
              </summary>
              <div
                style={{
                  position: "absolute",
                  right: 0,
                  top: "calc(100% + 6px)",
                  zIndex: 20,
                  minWidth: 240,
                  maxHeight: 320,
                  overflowY: "auto",
                  background: "#fff",
                  borderRadius: 12,
                  padding: 6,
                  boxShadow: "0 16px 40px rgba(15,24,29,0.16)",
                }}
              >
                <div style={{ padding: "8px 10px 6px", fontSize: 11, fontWeight: 700, color: colors.muted, textTransform: "uppercase", letterSpacing: 0.5 }}>
                  Reporte de la empresa
                </div>
                {reportCompanies.map(([companyId, name]) => (
                  <Link
                    key={companyId}
                    href={`/admin/reporte/actividad/${id}/${companyId}`}
                    className="report-menu-item"
                    style={{ display: "block", padding: "9px 10px", borderRadius: 8, fontSize: 13.5, color: colors.ink, fontWeight: 600 }}
                  >
                    {name}
                  </Link>
                ))}
              </div>
            </details>
          )}
          {reportCompanies.length === 1 && (
            <Link
              href={`/admin/reporte/certificados/${id}/${reportCompanies[0][0]}`}
              className="btn-secondary"
              style={{ ...secondaryButton, display: "inline-flex", alignItems: "center" }}
            >
              Certificados
            </Link>
          )}
          {user.role === "super" && (experience || build) && (
            <Link
              href={`/admin/asignar?${new URLSearchParams({ actividad: (experience ?? build)!.key, ...(company ? { empresa: String(company.id) } : {}) })}`}
              className="btn-filled"
              style={{
                ...filledButton,
                padding: "0 18px",
                fontSize: 13.5,
                display: "inline-flex",
                alignItems: "center",
              }}
            >
              {company ? "＋ Otro código" : "＋ Asignar a una empresa"}
            </Link>
          )}
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
          gap: 16,
          marginBottom: 22,
        }}
      >
        <div style={{ ...card, padding: "18px 20px" }}>
          <div style={statLabel}>Participantes</div>
          <div style={statValue}>{totalParticipantes}</div>
        </div>
        <div style={{ ...card, padding: "18px 20px" }}>
          <div style={statLabel}>Avance promedio</div>
          <div style={statValue}>{avgAvance}%</div>
        </div>
        <div style={{ ...card, padding: "18px 20px" }}>
          <div style={statLabel}>{allGroups.length === 1 ? "Código" : "Códigos"}</div>
          <div style={statValue}>{allGroups.length}</div>
        </div>
        <div style={{ ...card, padding: "18px 20px" }}>
          <div style={{ ...statLabel, marginBottom: 8 }}>
            Tendencia · 6 semanas
          </div>
          <svg
            width="140"
            height="40"
            viewBox="0 0 140 40"
            style={{ display: "block" }}
            role="img"
            aria-label="Tendencia de avance"
          >
            <polyline
              points={trendToPoints(trend)}
              fill="none"
              stroke={colors.accent}
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </div>

      {build && (
        <section style={{ ...card, padding: "20px 22px", marginBottom: 22 }} aria-labelledby="obras-reto">
          <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12, flexWrap: "wrap", marginBottom: 14 }}>
            <h2 id="obras-reto" style={{ ...calSans, fontSize: 18, margin: 0, color: colors.ink }}>
              Obras entregadas <span style={{ color: colors.muted, fontWeight: 400 }}>{works.length}</span>
            </h2>
            <div style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
              <MuralButton
                heading={mission.title}
                subheading={`${company ? `${company.name} · ` : ""}${works.filter((w) => !w.hidden).length === 1 ? "1 obra" : `${works.filter((w) => !w.hidden).length} obras`}`}
                items={works.filter((w) => !w.hidden).map((w) => ({ src: `/obra/${w.participationId}`, title: w.title ?? w.participant, subtitle: w.title ? w.participant : undefined }))}
                filename={`mural-${mission.id}.png`}
                style={{ border: 0, background: "none", padding: 0, font: "inherit", fontSize: 13, fontWeight: 700, color: colors.accent, cursor: "pointer" }}
              />
              {company && works.length > 0 && (
                <Link href={`/admin/exponer/${id}/${company.id}`} style={{ fontSize: 13, fontWeight: 700, color: colors.accent }}>
                  Exponer las obras ›
                </Link>
              )}
              <Link href={`/admin/escena/construir?reto=${build.key}`} style={{ fontSize: 13, fontWeight: 700, color: colors.accent }}>
                Probar el reto ›
              </Link>
            </div>
          </div>
          {works.some((w) => w.hidden) && (
            <p style={{ fontSize: 13, color: colors.muted, margin: "-6px 0 14px" }}>
              Las obras marcadas como privadas no salen en el mural: su autor prefirió no mostrarlas.
            </p>
          )}
          {works.length === 0 ? (
            <p style={{ fontSize: 13.5, color: colors.muted, margin: 0 }}>Todavía nadie ha entregado su obra.</p>
          ) : (
            <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 14 }}>
              {works.map((w) => (
                <li key={w.participationId} style={{ borderRadius: 14, overflow: "hidden", background: colors.accentTint }}>
                  <a href={`/obra/${w.participationId}`} target="_blank" rel="noreferrer" style={{ display: "block" }} title="Abrir la foto en grande">
                    {/* Ruta privada que revisa el alcance del admin: next/image no aporta aquí. */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`/obra/${w.participationId}`}
                      alt={w.title ? `Obra "${w.title}" de ${w.participant}` : `Obra de ${w.participant}`}
                      loading="lazy"
                      style={{ display: "block", width: "100%", aspectRatio: "4 / 3", objectFit: "cover", background: "#16222A" }}
                    />
                  </a>
                  <div style={{ padding: "10px 12px 12px", display: "flex", flexDirection: "column", gap: 3 }}>
                    {w.title && <span style={{ ...calSans, fontSize: 15, color: colors.ink }}>{w.title}</span>}
                    {w.phrase && <span style={{ fontSize: 12.5, lineHeight: 1.45, color: colors.inkSoft }}>{w.phrase}</span>}
                    {w.argument && (
                      <details>
                        <summary style={{ cursor: "pointer", fontSize: 12.5, fontWeight: 700, color: colors.accentDark }}>Leer la argumentación</summary>
                        {paragraphs(w.argument).map((p, i) => (
                          <p key={i} style={{ margin: "6px 0 0", fontSize: 12.5, lineHeight: 1.5, color: colors.inkSoft }}>
                            {p}
                          </p>
                        ))}
                      </details>
                    )}
                    {w.hidden && <span style={{ alignSelf: "flex-start", fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: 999, background: "#fff", color: colors.inkSoft }}>Privada</span>}
                    <span style={{ fontSize: 12, color: colors.muted }}>
                      {w.participant}
                      {!company && ` · ${w.empresa}`} · {w.brickCount === 1 ? "1 pieza" : `${w.brickCount} piezas`}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {experience && riskReport && (
        <section
          style={{ ...card, padding: "20px 22px", marginBottom: 22 }}
          aria-labelledby="riesgos-escena"
        >
          <div
            style={{
              display: "flex",
              alignItems: "baseline",
              justifyContent: "space-between",
              gap: 12,
              flexWrap: "wrap",
              marginBottom: 14,
            }}
          >
            <h2
              id="riesgos-escena"
              style={{ ...calSans, fontSize: 18, margin: 0, color: colors.ink }}
            >
              Riesgos de la escena
            </h2>
            <Link
              href={`/admin/escena/${experience.key}`}
              style={{ fontSize: 13, fontWeight: 700, color: colors.accent }}
            >
              Probar la escena ›
            </Link>
          </div>
          {(options.cargos.length > 0 || places.length > 0) && (
            <div style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 16 }}>
              <ProfileFilters
                cargos={options.cargos}
                places={places}
                value={f}
                basePath={basePath}
                keep={{ ...(company ? {} : { q }), estado }}
              />
              {filtered && (
                <span style={{ fontSize: 12.5, color: colors.muted }}>
                  {riskReport.participants === 1 ? "1 participante" : `${riskReport.participants} participantes`} con este filtro.
                </span>
              )}
            </div>
          )}
          {riskReport.participants === 0 ? (
            <p style={{ fontSize: 13.5, color: colors.muted, margin: 0 }}>
              {filtered ? "Nadie con este filtro ha jugado todavía." : "Todavía nadie ha jugado esta escena."}
            </p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {riskReport.stats.map((r, k) => {
                const foundPct = Math.round(
                  (r.found / riskReport.participants) * 100,
                );
                const correctPct = Math.round(
                  (r.correct / riskReport.participants) * 100,
                );
                const newStation =
                  stations!.length > 1 &&
                  (k === 0 || riskReport.stats[k - 1].station !== r.station);
                return (
                  <Fragment key={r.id}>
                    {newStation && (
                      <h3
                        style={{
                          fontSize: 12,
                          fontWeight: 700,
                          letterSpacing: 0.6,
                          color: colors.accentDark,
                          margin: k === 0 ? 0 : "8px 0 0",
                        }}
                      >
                        ESTACIÓN {r.station} · {r.stationTitle.toUpperCase()}
                      </h3>
                    )}
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns:
                          "minmax(180px, 1.2fr) minmax(160px, 2fr)",
                        gap: 14,
                        alignItems: "center",
                      }}
                    >
                      <div>
                        <div
                          style={{
                            fontSize: 14,
                            fontWeight: 600,
                            color: colors.ink,
                          }}
                        >
                          {r.title}
                        </div>
                        <div style={{ fontSize: 12, color: colors.muted }}>
                          {r.category}
                          {r.topWrong &&
                            ` · error más común: "${r.topWrong.text}" (${r.topWrong.count})`}
                        </div>
                      </div>
                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          gap: 4,
                        }}
                      >
                        <div
                          style={{
                            position: "relative",
                            height: 10,
                            borderRadius: 999,
                            background: colors.accentTint,
                            overflow: "hidden",
                          }}
                          role="img"
                          aria-label={`${foundPct}% lo encontró, ${correctPct}% acertó a la primera`}
                        >
                          <div
                            style={{
                              position: "absolute",
                              inset: 0,
                              width: `${foundPct}%`,
                              background: colors.accentLight,
                              borderRadius: 999,
                            }}
                          />
                          <div
                            style={{
                              position: "absolute",
                              inset: 0,
                              width: `${correctPct}%`,
                              background: colors.accentDark,
                              borderRadius: 999,
                            }}
                          />
                        </div>
                        <div style={{ fontSize: 12, color: colors.muted }}>
                          {correctPct}% a la primera · {foundPct}% lo encontró
                          {r.revealed > 0 &&
                            ` · ${r.revealed} no ${r.revealed === 1 ? "lo vio" : "lo vieron"}`}
                        </div>
                      </div>
                    </div>
                  </Fragment>
                );
              })}
            </div>
          )}
        </section>
      )}

      <form
        style={{
          display: "flex",
          gap: 10,
          flexWrap: "wrap",
          alignItems: "center",
          marginBottom: 14,
        }}
      >
        {!company && (
        <input
          name="q"
          defaultValue={q}
          placeholder="Buscar empresa o grupo..."
          aria-label="Buscar empresa o grupo"
          style={{
            height: 40,
            borderRadius: 10,
            border: `1.5px solid ${colors.border}`,
            padding: "0 12px",
            fontSize: 13.5,
            minWidth: 220,
            flex: 1,
          }}
        />
        )}
        {ESTADOS.map((value) => (
          <Link
            key={value}
            href={`${basePath}?${new URLSearchParams({ q, estado: value, ...filterParams })}`}
            className={estado === value ? "btn-tab-active" : "btn-tab"}
            style={{
              ...(estado === value ? tabButtonActive : tabButton),
              fontSize: 12.5,
              color: estado === value ? colors.accentDark : colors.muted,
            }}
          >
            {value === "todos"
              ? "Todos"
              : value.charAt(0).toUpperCase() + value.slice(1)}
          </Link>
        ))}
      </form>

      <GroupsTable groups={withParticipants} />
    </div>
  );
}

const statLabel = {
  fontSize: 12,
  color: colors.muted,
  fontWeight: 600 as const,
  textTransform: "uppercase" as const,
  letterSpacing: 0.4,
};

const statValue = { ...calSans, fontSize: 26, color: colors.ink, marginTop: 4 };
