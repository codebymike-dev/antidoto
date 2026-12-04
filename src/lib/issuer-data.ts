import "server-only";
import { one } from "./db";
import { DEFAULT_ISSUER, issuerSignatureUrl, type IssuerConfig } from "./issuer-config";

// Lectura de quien emite los certificados (tabla issuer_certificate, una sola fila). La
// escritura vive en issuer-actions.ts. La columna signature solo se lee en readIssuerSignature.

interface Row {
  title: string;
  legal_name: string;
  nit: string;
  license_resolution: string | null;
  license_date: string | null;
  license_authority: string | null;
  license_field: string | null;
  license_holder: string | null;
  show_license: number;
  legal_note: string;
  show_legal_note: number;
  signer_name: string | null;
  signer_role: string | null;
  signer_license: string | null;
  signature_version: string | null;
}

/** Los datos del emisor, o los publicados en el sitio si nadie los ha ajustado. */
export async function getIssuerConfig(): Promise<IssuerConfig> {
  const row = await one<Row>(
    `SELECT title, legal_name, nit, license_resolution, license_date, license_authority, license_field,
            license_holder, show_license, legal_note, show_legal_note, signer_name, signer_role,
            signer_license, signature_version
     FROM issuer_certificate WHERE id = 1`
  ).catch(() => null); // Sin la tabla (producción sin migrar), los datos de siempre.
  if (!row) return DEFAULT_ISSUER;
  return {
    title: row.title,
    legalName: row.legal_name,
    nit: row.nit,
    licenseResolution: row.license_resolution,
    licenseDate: row.license_date,
    licenseAuthority: row.license_authority,
    licenseField: row.license_field,
    licenseHolder: row.license_holder,
    showLicense: !!Number(row.show_license),
    legalNote: row.legal_note,
    showLegalNote: !!Number(row.show_legal_note),
    signerName: row.signer_name,
    signerRole: row.signer_role,
    signerLicense: row.signer_license,
    signatureUrl: row.signature_version ? issuerSignatureUrl(row.signature_version) : null,
  };
}

export async function readIssuerSignature(): Promise<{ bytes: Uint8Array; mime: string; version: string } | null> {
  const row = await one<{ signature: ArrayBuffer | null; signature_mime: string | null; signature_version: string | null }>(
    "SELECT signature, signature_mime, signature_version FROM issuer_certificate WHERE id = 1"
  ).catch(() => null);
  if (!row?.signature || !row.signature_mime || !row.signature_version) return null;
  return { bytes: new Uint8Array(row.signature), mime: row.signature_mime, version: row.signature_version };
}
