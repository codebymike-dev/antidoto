// Quien emite los certificados: Antídoto y su licencia SST. Una sola configuración para toda
// la plataforma que edita el superadmin en Ajustes. Módulo puro (sin base de datos): lo usan
// el servidor, el formulario en el navegador y los tests.

export interface IssuerConfig {
  /** Título que llevan los certificados de las empresas que no pusieron uno propio. */
  title: string;
  legalName: string;
  nit: string;
  /** Número de la resolución tal como la expidió la Secretaría ("36081-2026"). */
  licenseResolution: string | null;
  /** "YYYY-MM-DD". */
  licenseDate: string | null;
  licenseAuthority: string | null;
  licenseField: string | null;
  /** Null = la licencia está a nombre de la razón social. */
  licenseHolder: string | null;
  showLicense: boolean;
  legalNote: string;
  showLegalNote: boolean;
  signerName: string | null;
  signerRole: string | null;
  /** Licencia SST propia de quien firma. */
  signerLicense: string | null;
  /** Con versión para cachearla; null = sin imagen de firma. */
  signatureUrl: string | null;
}

export const TITLE_OPTIONS = ["Certificado de participación", "Constancia de participación"] as const;

export const DEFAULT_LEGAL_NOTE =
  "Actividad de capacitación en SST de educación informal (Decreto 1075 de 2015): no conduce a título ni a certificado de aptitud ocupacional. Sirve como evidencia de capacitación del SG-SST (Decreto 1072 de 2015 y Resolución 0312 de 2019).";

/** Los datos publicados en antidotocolombia.com, mientras nadie los ajuste en el portal. */
export const DEFAULT_ISSUER: IssuerConfig = {
  title: TITLE_OPTIONS[0],
  legalName: "ANTIDOTO S.A.S.",
  nit: "901.777.384-6",
  licenseResolution: "36081-2026",
  licenseDate: null,
  licenseAuthority: "Secretaría Distrital de Salud de Bogotá",
  licenseField: "Capacitación en seguridad y salud en el trabajo",
  licenseHolder: null,
  showLicense: true,
  legalNote: DEFAULT_LEGAL_NOTE,
  showLegalNote: true,
  signerName: null,
  signerRole: null,
  signerLicense: null,
  signatureUrl: null,
};

export const ISSUER_LIMITS = {
  title: 60,
  legalName: 120,
  nit: 30,
  licenseResolution: 40,
  licenseAuthority: 120,
  licenseField: 160,
  licenseHolder: 120,
  legalNote: 300,
  signer: 80,
  signerLicense: 60,
} as const;

export type IssuerField =
  | "title"
  | "legalName"
  | "nit"
  | "licenseResolution"
  | "licenseDate"
  | "licenseAuthority"
  | "licenseField"
  | "licenseHolder"
  | "legalNote"
  | "signerName"
  | "signerRole"
  | "signerLicense"
  | "signature";

export const issuerSignatureUrl = (version: string) => `/marca/emisor/firma?v=${version}`;

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/** "2026-03-12" como "12 de marzo de 2026". Es una fecha de calendario: sin zona horaria. */
export function licenseDateText(value: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return value;
  const month = MONTHS[Number(m[2]) - 1];
  return month ? `${Number(m[3])} de ${month} de ${m[1]}` : value;
}

/** Una fecha "YYYY-MM-DD" que existe en el calendario y no está en el futuro. */
export function validLicenseDate(value: string, today = new Date()): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d) return false;
  return y >= 1990 && date.getTime() <= today.getTime() + 24 * 3600 * 1000;
}

/** Quien lo escriba con "Res." o "Resolución" delante: el certificado ya lo antepone. */
export const bareResolution = (value: string) => value.replace(/^\s*(res(oluci[oó]n)?\.?|n\.?\s*[º°o]\.?)\s*/i, "").trim();

/** "Licencia SST Res. 36081-2026 del 12 de marzo de 2026". Null si no hay resolución. */
export function licenseTitle(c: Pick<IssuerConfig, "licenseResolution" | "licenseDate">): string | null {
  if (!c.licenseResolution) return null;
  const date = c.licenseDate ? ` del ${licenseDateText(c.licenseDate)}` : "";
  return `Licencia SST Res. ${bareResolution(c.licenseResolution)}${date}`;
}

/** La licencia en una línea, con la entidad que la otorgó. Null si no hay resolución. */
export function licenseLine(c: Pick<IssuerConfig, "licenseResolution" | "licenseDate" | "licenseAuthority">): string | null {
  const title = licenseTitle(c);
  if (!title) return null;
  return c.licenseAuthority ? `${title}, ${c.licenseAuthority}` : title;
}

/** Espacios repetidos fuera y bordes recortados. */
const clean = (value: string) => value.trim().replace(/\s+/g, " ");

export type ParsedIssuer =
  | { ok: true; value: Omit<IssuerConfig, "signatureUrl"> }
  | { ok: false; error: string; field?: IssuerField };

