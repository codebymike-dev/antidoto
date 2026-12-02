// Argumentación, tiempos por código y exposición de las obras (fase 9 de
// docs/plan-construccion-3d.md). Lógica pura, sin base ni red, para probarla con node --test y
// validar lo mismo en el servidor y en el navegador.

/** Tiempo para construir que el admin le pone a cada código de reto (segundos). */
export const BUILD_TIME = { min: 30, max: 7200 } as const;
/** Segundos que tiene cada persona o equipo para exponer su obra. */
export const EXPO_TIME = { min: 15, max: 900, default: 60 } as const;
/** "Un par de párrafos": ni una línea suelta ni una carta. */
export const ARGUMENT = { min: 200, max: 2000 } as const;

export type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

/**
 * Lo que llega del formulario del admin: minutos (admite medios, 1,5 = 90 s) o la casilla
 * "Sin reloj". Devuelve segundos, o null si el reto va sin reloj.
 */
export function parseBuildTime(minutes: unknown, noClock: boolean): Parsed<number | null> {
  if (noClock) return { ok: true, value: null };
  const raw = String(minutes ?? "").trim().replace(",", ".");
  if (!raw) return { ok: false, error: "Escribe cuántos minutos hay para construir, o marca \"Sin reloj\"." };
  const n = Number(raw);
  if (!Number.isFinite(n)) return { ok: false, error: "El tiempo para construir no es un número." };
  const seconds = Math.round(n * 60);
  if (seconds < BUILD_TIME.min || seconds > BUILD_TIME.max) {
    return { ok: false, error: `El tiempo para construir va de ${BUILD_TIME.min / 60} a ${BUILD_TIME.max / 60} minutos.` };
  }
  return { ok: true, value: seconds };
}

export function parseExpoTime(seconds: unknown): Parsed<number> {
  const raw = String(seconds ?? "").trim();
  const n = Number(raw);
  if (!raw || !Number.isInteger(n)) return { ok: false, error: "El tiempo para exponer va en segundos enteros." };
  if (n < EXPO_TIME.min || n > EXPO_TIME.max) return { ok: false, error: `El tiempo para exponer va de ${EXPO_TIME.min} a ${EXPO_TIME.max} segundos.` };
  return { ok: true, value: n };
}

/** Lleva un valor al rango del tiempo de exposición (los botones de +15 y -15 del proyector). */
export const clampExpo = (n: number) => Math.min(EXPO_TIME.max, Math.max(EXPO_TIME.min, Math.round(n)));

/**
 * Tiempo vigente de un reto: el del código si el admin lo cambió (null = sin reloj), si no el
 * del reto. `override` undefined = el código no tiene fila propia.
 */
export function effectiveTimeLimit(defLimit: number | null, override: number | null | undefined): number | null {
  return override === undefined ? defLimit : override;
}

/**
 * La argumentación de una obra: se respetan los párrafos (un salto de línea en blanco entre
 * uno y otro) y se limpian los espacios de más dentro de cada línea.
 */
export function cleanArgument(v: unknown): string {
  return String(v ?? "")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[ \t\f\v ]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function validateArgument(v: unknown): Parsed<string> {
  const text = cleanArgument(v);
  if (!text) return { ok: false, error: "Escribe la argumentación de tu obra: qué construiste y por qué." };
  if (text.length < ARGUMENT.min) return { ok: false, error: `La argumentación necesita al menos ${ARGUMENT.min} caracteres (lleva ${text.length}). Cuenta qué representa cada parte.` };
  if (text.length > ARGUMENT.max) return { ok: false, error: `La argumentación admite máximo ${ARGUMENT.max} caracteres.` };
  return { ok: true, value: text };
}

/** Los párrafos de una argumentación, para pintarlos como <p>. */
export const paragraphs = (text: string | null | undefined): string[] =>
  (text ?? "")
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

export interface GridFit {
  cols: number;
  rows: number;
  /** Ancho de cada tarjeta en px (el alto sale del aspecto). */
  tile: number;
  /** No caben todas sin bajar del tamaño mínimo: la cuadrícula se desplaza. */
  scroll: boolean;
}

/**
 * Cuántas columnas usar para que todas las obras quepan en la pantalla del proyector con las
 * tarjetas lo más grandes posible. `aspect` es alto / ancho de cada tarjeta (con su rótulo). Si ni
 * así caben sin bajar de `minTile`, se usan las columnas de ese tamaño y la cuadrícula se desplaza.
 */
export function fitGrid(n: number, width: number, height: number, opts: { aspect: number; gap: number; minTile: number }): GridFit {
  const { aspect, gap, minTile } = opts;
  if (n <= 0 || width <= 0 || height <= 0) return { cols: 1, rows: 0, tile: Math.max(0, width), scroll: false };
  let best: GridFit | null = null;
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols);
    const byWidth = (width - gap * (cols - 1)) / cols;
    const byHeight = (height - gap * (rows - 1)) / rows / aspect;
    const tile = Math.floor(Math.min(byWidth, byHeight));
    if (!best || tile > best.tile) best = { cols, rows, tile, scroll: false };
  }
  if (best!.tile >= minTile) return best!;
  const cols = Math.max(1, Math.floor((width + gap) / (minTile + gap)));
  return { cols, rows: Math.ceil(n / cols), tile: Math.floor((width - gap * (cols - 1)) / cols), scroll: true };
}

/** 75 -> "1:15". */
export function formatClock(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Para los rótulos: 90 -> "1 min 30 s", 120 -> "2 min", 45 -> "45 s". */
export function durationLabel(seconds: number): string {
  if (seconds < 60) return `${seconds} s`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return s ? `${m} min ${s} s` : `${m} min`;
}
