// Geometría del trazo que une el globo de la guía con el elemento iluminado (pedido del
// 2026-12-02). Lógica pura: el asistente la llama con las cajas que mide en la pantalla.

export interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export interface Connector {
  /** Trazo SVG (curva) desde el globo hasta el borde del elemento. */
  d: string;
  /** Dónde sale, en el borde del globo. */
  ax: number;
  ay: number;
  /** Dónde llega, junto al elemento. */
  bx: number;
  by: number;
}

const GAP = 8;
const INSET = 28;

function clamp(v: number, min: number, max: number) {
  return max < min ? (min + max) / 2 : Math.max(min, Math.min(max, v));
}

/**
 * Curva que sale del borde del globo que da hacia el elemento y llega a su borde más cercano.
 * Sin trazo (null) si se tocan o se montan: no habría nada que señalar.
 */
export function connector(hole: Rect, coach: Rect): Connector | null {
  const hRight = hole.left + hole.width;
  const hBottom = hole.top + hole.height;
  const cRight = coach.left + coach.width;
  const cBottom = coach.top + coach.height;
  const hcx = hole.left + hole.width / 2;
  const hcy = hole.top + hole.height / 2;

  let ax: number, ay: number, bx: number, by: number, d: string;
  if (coach.top >= hBottom + GAP || cBottom <= hole.top - GAP) {
    const below = coach.top >= hBottom + GAP;
    ax = clamp(hcx, coach.left + INSET, cRight - INSET);
    ay = below ? coach.top : cBottom;
    bx = hcx;
    by = below ? hBottom + 4 : hole.top - 4;
    const k = Math.max(16, Math.abs(ay - by) / 2) * (below ? 1 : -1);
    d = `M${r(ax)} ${r(ay)} C${r(ax)} ${r(ay - k)}, ${r(bx)} ${r(by + k)}, ${r(bx)} ${r(by)}`;
  } else if (coach.left >= hRight + GAP || cRight <= hole.left - GAP) {
    const right = coach.left >= hRight + GAP;
    ax = right ? coach.left : cRight;
    ay = clamp(hcy, coach.top + INSET, cBottom - INSET);
    bx = right ? hRight + 4 : hole.left - 4;
    by = hcy;
    const k = Math.max(16, Math.abs(ax - bx) / 2) * (right ? 1 : -1);
    d = `M${r(ax)} ${r(ay)} C${r(ax - k)} ${r(ay)}, ${r(bx + k)} ${r(by)}, ${r(bx)} ${r(by)}`;
  } else {
    return null;
  }
  if (Math.hypot(ax - bx, ay - by) < 10) return null;
  return { d, ax: r(ax), ay: r(ay), bx: r(bx), by: r(by) };
}

function r(v: number) {
  return Math.round(v * 10) / 10;
}
