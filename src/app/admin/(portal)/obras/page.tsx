import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { listCompanies } from "@/lib/queries";
import { registryActivityOptions, worksRegistry, type RegistryWork } from "@/lib/works-registry";
import { paragraphs } from "@/lib/bricks/expo";
import { formatDateTime } from "@/lib/live-report-format";
import { BRICKS_VISIBLE } from "@/lib/bricks/visible";
import { colors, calSans } from "@/lib/theme";
import { card, filledButton, secondaryButton } from "@/lib/styles";
import GuideHelp from "@/components/admin/guide/GuideHelp";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Registro de obras" };

/**
 * Registro de obras (fase 9): todo lo que se construyó, por empresa y por actividad, con la foto
 * y la argumentación de cada obra. Lo ve cada empresa con lo suyo y el superadmin con todo.
 */
export default async function ObrasPage({ searchParams }: { searchParams: Promise<{ empresa?: string; actividad?: string }> }) {
  if (!BRICKS_VISIBLE) notFound();
  const user = (await currentUser())!;
  const isSuper = user.role === "super";
  const { empresa = "", actividad = "" } = await searchParams;
  const companyId = isSuper && Number(empresa) > 0 ? Number(empresa) : null;
  const activity = /^(m:bld-[\w-]+|s:\d+)$/.test(actividad) ? actividad : null;

  const [companies, activities, registry] = await Promise.all([
    isSuper ? listCompanies() : [],
    registryActivityOptions(user, companyId),
    worksRegistry(user, { companyId, activity }),
  ]);
  const total = registry.reduce((n, c) => n + c.activities.reduce((m, a) => m + a.works.length, 0), 0);
  const query = new URLSearchParams({ ...(companyId ? { empresa: String(companyId) } : {}), ...(activity ? { actividad: activity } : {}) }).toString();

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
        <div style={{ maxWidth: 640 }}>
          <span style={{ fontSize: 11.5, fontWeight: 700, color: colors.accent, letterSpacing: 1 }}>CONSTRUCCIÓN 3D</span>
          <h1 style={{ ...calSans, fontSize: 28, margin: "4px 0 6px", color: colors.ink }}>
            Registro de obras
            <GuideHelp />
          </h1>
          <p style={{ fontSize: 14, color: colors.muted, margin: 0, lineHeight: 1.55 }}>
            Cada obra que se entregó, {isSuper ? "por empresa y " : ""}por actividad, con su foto y la argumentación de quien la hizo. Las
            sesiones en equipo aparecen cuando tienen empresa.
          </p>
        </div>
        <a href={`/admin/obras/export${query ? `?${query}` : ""}`} className="btn-secondary" style={{ ...secondaryButton, display: "inline-flex", alignItems: "center" }}>
          Descargar CSV
        </a>
      </div>

      <form style={{ ...card, padding: "14px 16px", display: "flex", gap: 12, flexWrap: "wrap", alignItems: "flex-end" }}>
        {isSuper && (
          <label style={filterField}>
            <span style={filterLabel}>Empresa</span>
            <select name="empresa" defaultValue={companyId ?? ""} style={select}>
              <option value="">Todas</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label style={filterField}>
          <span style={filterLabel}>Actividad</span>
          <select name="actividad" defaultValue={activity ?? ""} style={select}>
            <option value="">Todas</option>
            {activities.map((a) => (
              <option key={a.key} value={a.key}>
                {a.title}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="btn-filled" style={{ ...filledButton, height: 44, padding: "0 18px", fontSize: 14 }}>
          Filtrar
        </button>
        {(companyId || activity) && (
          <Link href="/admin/obras" style={{ fontSize: 13, fontWeight: 600, color: colors.accent, padding: "12px 4px" }}>
            Quitar filtros
          </Link>
        )}
        <span style={{ marginLeft: "auto", fontSize: 13, color: colors.muted, padding: "12px 0" }}>{total === 1 ? "1 obra" : `${total} obras`}</span>
      </form>

      {registry.length === 0 && (
        <div style={{ ...card, padding: 28, textAlign: "center", fontSize: 14, color: colors.muted }}>
          {companyId || activity ? "No hay obras con este filtro." : "Todavía no hay obras entregadas. Aparecen aquí cuando alguien entrega su obra en un reto de construcción."}
        </div>
      )}

      {registry.map((company) => (
        <section key={company.id} aria-labelledby={`emp-${company.id}`} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {(isSuper || registry.length > 1) && (
            <h2 id={`emp-${company.id}`} style={{ ...calSans, fontSize: 21, margin: "6px 0 0", color: colors.ink }}>
              {company.name}
            </h2>
          )}
          {company.activities.map((a) => (
            <article key={a.key} style={{ ...card, padding: "18px 20px" }} aria-labelledby={`act-${company.id}-${a.key}`}>
              <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12, flexWrap: "wrap", marginBottom: 14 }}>
                <div>
                  <h3 id={`act-${company.id}-${a.key}`} style={{ ...calSans, fontSize: 18, margin: 0, color: colors.ink }}>
                    {a.title}
                  </h3>
                  <p style={{ margin: "4px 0 0", fontSize: 12.5, color: colors.muted }}>
                    {a.kind === "individual" ? "Reto individual" : "En equipo"} · {a.works.length === 1 ? "1 obra" : `${a.works.length} obras`} ·{" "}
                    {sameDay(a.firstDate, a.lastDate) ? formatDateTime(a.lastDate) : `${formatDateTime(a.firstDate)} a ${formatDateTime(a.lastDate)}`}
                  </p>
                </div>
                <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
                  <Link href={a.expoHref} style={linkStyle}>
                    Exponer ›
                  </Link>
                  <Link href={a.resultsHref} style={linkStyle}>
                    {a.kind === "individual" ? "Resultados ›" : "Reporte ›"}
                  </Link>
                </div>
              </div>
              <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))", gap: 14 }}>
                {a.works.map((w) => (
                  <WorkCard key={w.id} w={w} />
                ))}
              </ul>
            </article>
          ))}
        </section>
      ))}
    </div>
  );
}

