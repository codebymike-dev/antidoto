import { brandPalette, derivePalette, type PublicBrand } from "@/lib/brand-palette";
import { DEFAULT_CERTIFICATE, hasSignature, type CertificateConfig } from "@/lib/certificate-config";
import { nameFontSize } from "@/lib/certificate";
import { bareResolution, DEFAULT_ISSUER, licenseTitle, type IssuerConfig } from "@/lib/issuer-config";
import { rosettePath } from "@/lib/guilloche";
import { colors, calSans } from "@/lib/theme";
import BrandLogo from "@/components/BrandLogo";

// Rosetas de guilloche (las de los billetes y diplomas): se calculan una vez por proceso.
const BACKDROP = [
  rosettePath({ R: 420, r: 165, d: 150, steps: 64 }),
  rosettePath({ R: 420, r: 165, d: 95, steps: 64 }),
];
// Borde ondulado del sello: 13 lóbulos.
const SEAL = rosettePath({ R: 390, r: 30, d: 58, steps: 260 });
// Aro del sello donde va escrita la licencia: un círculo que arranca arriba, en sentido horario.
const RING_R = 224;
const RING = `M 0 ${-RING_R} A ${RING_R} ${RING_R} 0 1 1 0 ${RING_R} A ${RING_R} ${RING_R} 0 1 1 0 ${-RING_R}`;
const RING_LENGTH = 2 * Math.PI * RING_R;

interface Props {
  brand: PublicBrand | null;
  companyName: string;
  activity: string;
  name: string;
  cargo: string | null;
  /** Fecha en que terminó, ya escrita ("12 de noviembre de 2026"). */
  date: string;
  folio: string;
  /** Lo que la empresa ajustó; sin él, el certificado de siempre. */
  config?: CertificateConfig;
  /** Quien emite (Antídoto) y su licencia SST, de Ajustes. */
  issuer?: IssuerConfig;
}

/** Una línea de firma: imagen (o el espacio para firmar a mano), raya, nombre y cargo. */
function SignatureBlock({ image, name, role, extra }: { image: string | null; name: string | null; role: string | null; extra?: string | null }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "0.8mm", width: "56mm", flexShrink: 0, textAlign: "center" }}>
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt="" style={{ height: "15mm", maxWidth: "56mm", objectFit: "contain" }} />
      ) : <span style={{ height: "15mm" }} />}
      <span aria-hidden style={{ width: "100%", height: "0.3mm", background: colors.ink, opacity: 0.6 }} />
      {name && <span style={{ fontSize: "10pt", fontWeight: 700, color: colors.ink, lineHeight: 1.25 }}>{name}</span>}
      {role && <span style={{ fontSize: "8pt", color: colors.muted, lineHeight: 1.3 }}>{role}</span>}
      {extra && <span style={{ fontSize: "7.5pt", color: colors.muted, lineHeight: 1.3 }}>{extra}</span>}
    </div>
  );
}

/**
 * Un certificado de participación: una hoja A4 horizontal con la marca de la empresa. Mide lo
 * mismo en pantalla que impresa (todo en mm y pt), así lo que se ve es lo que sale en el PDF.
 */
