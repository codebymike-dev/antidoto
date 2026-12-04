"use server";

import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { run } from "./db";
import { audit, requireUser } from "./admin-guard";
import { checkLogo } from "./logo-file";
import { parseIssuerForm, type IssuerField } from "./issuer-config";

export type IssuerFormState = { ok: true; at: number } | { ok: false; error: string; field?: IssuerField } | null;

/** Guarda quién emite los certificados y con qué licencia. Solo superadmin. */
export async function saveIssuerConfig(_prev: IssuerFormState, formData: FormData): Promise<IssuerFormState> {
  const user = await requireUser();
  if (user.role !== "super") return { ok: false, error: "Solo un superadmin puede cambiar estos datos." };

  const parsed = parseIssuerForm((key) => {
    const v = formData.get(key);
    return typeof v === "string" ? v : null;
  });
  if (!parsed.ok) return parsed;
  const c = parsed.value;

  // La firma, igual que el logo: el navegador la recorta y comprime, el servidor no se fía.
  const change = String(formData.get("signatureChange") ?? "keep");
  let signature: { bytes: Uint8Array | null; mime: string | null; version: string | null } | null = null;
  if (change === "replace") {
    const file = formData.get("signature");
    if (!(file instanceof File)) return { ok: false, error: "No llegó la imagen de la firma. Vuelve a elegirla.", field: "signature" };
    const bytes = new Uint8Array(await file.arrayBuffer());
    const check = checkLogo(bytes);
    if (!check.ok) return { ok: false, error: check.error.replace("logo", "firma"), field: "signature" };
    signature = { bytes, mime: check.mime, version: createHash("sha256").update(bytes).digest("hex").slice(0, 12) };
  } else if (change === "remove") {
    signature = { bytes: null, mime: null, version: null };
  }

  const sigColumns = signature ? ", signature, signature_mime, signature_version" : "";
  const sigValues = signature ? ", ?, ?, ?" : "";
  const sigUpdate = signature
    ? ", signature = excluded.signature, signature_mime = excluded.signature_mime, signature_version = excluded.signature_version"
    : "";
  const sigArgs = signature ? [signature.bytes, signature.mime, signature.version] : [];
  const bit = (b: boolean) => (b ? 1 : 0);

  try {
    await run(
      `INSERT INTO issuer_certificate (id, title, legal_name, nit, license_resolution, license_date, license_authority,
         license_field, license_holder, show_license, legal_note, show_legal_note, signer_name, signer_role,
         signer_license, updated_by, updated_at${sigColumns})
       VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now')${sigValues})
       ON CONFLICT(id) DO UPDATE SET
         title = excluded.title, legal_name = excluded.legal_name, nit = excluded.nit,
         license_resolution = excluded.license_resolution, license_date = excluded.license_date,
         license_authority = excluded.license_authority, license_field = excluded.license_field,
         license_holder = excluded.license_holder, show_license = excluded.show_license,
         legal_note = excluded.legal_note, show_legal_note = excluded.show_legal_note,
         signer_name = excluded.signer_name, signer_role = excluded.signer_role, signer_license = excluded.signer_license,
         updated_by = excluded.updated_by, updated_at = excluded.updated_at${sigUpdate}`,
      [
        c.title,
        c.legalName,
        c.nit,
        c.licenseResolution,
        c.licenseDate,
        c.licenseAuthority,
        c.licenseField,
        c.licenseHolder,
        bit(c.showLicense),
        c.legalNote,
        bit(c.showLegalNote),
        c.signerName,
        c.signerRole,
        c.signerLicense,
        user.id,
        ...sigArgs,
      ]
    );
  } catch {
    return { ok: false, error: "No pudimos guardar los datos del certificado. Inténtalo de nuevo." };
  }

  await audit("Datos del emisor de los certificados actualizados.", user);
  revalidatePath("/admin/ajustes");
  revalidatePath("/admin/reporte/certificados", "layout");
  return { ok: true, at: Date.now() };
}
