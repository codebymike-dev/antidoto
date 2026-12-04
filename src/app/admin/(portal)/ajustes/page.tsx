import Link from "next/link";
import ActionForm, { PendingButton } from "@/components/admin/ActionForm";
import { portalLoginUrl, requireSuper } from "@/lib/admin-guard";
import { getLegalTexts, listAuditLog, listPortalUsers } from "@/lib/queries";
import { updateLegalText } from "@/lib/actions";
import { colors, calSans } from "@/lib/theme";
import { filledButton, tabButton, tabButtonActive } from "@/lib/styles";
import type { AdminUser } from "@/lib/auth";
import PortalUsersPanel from "@/components/admin/users/PortalUsersPanel";
import IssuerEditor from "@/components/admin/IssuerEditor";
import CertificateSheet from "@/components/report/CertificateSheet";
import { getIssuerConfig } from "@/lib/issuer-data";
import { DEFAULT_CERTIFICATE } from "@/lib/certificate-config";

export const dynamic = "force-dynamic";

const TABS = [
  { key: "legal", label: "Textos legales" },
  { key: "certificado", label: "Certificado" },
  { key: "superadmins", label: "Superadmins" },
  { key: "historial", label: "Historial de cambios" },
] as const;

function formatDate(iso: string | null) {
  if (!iso) return "Sin definir";
  const date = new Date(iso.replace(" ", "T") + (iso.endsWith("Z") ? "" : "Z"));
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString("es-CO", { day: "2-digit", month: "short", year: "numeric" });
}

/** Lo que no es del día a día: textos legales, certificado, superadmins e historial. Solo superadmin. */
export default async function AjustesPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const user = await requireSuper();
  const { tab } = await searchParams;
  const active = TABS.find((t) => t.key === tab)?.key ?? "legal";

  return (
    <div>
      <h1 style={{ ...calSans, fontSize: 28, margin: "0 0 20px 0", color: colors.ink }}>Ajustes</h1>

      <div style={{ display: "flex", gap: 8, marginBottom: 26, flexWrap: "wrap" }}>
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={`/admin/ajustes?tab=${t.key}`}
            className={active === t.key ? "btn-tab-active" : "btn-tab"}
            style={{
              ...(active === t.key ? tabButtonActive : tabButton),
              padding: "10px 18px",
              fontSize: 13.5,
              color: active === t.key ? colors.accentDark : colors.muted,
            }}
          >
            {t.label}
          </Link>
        ))}
      </div>

      {active === "legal" && <LegalTab />}
      {active === "certificado" && <CertificateTab />}
      {active === "superadmins" && <SupersTab user={user} />}
      {active === "historial" && <AuditTab user={user} />}
    </div>
  );
}

async function LegalTab() {
  const legal = await getLegalTexts();

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      {(
        [
          { key: "privacidad", title: "Política de tratamiento de datos", body: legal.privacidad, minHeight: 180 },
          { key: "terminos", title: "Términos y condiciones", body: legal.terminos, minHeight: 140 },
        ] as const
      ).map((t) => (
        <ActionForm
          key={t.key}
          action={updateLegalText}
          notice={`Listo: guardamos ${t.key === "privacidad" ? "la política de datos" : "los términos y condiciones"}. Los participantes ya ven el texto nuevo.`}
          style={{ background: "#fff", borderRadius: 18, padding: 22, display: "flex", flexDirection: "column", gap: 10, boxShadow: colors.cardShadowSmall }}
        >
          <h3 style={{ ...calSans, fontSize: 16, margin: 0, color: colors.ink }}>{t.title}</h3>
          <input type="hidden" name="key" value={t.key} />
          <textarea
            name="body"
            defaultValue={t.body}
            aria-label={t.title}
            style={{
              minHeight: t.minHeight,
              borderRadius: 10,
              border: `1.5px solid ${colors.border}`,
              padding: 12,
              fontSize: 13,
              lineHeight: 1.6,
              resize: "vertical",
            }}
          />
          <PendingButton className="btn-filled" style={{ ...filledButton, height: 42, alignSelf: "flex-start", padding: "0 18px", fontSize: 13.5 }}>
            Guardar
          </PendingButton>
        </ActionForm>
      ))}
      <span style={{ fontSize: 12, color: colors.muted }}>
        Este texto se muestra a los participantes desde el enlace de política en la pantalla de ingreso.
      </span>
    </div>
  );
}

