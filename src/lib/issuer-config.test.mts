import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_ISSUER, licenseDateText, licenseLine, parseIssuerForm, validLicenseDate } from "./issuer-config.ts";

const TODAY = new Date("2026-12-04T12:00:00Z");

function form(values: Record<string, string>) {
  const base: Record<string, string> = {
    title: "Certificado de participación",
    legalName: "ANTIDOTO S.A.S.",
    nit: "901.777.384-6",
    licenseResolution: "36081-2026",
    showLicense: "1",
    legalNote: "Educación informal.",
    showLegalNote: "1",
  };
  const all = { ...base, ...values };
  return (key: string) => all[key] ?? null;
}

test("la fecha de la resolución sale en palabras y sin zona horaria", () => {
  assert.equal(licenseDateText("2026-03-01"), "1 de marzo de 2026");
  assert.equal(licenseDateText("ayer"), "ayer");
});

test("solo valen fechas que existen y no están en el futuro", () => {
  assert.equal(validLicenseDate("2026-02-30", TODAY), false);
  assert.equal(validLicenseDate("2027-01-01", TODAY), false);
  assert.equal(validLicenseDate("2026-03-12", TODAY), true);
});

test("la línea de la licencia no repite la palabra resolución", () => {
  const line = licenseLine({ licenseResolution: "Resolución 36081-2026", licenseDate: "2026-03-12", licenseAuthority: "Secretaría Distrital de Salud de Bogotá" });
  assert.equal(line, "Licencia SST Res. 36081-2026 del 12 de marzo de 2026, Secretaría Distrital de Salud de Bogotá");
  assert.equal(licenseLine({ ...DEFAULT_ISSUER, licenseResolution: null }), null);
});

test("un formulario completo se guarda limpio", () => {
  const parsed = parseIssuerForm(form({ signerName: "  Ana   Gómez ", signerRole: "Profesional en SST" }), TODAY);
  assert.ok(parsed.ok);
  if (parsed.ok) {
    assert.equal(parsed.value.signerName, "Ana Gómez");
    assert.equal(parsed.value.licenseDate, null);
    assert.equal(parsed.value.showLicense, true);
  }
});

test("mostrar la licencia exige el número de resolución", () => {
  const parsed = parseIssuerForm(form({ licenseResolution: "" }), TODAY);
  assert.equal(parsed.ok, false);
  if (!parsed.ok) assert.equal(parsed.field, "licenseResolution");
  assert.ok(parseIssuerForm(form({ licenseResolution: "", showLicense: "" }), TODAY).ok);
});

test("el NIT solo lleva números, puntos y guion", () => {
  const parsed = parseIssuerForm(form({ nit: "NIT 901" }), TODAY);
  assert.equal(parsed.ok, false);
  if (!parsed.ok) assert.equal(parsed.field, "nit");
});

test("cargo sin nombre de quien firma no vale", () => {
  const parsed = parseIssuerForm(form({ signerRole: "Gerente" }), TODAY);
  assert.equal(parsed.ok, false);
  if (!parsed.ok) assert.equal(parsed.field, "signerName");
});

test("un titular igual a la razón social no se repite", () => {
  const parsed = parseIssuerForm(form({ licenseHolder: "antidoto s.a.s." }), TODAY);
  assert.ok(parsed.ok && parsed.value.licenseHolder === null);
});