/**
 * Lee y valida el formulario. `get` devuelve el valor crudo de un campo (o null). Los
 * interruptores llegan como "1" encendidos; cualquier otra cosa es apagado.
 */
export function parseIssuerForm(get: (key: string) => string | null, today = new Date()): ParsedIssuer {
  const text = (key: string) => clean(get(key) ?? "");
  const optional = (key: string) => text(key) || null;
  const tooLong = (value: string | null, max: number) => !!value && value.length > max;

  const title = text("title");
  if (!title) return { ok: false, error: "Escribe el título del certificado.", field: "title" };
  if (tooLong(title, ISSUER_LIMITS.title)) return { ok: false, error: `El título admite hasta ${ISSUER_LIMITS.title} caracteres.`, field: "title" };

  const legalName = text("legalName");
  if (!legalName) return { ok: false, error: "Escribe la razón social.", field: "legalName" };
  if (tooLong(legalName, ISSUER_LIMITS.legalName)) return { ok: false, error: `La razón social admite hasta ${ISSUER_LIMITS.legalName} caracteres.`, field: "legalName" };

  const nit = text("nit");
  if (!nit) return { ok: false, error: "Escribe el NIT.", field: "nit" };
  if (tooLong(nit, ISSUER_LIMITS.nit) || !/^[0-9][0-9.\s-]*[0-9]$/.test(nit)) {
    return { ok: false, error: "El NIT solo lleva números, puntos y el guion del dígito de verificación.", field: "nit" };
  }

  const licenseResolution = optional("licenseResolution");
  if (tooLong(licenseResolution, ISSUER_LIMITS.licenseResolution)) {
    return { ok: false, error: `El número de resolución admite hasta ${ISSUER_LIMITS.licenseResolution} caracteres.`, field: "licenseResolution" };
  }
  const licenseDate = optional("licenseDate");
  if (licenseDate && !validLicenseDate(licenseDate, today)) {
    return { ok: false, error: "La fecha de la resolución no es válida.", field: "licenseDate" };
  }
  const licenseAuthority = optional("licenseAuthority");
  if (tooLong(licenseAuthority, ISSUER_LIMITS.licenseAuthority)) {
    return { ok: false, error: `La entidad admite hasta ${ISSUER_LIMITS.licenseAuthority} caracteres.`, field: "licenseAuthority" };
  }
  const licenseField = optional("licenseField");
  if (tooLong(licenseField, ISSUER_LIMITS.licenseField)) {
    return { ok: false, error: `El campo de acción admite hasta ${ISSUER_LIMITS.licenseField} caracteres.`, field: "licenseField" };
  }
  const licenseHolder = optional("licenseHolder");
  if (tooLong(licenseHolder, ISSUER_LIMITS.licenseHolder)) {
    return { ok: false, error: `El titular admite hasta ${ISSUER_LIMITS.licenseHolder} caracteres.`, field: "licenseHolder" };
  }

  const showLicense = get("showLicense") === "1";
  if (showLicense && !licenseResolution) {
    return { ok: false, error: "Para mostrar la licencia escribe el número de la resolución, o apaga \"Mostrar la licencia\".", field: "licenseResolution" };
  }

  // La leyenda va en una sola línea al pie de la hoja: los saltos de línea se vuelven espacios.
  const legalNote = text("legalNote");
  if (tooLong(legalNote, ISSUER_LIMITS.legalNote)) return { ok: false, error: `La leyenda admite hasta ${ISSUER_LIMITS.legalNote} caracteres.`, field: "legalNote" };
  const showLegalNote = get("showLegalNote") === "1";
  if (showLegalNote && !legalNote) return { ok: false, error: "Escribe la leyenda legal, o apaga \"Mostrar la leyenda\".", field: "legalNote" };

  const signerName = optional("signerName");
  if (tooLong(signerName, ISSUER_LIMITS.signer)) return { ok: false, error: `El nombre admite hasta ${ISSUER_LIMITS.signer} caracteres.`, field: "signerName" };
  const signerRole = optional("signerRole");
  if (tooLong(signerRole, ISSUER_LIMITS.signer)) return { ok: false, error: `El cargo admite hasta ${ISSUER_LIMITS.signer} caracteres.`, field: "signerRole" };
  const signerLicense = optional("signerLicense");
  if (tooLong(signerLicense, ISSUER_LIMITS.signerLicense)) {
    return { ok: false, error: `La licencia de quien firma admite hasta ${ISSUER_LIMITS.signerLicense} caracteres.`, field: "signerLicense" };
  }
  if ((signerRole || signerLicense) && !signerName) {
    return { ok: false, error: "Escribe el nombre de quien firma.", field: "signerName" };
  }

  return {
    ok: true,
    value: {
      title,
      legalName,
      nit,
      licenseResolution,
      licenseDate,
      licenseAuthority,
      licenseField,
      licenseHolder: licenseHolder && licenseHolder.toLowerCase() !== legalName.toLowerCase() ? licenseHolder : null,
      showLicense,
      legalNote,
      showLegalNote,
      signerName,
      signerRole,
      signerLicense,
    },
  };
}