function WorkCard({ w }: { w: RegistryWork }) {
  const text = paragraphs(w.argument);
  return (
    <li style={{ borderRadius: 14, overflow: "hidden", background: colors.accentTint, display: "flex", flexDirection: "column" }}>
      <a href={w.src} target="_blank" rel="noreferrer" style={{ display: "block" }} title="Abrir la foto en grande">
        {/* Rutas privadas que revisan el alcance del admin: next/image no aporta aquí. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={w.src}
          alt={w.title ? `Obra "${w.title}" de ${w.author}` : `Obra de ${w.author}`}
          loading="lazy"
          style={{ display: "block", width: "100%", aspectRatio: "4 / 3", objectFit: "contain", background: "#E6EBEE" }}
        />
      </a>
      <div style={{ padding: "10px 12px 12px", display: "flex", flexDirection: "column", gap: 4, flex: 1 }}>
        {w.title && <span style={{ ...calSans, fontSize: 15.5, color: colors.ink }}>{w.title}</span>}
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12.5, color: colors.inkSoft, fontWeight: 600 }}>
          {w.color && <i aria-hidden style={{ width: 8, height: 8, borderRadius: 8, background: w.color, flex: "none" }} />}
          {w.author}
        </span>
        <span style={{ fontSize: 12, color: colors.muted }}>
          {formatDateTime(w.date)} · {w.brickCount === 1 ? "1 pieza" : `${w.brickCount} piezas`}
        </span>
        {w.hidden && (
          <span style={{ alignSelf: "flex-start", fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: 999, background: "#fff", color: colors.inkSoft }}>
            Privada: no sale en el mural ni en la exposición
          </span>
        )}
        {text.length > 0 ? (
          <details style={{ marginTop: 4 }}>
            <summary style={{ cursor: "pointer", fontSize: 12.5, fontWeight: 700, color: colors.accentDark }}>Leer la argumentación</summary>
            {text.map((p, i) => (
              <p key={i} style={{ margin: "8px 0 0", fontSize: 13, lineHeight: 1.55, color: colors.inkSoft }}>
                {p}
              </p>
            ))}
          </details>
        ) : (
          <span style={{ fontSize: 12, color: colors.muted, fontStyle: "italic" }}>Sin argumentación escrita</span>
        )}
      </div>
    </li>
  );
}

const sameDay = (a: string, b: string) => a.slice(0, 10) === b.slice(0, 10);

const filterField: React.CSSProperties = { display: "flex", flexDirection: "column", gap: 5 };
const filterLabel: React.CSSProperties = { fontSize: 12, fontWeight: 600, color: colors.inkSoft };
const select: React.CSSProperties = {
  height: 44,
  minWidth: 220,
  borderRadius: 10,
  border: `1.5px solid ${colors.border}`,
  padding: "0 10px",
  fontSize: 14,
  background: "#fff",
};
const linkStyle: React.CSSProperties = { fontSize: 13, fontWeight: 700, color: colors.accent };