// La hoja mide 297 x 210 mm (unos 1123 x 794 px); la muestra se ve a escala.
const PREVIEW_SCALE = 0.6;

/** Quién emite los certificados y con qué licencia, con una muestra de cómo queda la hoja. */
async function CertificateTab() {
  const issuer = await getIssuerConfig();
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <section style={{ background: "#fff", borderRadius: 18, padding: 22, boxShadow: colors.cardShadowSmall, display: "flex", flexDirection: "column", gap: 12 }}>
        <div>
          <h3 style={{ ...calSans, fontSize: 17, margin: 0, color: colors.ink, fontWeight: 400 }}>Así se ve</h3>
          <p style={{ margin: "4px 0 0", fontSize: 13, lineHeight: 1.55, color: colors.inkSoft }}>
            Una muestra con datos de ejemplo. Al guardar se actualiza; cada empresa le pone encima su logo y sus colores.
          </p>
        </div>
        <div style={{ overflow: "hidden", borderRadius: 10, background: "#E9EEF0", padding: 16 }}>
          <div style={{ width: `calc(297mm * ${PREVIEW_SCALE})`, height: `calc(210mm * ${PREVIEW_SCALE})`, maxWidth: "100%", overflow: "hidden" }}>
            <div aria-hidden style={{ transform: `scale(${PREVIEW_SCALE})`, transformOrigin: "top left", width: "297mm" }}>
              <CertificateSheet
                brand={null}
                companyName="Empresa de ejemplo"
                activity="Ruta del café"
                name="Nombre de la persona"
                cargo="Auxiliar de bodega"
                date="4 de diciembre de 2026"
                folio="7F3A-91C2"
                config={{ ...DEFAULT_CERTIFICATE, title: issuer.title }}
                issuer={issuer}
              />
            </div>
          </div>
        </div>
      </section>
      <IssuerEditor initial={issuer} />
    </div>
  );
}

// Los admins de cada empresa se gestionan en la página de su empresa.
async function SupersTab({ user }: { user: AdminUser }) {
  const [users, loginUrl] = await Promise.all([listPortalUsers(null), portalLoginUrl()]);
  return (
    <div>
      <PortalUsersPanel
        title="Superadmins"
        intro="Tienen acceso total: todas las empresas, la biblioteca, los ajustes y la documentación. Los admins de cada empresa se dan de alta en la página de su empresa."
        users={users}
        companyId={null}
        currentUserId={user.id}
        loginUrl={loginUrl}
        canCreate
      />
    </div>
  );
}

async function AuditTab({ user }: { user: AdminUser }) {
  const entries = await listAuditLog(user);

  return (
    <div style={{ background: "#fff", borderRadius: 18, padding: "6px 0", boxShadow: colors.cardShadowSmall }}>
      {entries.length === 0 && (
        <div style={{ padding: "18px 22px", fontSize: 13.5, color: colors.muted }}>Sin movimientos registrados.</div>
      )}
      {entries.map((e) => (
        <div key={e.id} style={{ padding: "14px 22px", borderBottom: "1px solid #F1FAFD", display: "flex", flexDirection: "column", gap: 2 }}>
          <span style={{ fontSize: 13.5, color: colors.ink }}>{e.text}</span>
          <span style={{ fontSize: 11.5, color: colors.muted }}>{formatDate(e.created_at)}</span>
        </div>
      ))}
    </div>
  );
}