export default function CertificateSheet({ brand, companyName, activity, name, cargo, date, folio, config = DEFAULT_CERTIFICATE, issuer = DEFAULT_ISSUER }: Props) {
  const c = config;
  const i = issuer;
  const p = c.primary ? derivePalette(c.primary, c.secondary) : brandPalette(brand);
  const signed = hasSignature(c);
  const issuerSigned = !!(i.signerName || i.signatureUrl);
  const license = i.showLicense ? licenseTitle(i) : null;
  const ringText = license && i.licenseResolution ? `LICENCIA SST · RES. ${bareResolution(i.licenseResolution).toUpperCase()} · ANTÍDOTO · ` : null;
  return (
    <article
      className="cert-sheet"
      style={{
        position: "relative",
        width: "297mm",
        height: "210mm",
        flexShrink: 0,
        overflow: "hidden",
        background: "#fff",
        borderRadius: 8,
        boxShadow: "0 18px 50px rgba(15,24,29,0.14)",
        padding: issuer.showLegalNote && issuer.legalNote ? "19mm 23mm 21mm" : "19mm 23mm 17mm",
        display: "flex",
        flexDirection: "column",
        color: colors.ink,
      }}
    >
      {c.showDecor && (<>
      <svg aria-hidden viewBox="-480 -480 960 960" style={{ position: "absolute", right: "-62mm", top: "-48mm", width: "190mm", height: "190mm", opacity: 0.2 }}>
        <path d={BACKDROP[0]} fill="none" stroke={p.graphic} strokeWidth={1.1} />
        <path d={BACKDROP[1]} fill="none" stroke={p.soft} strokeWidth={1.1} />
      </svg>
      <div aria-hidden style={{ position: "absolute", inset: "7mm", border: `0.5mm solid ${p.graphic}`, borderRadius: "3mm" }} />
      <div aria-hidden style={{ position: "absolute", inset: "8.6mm", border: `0.2mm solid ${p.soft}`, borderRadius: "2mm" }} />
      </>)}

      <header style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10mm" }}>
        {/* Sin marca configurada, el monograma de la empresa en el color de Antídoto. */}
        {c.showLogo ? (
        <BrandLogo
          brand={brand ?? { name: companyName, primary: colors.accent, secondary: null, logoUrl: null, logoSurface: "claro" }}
          surface="claro"
          height={50}
        />
        ) : <span />}
        {c.showFolio && <span style={{ fontSize: "8.5pt", fontWeight: 700, letterSpacing: 1.2, color: colors.muted, textTransform: "uppercase" }}>N.º {folio}</span>}
      </header>

      <div style={{ position: "relative", flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", maxWidth: "205mm" }}>
        <span style={{ fontSize: "10.5pt", fontWeight: 700, letterSpacing: 3, color: p.accent, textTransform: "uppercase" }}>{c.title}</span>
        <span style={{ fontSize: "12pt", color: colors.muted, marginTop: "7mm" }}>{c.intro}</span>
        <h2 style={{ ...calSans, fontSize: `${nameFontSize(name)}pt`, fontWeight: 400, lineHeight: 1.1, margin: "1.5mm 0 0", color: colors.ink, overflowWrap: "anywhere" }}>{name}</h2>
        {c.showCargo && cargo && <span style={{ fontSize: "11pt", color: colors.inkSoft, marginTop: "2mm" }}>{cargo}</span>}
        <div aria-hidden style={{ width: "58mm", height: "1.1mm", borderRadius: "1mm", margin: "6mm 0", background: `linear-gradient(90deg, ${p.graphic}, ${p.soft})` }} />
        <span style={{ fontSize: "12pt", color: colors.inkSoft }}>{c.reason}</span>
        <span style={{ ...calSans, fontSize: "21pt", lineHeight: 1.2, margin: "1.5mm 0 3mm", color: p.strong }}>{activity}</span>
        <span style={{ fontSize: "12pt", color: colors.inkSoft, lineHeight: 1.5 }}>
          realizada con <b style={{ color: colors.ink }}>{companyName}</b>
          {c.showDate ? <> y finalizada el <b style={{ color: colors.ink }}>{date}</b></> : null}.
        </span>
      </div>

      <footer style={{ position: "relative", display: "flex", alignItems: "flex-end", gap: "7mm" }}>
        {/* El nombre va escrito y no como imagen: un PDF no puede depender de que cargue un logo externo. */}
        {signed && <SignatureBlock image={c.signatureUrl} name={c.signerName} role={c.signerRole} />}
        {issuerSigned && (
          <SignatureBlock
            image={i.signatureUrl}
            name={i.signerName}
            role={i.signerRole}
            extra={i.signerLicense ? `Licencia SST ${i.signerLicense}` : null}
          />
        )}
        <div style={{ display: "flex", flexDirection: "column", gap: "0.8mm", marginLeft: "auto", maxWidth: "74mm" }}>
          <span style={{ fontSize: "8pt", color: colors.muted }}>Certificado emitido por</span>
          <span style={{ ...calSans, fontSize: "19pt", lineHeight: 1, color: colors.ink }}>antídoto</span>
          <span style={{ fontSize: "7.5pt", color: colors.inkSoft, lineHeight: 1.35 }}>
            {i.legalName} · NIT {i.nit}
          </span>
          {license && (
            <span style={{ fontSize: "7.5pt", color: colors.inkSoft, lineHeight: 1.35 }}>
              {license}
              {i.licenseAuthority ? <><br />{i.licenseAuthority}</> : null}
              {i.licenseHolder ? <><br />Titular: {i.licenseHolder}</> : null}
            </span>
          )}
          {!license && <span style={{ fontSize: "7.5pt", color: colors.muted }}>antidotocolombia.com</span>}
        </div>
        {c.showSeal && (
        <svg role="img" aria-label={license ? `Sello de actividad completada, ${license}` : "Sello de actividad completada"} viewBox="-480 -480 960 960" style={{ width: "32mm", height: "32mm", flexShrink: 0 }}>
          <path d={SEAL} fill={p.tint} stroke={p.graphic} strokeWidth={8} strokeLinejoin="round" />
          {ringText && (
            <>
              <path id="cert-seal-ring" d={RING} fill="none" />
              <text fontSize={46} fontWeight={700} fill={p.strong} fontFamily="Poppins, sans-serif">
                <textPath href="#cert-seal-ring" textLength={RING_LENGTH - 30} lengthAdjust="spacing">{ringText}</textPath>
              </text>
            </>
          )}
          {/* Con la licencia escrita en el aro, el centro blanco se achica para dejarle sitio. */}
          <circle r={ringText ? 206 : 262} fill="#fff" stroke={p.graphic} strokeWidth={8} />
          <circle r={ringText ? 182 : 226} fill="none" stroke={p.soft} strokeWidth={4} />
          <path d="M-100 8 L-30 78 L108 -70" transform={ringText ? "scale(0.8)" : undefined} fill="none" stroke={p.strong} strokeWidth={42} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        )}
      </footer>
      {i.showLegalNote && i.legalNote && (
        <p style={{ position: "absolute", left: "16mm", right: "16mm", bottom: "10.5mm", margin: 0, fontSize: "6.5pt", lineHeight: 1.35, color: colors.muted, textAlign: "center" }}>
          {i.legalNote}
        </p>
      )}
    </article>
  );
}
