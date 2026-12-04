"use client";

import { useActionState, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { saveIssuerConfig, type IssuerFormState } from "@/lib/issuer-actions";
import { DEFAULT_LEGAL_NOTE, ISSUER_LIMITS, TITLE_OPTIONS, type IssuerConfig, type IssuerField } from "@/lib/issuer-config";
import { processLogo } from "./brand/logo-processing";
import { showToast } from "./toast";
import { colors, calSans } from "@/lib/theme";
import { card, fieldInput, fieldLabel, filledButton, secondaryButton } from "@/lib/styles";

type SignatureChange = "keep" | "replace" | "remove";

/** Datos de quien emite los certificados (Antídoto y su licencia SST). Pestaña de Ajustes. */
export default function IssuerEditor({ initial }: { initial: IssuerConfig }) {
  const [title, setTitle] = useState(initial.title);
  const [legalNote, setLegalNote] = useState(initial.legalNote);
  const [signature, setSignature] = useState<{ change: SignatureChange; file: File | null; url: string | null }>({
    change: "keep",
    file: null,
    url: initial.signatureUrl,
  });
  const [signatureError, setSignatureError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const [state, action, pending] = useActionState<IssuerFormState, FormData>(async (prev, formData) => {
    formData.set("signatureChange", signature.change);
    if (signature.change === "replace" && signature.file) formData.set("signature", signature.file);
    let result: IssuerFormState;
    try {
      result = await saveIssuerConfig(prev, formData);
    } catch {
      result = { ok: false, error: "No se pudo guardar. Revisa tu conexión y vuelve a intentarlo." };
    }
    if (result?.ok) {
      showToast("Listo: los certificados ya salen con estos datos.");
      // La firma nueva ya quedó guardada: la siguiente vez se conserva.
      setSignature((s) => (s.change === "keep" ? s : { ...s, change: "keep", file: null }));
    } else if (result) {
      showToast(result.error, "error");
    }
    return result;
  }, null);

  const errorField = state && !state.ok ? state.field : undefined;
  const fieldError = (field: IssuerField) => (errorField === field && state && !state.ok ? state.error : null);

  async function pickSignature(file: File | undefined) {
    if (!file) return;
    setSignatureError(null);
    const result = await processLogo(file);
    if (!result.ok) {
      setSignatureError(result.error);
      return;
    }
    setSignature({ change: "replace", file: result.logo.file, url: result.logo.url });
  }

  return (
    <form action={action} style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <Section
        title="Título del certificado"
        intro="Lo llevan los certificados de todas las empresas que no pusieron un título propio. Por ley, una capacitación corta solo da constancia de participación; con la leyenda legal encendida, los dos títulos son válidos."
      >
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {TITLE_OPTIONS.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setTitle(option)}
              className={title === option ? "btn-tab-active" : "btn-tab"}
              style={{
                padding: "8px 14px",
                borderRadius: 999,
                border: `1.5px solid ${title === option ? colors.accent : colors.border}`,
                background: title === option ? colors.accentTint : "#fff",
                color: title === option ? colors.accentDark : colors.inkSoft,
                fontWeight: 600,
                fontSize: 13,
                cursor: "pointer",
              }}
            >
              {option}
            </button>
          ))}
        </div>
        <Field label="Título" error={fieldError("title")}>
          <input name="title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={ISSUER_LIMITS.title} style={input(errorField === "title")} />
        </Field>
      </Section>

      <Section title="Empresa que emite" intro="Aparece en el pie de cada certificado, junto al logo de Antídoto.">
        <Grid>
          <Field label="Razón social" error={fieldError("legalName")}>
            <input name="legalName" defaultValue={initial.legalName} maxLength={ISSUER_LIMITS.legalName} style={input(errorField === "legalName")} />
          </Field>
          <Field label="NIT" error={fieldError("nit")}>
            <input name="nit" defaultValue={initial.nit} maxLength={ISSUER_LIMITS.nit} placeholder="901.777.384-6" style={input(errorField === "nit")} />
          </Field>
        </Grid>
      </Section>

      <Section
        title="Licencia en Seguridad y Salud en el Trabajo"
        intro="Es lo que más respaldo le da al certificado. Copia los datos tal como aparecen en la resolución de la Secretaría de Salud."
      >
        <Grid>
          <Field label="Número de la resolución" error={fieldError("licenseResolution")} hint="Sin la palabra &quot;Resolución&quot;: el certificado ya la escribe.">
            <input name="licenseResolution" defaultValue={initial.licenseResolution ?? ""} maxLength={ISSUER_LIMITS.licenseResolution} placeholder="36081-2026" style={input(errorField === "licenseResolution")} />
          </Field>
          <Field label="Fecha de la resolución" error={fieldError("licenseDate")}>
            <input name="licenseDate" type="date" defaultValue={initial.licenseDate ?? ""} style={input(errorField === "licenseDate")} />
          </Field>
          <Field label="Entidad que la otorgó" error={fieldError("licenseAuthority")}>
            <input name="licenseAuthority" defaultValue={initial.licenseAuthority ?? ""} maxLength={ISSUER_LIMITS.licenseAuthority} placeholder="Secretaría Distrital de Salud de Bogotá" style={input(errorField === "licenseAuthority")} />
          </Field>
          <Field label="Campo de acción" error={fieldError("licenseField")} hint="El que respalda las actividades. Se guarda para los reportes; en la hoja no se imprime.">
            <input name="licenseField" defaultValue={initial.licenseField ?? ""} maxLength={ISSUER_LIMITS.licenseField} style={input(errorField === "licenseField")} />
          </Field>
          <Field label="Titular de la licencia (opcional)" error={fieldError("licenseHolder")} hint="Solo si no está a nombre de la razón social, por ejemplo a nombre de una persona.">
            <input name="licenseHolder" defaultValue={initial.licenseHolder ?? ""} maxLength={ISSUER_LIMITS.licenseHolder} style={input(errorField === "licenseHolder")} />
          </Field>
        </Grid>
        <Toggle name="showLicense" defaultChecked={initial.showLicense} label="Mostrar la licencia en el certificado (en el pie y en el aro del sello)" />
      </Section>

      <Section
        title="Quién firma por Antídoto"
        intro="Se suma a la firma que cada empresa ponga en su certificado. Lo más serio es que firme el profesional en SST con su propia licencia."
      >
        <Grid>
          <Field label="Nombre" error={fieldError("signerName")}>
            <input name="signerName" defaultValue={initial.signerName ?? ""} maxLength={ISSUER_LIMITS.signer} placeholder="Nombre completo" style={input(errorField === "signerName")} />
          </Field>
          <Field label="Cargo" error={fieldError("signerRole")}>
            <input name="signerRole" defaultValue={initial.signerRole ?? ""} maxLength={ISSUER_LIMITS.signer} placeholder="Profesional en SST" style={input(errorField === "signerRole")} />
          </Field>
          <Field label="Su licencia SST (opcional)" error={fieldError("signerLicense")} hint="La licencia de la persona, si tiene una propia. Sale como &quot;Licencia SST …&quot; bajo el cargo.">
            <input name="signerLicense" defaultValue={initial.signerLicense ?? ""} maxLength={ISSUER_LIMITS.signerLicense} style={input(errorField === "signerLicense")} />
          </Field>
        </Grid>

        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <span style={fieldLabel}>Imagen de la firma</span>
          <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
            <div
              style={{
                width: 220,
                height: 80,
                borderRadius: 12,
                border: `1.5px dashed ${colors.border}`,
                background: "#fff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {signature.change !== "remove" && signature.url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={signature.url} alt="Firma" style={{ maxWidth: 200, maxHeight: 64, objectFit: "contain" }} />
              ) : (
                <span style={{ fontSize: 12.5, color: colors.muted, padding: "0 12px", textAlign: "center" }}>Sin imagen: queda el espacio para firmar a mano</span>
              )}
            </div>
            <input
              ref={fileInput}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              hidden
              onChange={(e) => {
                pickSignature(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <button type="button" className="btn-secondary" style={secondaryButton} onClick={() => fileInput.current?.click()}>
              {signature.url && signature.change !== "remove" ? "Cambiar imagen" : "Subir imagen"}
            </button>
            {signature.url && signature.change !== "remove" && (
              <button type="button" className="btn-secondary" style={{ ...secondaryButton, color: colors.danger, borderColor: "#F3C9C3" }} onClick={() => setSignature({ change: "remove", file: null, url: null })}>
                Quitar
              </button>
            )}
          </div>
          <span style={{ fontSize: 12, color: signatureError || errorField === "signature" ? colors.danger : colors.muted }}>
            {signatureError ?? fieldError("signature") ?? "Mejor en PNG con fondo transparente. Recortamos el borde sobrante solos."}
          </span>
        </div>
      </Section>

      <Section
        title="Leyenda legal"
        intro="Una línea pequeña al pie de la hoja. Aclara que es educación informal (no da título) y que sirve como evidencia para el sistema de SST de la empresa. Protege a Antídoto ante una auditoría."
      >
        <Field label="Texto" error={fieldError("legalNote")} hint={`${legalNote.length} de ${ISSUER_LIMITS.legalNote} caracteres`}>
          <textarea
            name="legalNote"
            value={legalNote}
            onChange={(e) => setLegalNote(e.target.value)}
            maxLength={ISSUER_LIMITS.legalNote}
            style={{ ...input(errorField === "legalNote"), height: "auto", minHeight: 96, padding: 12, fontSize: 13.5, lineHeight: 1.55, resize: "vertical" }}
          />
        </Field>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
          <Toggle name="showLegalNote" defaultChecked={initial.showLegalNote} label="Mostrar la leyenda en el certificado" />
          {legalNote !== DEFAULT_LEGAL_NOTE && (
            <button type="button" onClick={() => setLegalNote(DEFAULT_LEGAL_NOTE)} style={{ border: "none", background: "none", color: colors.accentDark, fontWeight: 600, fontSize: 13, cursor: "pointer", padding: 0 }}>
              Volver al texto recomendado
            </button>
          )}
        </div>
      </Section>

      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <button type="submit" disabled={pending} aria-busy={pending} className="btn-filled" style={{ ...filledButton, height: 46, opacity: pending ? 0.7 : 1 }}>
          {pending ? "Guardando…" : "Guardar"}
        </button>
        <span style={{ fontSize: 12.5, color: colors.muted }}>Vale para todas las empresas y todas las actividades.</span>
      </div>
    </form>
  );
}

const input = (invalid: boolean): CSSProperties => ({ ...fieldInput, height: 44, fontSize: 14, borderColor: invalid ? colors.danger : colors.border });

function Section({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return (
    <section style={{ ...card, display: "flex", flexDirection: "column", gap: 14 }}>
      <div>
        <h3 style={{ ...calSans, fontSize: 17, margin: 0, color: colors.ink, fontWeight: 400 }}>{title}</h3>
        <p style={{ margin: "4px 0 0", fontSize: 13, lineHeight: 1.55, color: colors.inkSoft, maxWidth: 720 }}>{intro}</p>
      </div>
      {children}
    </section>
  );
}

function Grid({ children }: { children: ReactNode }) {
  return <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 14 }}>{children}</div>;
}

function Field({ label, error, hint, children }: { label: string; error?: string | null; hint?: string; children: ReactNode }) {
  return (
    <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <span style={fieldLabel}>{label}</span>
      {children}
      {(error || hint) && <span style={{ fontSize: 12, lineHeight: 1.45, color: error ? colors.danger : colors.muted }}>{error ?? hint}</span>}
    </label>
  );
}

function Toggle({ name, label, defaultChecked }: { name: string; label: string; defaultChecked: boolean }) {
  return (
    <label style={{ display: "inline-flex", alignItems: "center", gap: 10, fontSize: 13.5, color: colors.ink, cursor: "pointer" }}>
      <input type="checkbox" name={name} value="1" defaultChecked={defaultChecked} style={{ width: 18, height: 18, accentColor: colors.accent }} />
      {label}
    </label>
  );
}
