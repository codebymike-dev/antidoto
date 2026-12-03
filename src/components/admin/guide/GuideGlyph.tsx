// Ícono animado de cada guía en el panel (pedido del 2026-12-02): un gesto mínimo que adelanta de
// qué trata el recorrido. Decorativo: el título de la guía va al lado.

import s from "./guide.module.css";

export default function GuideGlyph({ id }: { id: string }) {
  switch (id) {
    case "crear-empresa":
      return (
        <span className={s.gRow} style={{ alignItems: "flex-end", height: 18 }}>
          <span className={s.gBar} style={{ width: 6, height: 10, background: "#80DCFF" }} />
          <span className={s.gBar} style={{ width: 6, height: 18, background: "#3BC8F3", animationDelay: "0.15s" }} />
          <span className={s.gBar} style={{ width: 6, height: 14, background: "#1C99CA", animationDelay: "0.3s" }} />
        </span>
      );
    case "asignar-actividad":
      return (
        <span className={s.gRow} style={{ gap: 2 }}>
          {["K", "7", "Q"].map((c, i) => (
            <span key={c} className={s.gFlap} style={{ animationDelay: `${i * 0.12}s` }}>
              {c}
            </span>
          ))}
        </span>
      );
    case "compartir-codigo":
      return (
        <span style={{ position: "relative", display: "flex" }}>
          <svg width="22" height="22" viewBox="0 0 28 28" fill="#3BC8F3">
            <rect x="3" y="3" width="8" height="8" rx="1.5" />
            <rect x="17" y="3" width="8" height="8" rx="1.5" />
            <rect x="3" y="17" width="8" height="8" rx="1.5" />
            <rect x="17" y="17" width="3" height="3" />
            <rect x="22" y="22" width="3" height="3" />
            <rect x="17" y="22" width="3" height="3" fill="#80DCFF" />
          </svg>
          <span className={s.gScan} />
        </span>
      );
    case "ver-resultados":
      return (
        <span className={s.gRow} style={{ alignItems: "flex-end", height: 20 }}>
          <span className={s.gBar} style={{ width: 5, height: 9, background: "#80DCFF" }} />
          <span className={s.gBar} style={{ width: 5, height: 20, background: "#3BC8F3", animationDelay: "0.12s" }} />
          <span className={s.gBar} style={{ width: 5, height: 14, background: "#1C99CA", animationDelay: "0.24s" }} />
          <span className={s.gBar} style={{ width: 5, height: 17, background: "#80DCFF", animationDelay: "0.36s" }} />
        </span>
      );
    case "editar-textos":
      return (
        <span style={{ position: "relative", width: 22, display: "flex", flexDirection: "column", gap: 4 }}>
          <span style={{ height: 3, width: 22, borderRadius: 2, background: "#3C4E57" }} />
          <span className={s.gType} style={{ height: 3, width: 17, borderRadius: 2, background: "#3BC8F3" }} />
          <span style={{ height: 3, width: 13, borderRadius: 2, background: "#3C4E57" }} />
          <span className={s.gCaret} />
        </span>
      );
    case "juego-en-vivo":
      return (
        <span style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 3 }}>
          {["#3BC8F3", "#80DCFF", "#1C99CA", "#80DCFF", "#3BC8F3", "#E07A1F"].map((c, i) => (
            <span key={i} className={s.gPop} style={{ width: 6, height: 6, borderRadius: "50%", background: c, animationDelay: `${i * 0.12}s` }} />
          ))}
        </span>
      );
    case "marca-empresa":
      return (
        <span style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 3 }}>
          <span className={s.gSwatch} style={{ width: 20, height: 10, borderRadius: 3 }} />
          <span className={s.gRow} style={{ gap: 2 }}>
            <span style={{ width: 5, height: 5, borderRadius: 1.5, background: "#3BC8F3" }} />
            <span style={{ width: 5, height: 5, borderRadius: 1.5, background: "#E07A1F" }} />
            <span style={{ width: 5, height: 5, borderRadius: 1.5, background: "#8FD3B0" }} />
          </span>
        </span>
      );
    case "acceso-portal":
      return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#3BC8F3" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <g className={s.gKey}>
            <circle cx="8" cy="12" r="3.5" />
            <path d="M11.5 12H20M17 12v3M20 12v2" />
          </g>
        </svg>
      );
    default:
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#3BC8F3" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 12h14M13 6l6 6-6 6" />
        </svg>
      );
  }
}
