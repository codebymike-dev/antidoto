import "server-only";
import { randomBytes } from "node:crypto";
import { one } from "./db";
import { CODE_LENGTH } from "./codes";

// Sin 0/O ni 1/I, que se confunden al dictar o copiar el código. Son 32 símbolos:
// byte % 32 no tiene sesgo. 6 caracteres dan ~1.000 millones de combinaciones, así
// que conocer la misión y la empresa ya no basta para adivinar un código.
const CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

function randomCodeSuffix(length = 6): string {
  return Array.from(randomBytes(length), (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join("");
}

/**
 * Código corto de 6 caracteres. No choca con otro código ni con el último tramo de un
 * código largo de antes (MI-JUAN-SJAN3E), que también se acepta escrito corto.
 */
export async function uniqueCode(): Promise<string | null> {
  for (let attempt = 0; attempt < 10; attempt++) {
    const candidate = randomCodeSuffix(CODE_LENGTH);
    const taken = await one("SELECT 1 FROM activity_codes WHERE code = ? OR (SUBSTR(code, -7, 1) = '-' AND SUBSTR(code, -6) = ?)", [
      candidate,
      candidate,
    ]);
    if (!taken) return candidate;
  }
  return null;
}
