// Escenas animadas del globo de la guía (pedido del 2026-12-02). Cada una muestra en 4 segundos lo
// que pide el paso: un cursor de muestra toca, se escribe, se elige, aparece el resultado. Todas
// comparten el cursor, la paleta y el ritmo para que se sientan un solo sistema. Son decorativas
// (el texto del paso ya lo explica), así que van ocultas para los lectores de pantalla.

import type { CSSProperties, ReactNode } from "react";
import type { GuideScene as SceneId } from "@/lib/admin-guides";
import s from "./scenes.module.css";

interface Props {
  scene: SceneId;
  /** Guía a la que pertenece el paso: algunas escenas cambian el ejemplo según la guía. */
  guideId: string;
  /** Texto del botón que pide el paso (lo que va entre «» en la explicación). */
  label?: string;
}

export default function GuideScene({ scene, guideId, label }: Props) {
  return (
    <div className={s.stage} aria-hidden>
      <div className={s.inner}>{draw(scene, guideId, label)}</div>
    </div>
  );
}

/** El texto entre «» de la explicación del paso: es el botón que hay que tocar. */
export function buttonLabel(body: string): string | undefined {
  const m = body.match(/«([^»]{1,40})»/);
  return m?.[1];
}

// --- Piezas comunes ------------------------------------------------------------------------------

type Vars = CSSProperties & Record<`--${string}`, string>;

function Cursor({ x, y, sx = 230, sy = 128 }: { x: number; y: number; sx?: number; sy?: number }) {
  const vars: Vars = { "--x": `${x}px`, "--y": `${y}px`, "--sx": `${sx}px`, "--sy": `${sy}px` };
  return (
    <svg className={s.cursor} style={vars} viewBox="0 0 24 24">
      <path d="M5 3l14 8-6 1.6L10 19z" fill="#0F181D" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

function Ripple({ x, y }: { x: number; y: number }) {
  return <span className={s.ripple} style={{ left: x, top: y }} />;
}

function Ok({ size = 20, className, draw = false, style }: { size?: number; className?: string; draw?: boolean; style?: CSSProperties }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" style={{ flex: "none", ...style }}>
      <circle cx="12" cy="12" r="10" fill="#1F8A4C" />
      <path
        className={draw ? s.stroke : undefined}
        d="M7 12.5l3.2 3.2L17 9"
        pathLength={1}
        stroke="#fff"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function Flaps({ text, w, h, font, className, step = 0.08 }: { text: string; w: number; h: number; font: number; className: string; step?: number }) {
  return (
    <span className={s.flips}>
      {text.split("").map((c, i) => (
        <span key={i} className={`${s.tile} ${s.cal} ${className}`} style={{ width: w, height: h, fontSize: font, animationDelay: `${i * step}s` }}>
          {c}
        </span>
      ))}
    </span>
  );
}

function Abs({ x, y, w, h, className = "", style, children }: { x: number; y: number; w?: number; h?: number; className?: string; style?: CSSProperties; children?: ReactNode }) {
  return (
    <div className={`${s.abs} ${className}`} style={{ left: x, top: y, width: w, height: h, ...style }}>
      {children}
    </div>
  );
}

function Card({ x, y, w, h, className = "", style, children }: { x: number; y: number; w: number; h: number; className?: string; style?: CSSProperties; children?: ReactNode }) {
  return (
    <div className={`${s.card} ${className}`} style={{ left: x, top: y, width: w, height: h, ...style }}>
      {children}
    </div>
  );
}

const thumbs = {
  green: "linear-gradient(135deg, #C9EEDB, #8FD3B0)",
  coffee: "linear-gradient(135deg, #F3D9B5, #C98F52)",
  blue: "linear-gradient(135deg, #CFE3FA, #8DB4E8)",
};

const row: CSSProperties = { display: "flex", alignItems: "center", gap: 8 };

// --- Las escenas ---------------------------------------------------------------------------------

function draw(scene: SceneId, guideId: string, label?: string): ReactNode {
  switch (scene) {
    case "tocar":
      return (
        <>
          <span className={`${s.btn} ${s.press}`} style={{ left: 22, top: 49, minWidth: 100 }}>
            {label ?? "Toca aquí"}
          </span>
          <Ripple x={66} y={66} />
          <Card x={194} y={12} w={118} h={108} className={s.sheet} style={{ padding: 12, display: "flex", flexDirection: "column", gap: 8 }}>
            <span className={s.ln} style={{ width: "60%", background: "#0F181D", opacity: 0.8 }} />
            <span className={s.ln} style={{ height: 14 }} />
            <span className={s.ln} style={{ height: 14 }} />
            <span className={s.ln} style={{ width: "70%", height: 14, background: "#3BC8F3" }} />
          </Card>
          <Cursor x={66} y={66} sx={210} sy={128} />
        </>
      );

    case "escribir": {
      const game = guideId === "juego-en-vivo";
      return (
        <>
          <span className={s.label} style={{ left: 22, top: 22 }}>
            {game ? "Nombre del juego" : "Nombre de la empresa"}
          </span>
          <Card x={20} y={40} w={284} h={44} className={s.ring} style={{ border: "2px solid #3BC8F3", display: "flex", alignItems: "center", padding: "0 12px", fontSize: 13, fontWeight: 600 }}>
            <span className={s.type} style={{ whiteSpace: "nowrap" }}>
              {game ? "Quiz de seguridad vial" : "Constructora Andina"}
            </span>
            <span className={s.caret} />
          </Card>
          {game ? (
            <>
              <span className={`${s.chip} ${s.late}`} style={{ left: 20, top: 98, background: "#fff", color: "#3C5560" }}>
                Todas las empresas
              </span>
              <span className={`${s.chip} ${s.chipInk} ${s.late}`} style={{ left: 150, top: 98, animationDelay: "0.15s" }}>
                Solo Constructora Andina
              </span>
            </>
          ) : (
            <span className={`${s.chip} ${s.chipInk} ${s.late}`} style={{ left: 20, top: 98 }}>
              Así sale en códigos, pantallas e informes
            </span>
          )}
        </>
      );
    }

    case "logo":
      return (
        <>
          <Card x={22} y={18} w={130} h={84} style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
            <span className={s.drop} style={{ width: 40, height: 40, borderRadius: 10, background: "#0F181D", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinejoin="round">
                <path d="M3 20l6-11 4 6 3-4 5 9z" />
              </svg>
            </span>
          </Card>
          <Card x={172} y={18} w={130} h={84} style={{ background: "#0F181D", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <span className={s.drop} style={{ width: 40, height: 40, borderRadius: 10, background: "#fff", display: "flex", alignItems: "center", justifyContent: "center", animationDelay: "0.12s" }}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#0F181D" strokeWidth="2" strokeLinejoin="round">
                <path d="M3 20l6-11 4 6 3-4 5 9z" />
              </svg>
            </span>
          </Card>
          <span className={s.label} style={{ left: 22, top: 110 }}>
            Para fondo claro
          </span>
          <span className={s.label} style={{ left: 172, top: 110 }}>
            Para fondo oscuro
          </span>
          <Ok size={22} className={`${s.abs} ${s.after}`} style={{ left: 141, top: 8 }} />
        </>
      );

    case "colores":
      return (
        <>
          <span className={s.label} style={{ left: 22, top: 18 }}>
            Color principal
          </span>
          <Abs x={22} y={36} style={{ display: "flex", gap: 8 }}>
            {["#1C99CA", "#1F8A4C", "#7A4FD0", "#E07A1F"].map((c, i) => (
              <span key={c} className={i === 2 ? s.swatchPick : undefined} style={{ width: 26, height: 26, borderRadius: 8, background: c }} />
            ))}
          </Abs>
          <span className={`${s.chip} ${s.chipInk} ${s.late}`} style={{ left: 170, top: 38 }}>
            Sacados de tu logo
          </span>
          <Card x={22} y={78} w={280} h={44} style={{ display: "flex", alignItems: "center", gap: 10, padding: "0 10px" }}>
            <span className={s.tint} style={{ width: 80, height: 26, borderRadius: 8, color: "#fff", fontSize: 11, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center" }}>
              Empezar
            </span>
            <span className={s.tintSoft} style={{ padding: "4px 10px", borderRadius: 999, fontSize: 11, fontWeight: 600 }}>
              Estación 1
            </span>
            <span className={s.tint} style={{ marginLeft: "auto", width: 60, height: 8, borderRadius: 4 }} />
          </Card>
          <Cursor x={103} y={49} sx={250} sy={128} />
        </>
      );

    case "bienvenida":
      return (
        <Card x={62} y={14} w={200} h={104} style={{ padding: "14px 16px" }}>
          <div className={s.cal} style={{ fontSize: 18 }}>
            Hola, Laura
          </div>
          <div style={{ marginTop: 10, padding: "8px 12px", borderRadius: "12px 12px 12px 4px", background: "#E3F6FC", color: "#0C5C7D", fontSize: 12, fontWeight: 600, whiteSpace: "nowrap" }}>
            <span className={s.typeLate} style={{ display: "inline-block" }}>
              Gracias por cuidarte
            </span>
            <span className={s.caret} />
          </div>
          <span className={s.ln} style={{ marginTop: 10, width: "60%" }} />
        </Card>
      );

    case "guardar":
      return (
        <>
          <Card x={20} y={14} w={190} h={104} style={{ padding: 14, display: "flex", flexDirection: "column", gap: 7 }}>
            <span className={s.ln} style={{ width: "50%" }} />
            <span className={s.ln} style={{ height: 12 }} />
            <span className={s.ln} style={{ height: 12, width: "80%" }} />
          </Card>
          <span className={`${s.btn} ${s.btnBrand} ${s.press}`} style={{ left: 34, top: 76, height: 30 }}>
            Guardar cambios
          </span>
          <Ripple x={84} y={91} />
          <span className={`${s.chip} ${s.chipOk} ${s.after}`} style={{ left: 218, top: 52 }}>
            <Ok size={14} /> Guardado
          </span>
          <Cursor x={84} y={91} sx={240} sy={130} />
        </>
      );

    case "empresa-creada":
      return (
        <>
          <Card x={20} y={18} w={186} h={96} className={s.early} style={{ padding: 14 }}>
            <div style={row}>
              <span style={{ width: 26, height: 26, borderRadius: 8, background: "#E07A1F" }} />
              <span className={s.cal} style={{ fontSize: 14 }}>
                Constructora Andina
              </span>
            </div>
            <span className={s.ln} style={{ marginTop: 14, width: "80%" }} />
            <span className={s.ln} style={{ marginTop: 8, width: "55%" }} />
          </Card>
          <Ok size={24} className={`${s.abs} ${s.after}`} style={{ left: 194, top: 8 }} />
          <span className={`${s.btn} ${s.late}`} style={{ left: 214, top: 50, height: 30, padding: "0 10px", fontSize: 11 }}>
            ＋ Asignar
          </span>
        </>
      );

    case "empresa-elegida":
      return (
        <>
          <span className={`${s.chip} ${s.chipInk} ${s.chipIn} ${s.transient}`} style={{ left: 20, top: 14 }}>
            Constructora Andina
          </span>
          <span className={`${s.chip} ${s.chipOk} ${s.after}`} style={{ right: 16, top: 16 }}>
            Ya viene elegida
          </span>
          <Card x={20} y={64} w={284} h={44} className={s.ring} style={{ border: "2px solid #3BC8F3", display: "flex", alignItems: "center", gap: 8, padding: "0 12px" }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#0C5C7D" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 21V5a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v16M15 9h4a1 1 0 0 1 1 1v11M3 21h18" />
            </svg>
            <span className={s.fadeIn} style={{ fontSize: 12.5, fontWeight: 600 }}>
              Constructora Andina
            </span>
            <span style={{ marginLeft: "auto", display: "flex" }}>
              <Ok draw />
            </span>
          </Card>
        </>
      );

    case "elegir-actividad":
      return (
        <>
          {[thumbs.green, thumbs.coffee, thumbs.blue].map((bg, i) => (
            <Card key={i} x={22 + i * 96} y={16} w={88} h={66} className={i === 1 ? s.picked : s.dim} style={{ padding: 6 }}>
              <div style={{ height: 30, borderRadius: 6, background: bg }} />
              <span className={s.ln} style={{ marginTop: 6, width: "80%" }} />
            </Card>
          ))}
          <Abs x={22} y={96} w={280} style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ fontSize: 11, fontWeight: 600, color: "#0C5C7D", whiteSpace: "nowrap" }}>5 estaciones, en orden</span>
            <span style={{ position: "relative", flex: 1, display: "flex", justifyContent: "space-between" }}>
              <span className={s.abs} style={{ left: 0, right: 0, top: 6, height: 2, background: "#BFE6F3" }} />
              {[0, 1, 2, 3, 4].map((i) => (
                <span key={i} className={s.dot} style={{ position: "relative", width: 14, height: 14, borderRadius: "50%", border: "2px solid #1C99CA", boxSizing: "border-box", animationDelay: `${i * 0.16}s` }} />
              ))}
            </span>
          </Abs>
          <Cursor x={152} y={46} sx={230} sy={128} />
        </>
      );

    case "kit":
      return (
        <>
          <span className={s.label} style={{ left: 124, top: 20 }}>
            Piezas de la caja
          </span>
          <Abs x={22} y={30} w={84} h={78} style={{ borderRadius: 10, background: "#C98F52", display: "flex", alignItems: "flex-end", justifyContent: "center", paddingBottom: 10, boxSizing: "border-box" }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: "#fff" }}>Caja 1</span>
          </Abs>
          <Abs x={22} y={30} w={84} h={14} style={{ borderRadius: "10px 10px 0 0", background: "#A8733F" }} />
          {[
            ["#E0553B", "×6"],
            ["#F2C230", "×4"],
            ["#1C99CA", "×8"],
            ["#1F8A4C", "×2"],
          ].map(([c, n], i) => (
            <Abs key={c} x={124 + i * 46} y={46} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6, animationDelay: `${0.2 + i * 0.12}s` }} className={s.brick}>
              <span style={{ position: "relative", width: 34, height: 20, borderRadius: 4, background: c }}>
                <span className={s.abs} style={{ left: 6, top: -5, width: 8, height: 5, borderRadius: "3px 3px 0 0", background: c }} />
                <span className={s.abs} style={{ left: 20, top: -5, width: 8, height: 5, borderRadius: "3px 3px 0 0", background: c }} />
              </span>
              <span style={{ fontSize: 11, fontWeight: 700, color: "#3C5560" }}>{n}</span>
            </Abs>
          ))}
        </>
      );

    case "fecha":
      return (
        <>
          <span className={s.label} style={{ left: 20, top: 14, color: "#0C5C7D" }}>
            Diciembre
          </span>
          <Abs x={20} y={34} w={178} style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: 4, fontSize: 10, fontWeight: 600, color: "#3C5560" }}>
            {Array.from({ length: 21 }, (_, i) => i + 8).map((n) => (
              <span key={n} className={n === 15 ? s.day : undefined} style={{ height: 22, borderRadius: 6, background: n === 15 ? undefined : "#fff", display: "flex", alignItems: "center", justifyContent: "center" }}>
                {n}
              </span>
            ))}
          </Abs>
          <Abs x={214} y={28} w={100} className={s.after}>
            <div style={{ fontSize: 10.5, color: "#3C5560", lineHeight: 1.3 }}>Último día para jugar</div>
            <div className={s.cal} style={{ fontSize: 26, color: "#0C5C7D", marginTop: 4 }}>
              15 dic
            </div>
          </Abs>
          <Abs x={214} y={92} w={100} style={{ fontSize: 9.5, lineHeight: 1.35, color: "#4E6872" }}>
            Vacío: sirve hasta que lo pauses
          </Abs>
          <Cursor x={31} y={71} sx={150} sy={128} />
        </>
      );

    case "datos":
      return (
        <>
          <Card x={18} y={14} w={150} h={104} style={{ padding: "9px 11px", fontSize: 12, lineHeight: 1.55, fontWeight: 600 }}>
            <div style={{ fontSize: 10, color: "#4E6872", marginBottom: 2 }}>Cargo</div>
            {["Operario", "Supervisora", "Conductor"].map((t, i) => (
              <div key={t} className={s.type} style={{ animationDelay: `${i * 0.5}s` }}>
                {t}
              </div>
            ))}
          </Card>
          <span className={s.label} style={{ left: 182, top: 16 }}>
            Departamento y municipio
          </span>
          <span className={`${s.chip} ${s.late}`} style={{ left: 182, top: 38, background: "#fff", boxShadow: "0 4px 10px rgba(12,92,125,.1)", color: "#0F181D" }}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#1C99CA" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11z" />
              <circle cx="12" cy="10" r="2.5" />
            </svg>
            Antioquia
          </span>
          <span className={`${s.chip} ${s.chipInk} ${s.late}`} style={{ left: 196, top: 76, animationDelay: "0.25s" }}>
            Medellín
          </span>
        </>
      );

    case "crear-codigo":
      return (
        <>
          <span className={`${s.btn} ${s.btnBrand} ${s.press}`} style={{ left: 20, top: 12, height: 30, fontSize: 11 }}>
            Asignar y crear código
          </span>
          <Ripple x={80} y={27} />
          <span className={`${s.chip} ${s.chipOk} ${s.late}`} style={{ right: 16, top: 16 }}>
            Código listo
          </span>
          <Abs x={20} y={58}>
            <Flaps text="K7QM2P" w={40} h={54} font={28} className={s.flip} step={0.1} />
          </Abs>
          <Cursor x={80} y={27} sx={230} sy={128} />
        </>
      );

    case "codigo":
      return (
        <>
          <Abs x={20} y={34} w={160} h={64} style={{ borderRadius: 10, background: "#0F181D", color: "#fff", padding: "9px 12px", boxSizing: "border-box" }}>
            <div style={{ fontSize: 9.5, color: "#80DCFF", fontWeight: 600, letterSpacing: 0.5 }}>CÓDIGO</div>
            <div className={s.cal} style={{ fontSize: 21, letterSpacing: 1.5, marginTop: 2 }}>
              K7QM2P
            </div>
          </Abs>
          <CopyBadge x={152} y={40} />
          <span className={`${s.chip} ${s.chipInk} ${s.after} ${s.transient}`} style={{ left: 96, top: 10, fontSize: 10, padding: "3px 8px" }}>
            Copiado
          </span>
          <span className={`${s.abs} ${s.cal} ${s.fly}`} style={{ left: 40, top: 52, padding: "3px 8px", borderRadius: 6, background: "#3BC8F3", color: "#0F181D", fontSize: 13 }}>
            K7QM2P
          </span>
          <Phone x={236} y={10}>
            <div style={{ width: "100%", height: 20, borderRadius: 5, background: "#EEF9FD", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <span className={`${s.cal} ${s.late}`} style={{ fontSize: 10, letterSpacing: 0.5 }}>
                K7QM2P
              </span>
            </div>
            <Ok size={22} className={s.late} />
          </Phone>
          <Cursor x={163} y={51} sx={200} sy={128} />
        </>
      );

    case "copiar":
      return (
        <>
          <Abs x={22} y={36} w={200} h={52} style={{ borderRadius: 11, background: "#0F181D", display: "flex", alignItems: "center", padding: "0 10px", boxSizing: "border-box" }}>
            <Flaps text="K7QM2P" w={20} h={30} font={16} className={s.flipEarly} step={0.06} />
          </Abs>
          <CopyBadge x={190} y={51} />
          <Ripple x={201} y={62} />
          <span className={`${s.chip} ${s.chipInk} ${s.after}`} style={{ left: 232, top: 51 }}>
            Copiado
          </span>
          <span className={s.abs} style={{ left: 22, top: 102, display: "flex", alignItems: "center", gap: 6, fontSize: 11, fontWeight: 600, color: "#3C5560" }}>
            <span className={s.live} style={{ width: 8, height: 8, borderRadius: "50%", background: "#1F8A4C" }} />
            Abierto · hasta el 15 dic
          </span>
          <Cursor x={201} y={62} sx={280} sy={128} />
        </>
      );

    case "qr":
      return (
        <>
          <Abs x={24} y={14} w={120} h={96} style={{ borderRadius: 10, background: "#0F181D", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <QrGlyph size={64} />
          </Abs>
          <Abs x={64} y={116} w={40} h={6} style={{ borderRadius: 3, background: "#BFDDE7" }} />
          <Abs x={144} y={34} w={56} h={60} className={s.beam} style={{ background: "linear-gradient(90deg, rgba(59,200,243,.6), transparent)", clipPath: "polygon(0 0, 100% 35%, 100% 65%, 0 100%)" }} />
          <div className={s.phoneIn} style={{ position: "absolute", left: 200, top: 8 }}>
            <Phone x={0} y={0} relative>
              <span className={`${s.abs} ${s.scan}`} style={{ left: 6, right: 6, top: 30, height: 2, background: "#3BC8F3", boxShadow: "0 0 8px #3BC8F3" }} />
              <Ok size={26} className={s.late} />
              <span className={`${s.cal} ${s.late}`} style={{ fontSize: 10 }}>
                ¡Adentro!
              </span>
            </Phone>
          </div>
        </>
      );

    case "opciones":
      return (
        <>
          <span className={s.label} style={{ left: 22, top: 22 }}>
            Estado
          </span>
          <span className={s.abs} style={{ left: 22, top: 40, display: "flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 600 }}>
            <span className={s.paused} style={{ width: 10, height: 10, borderRadius: "50%" }} />
            Código
          </span>
          <Card x={116} y={14} w={188} h={104} style={{ padding: "12px 10px" }}>
            <span className={`${s.abs} ${s.slideHi}`} style={{ left: 6, right: 6, top: 10, height: 26, borderRadius: 8, background: "#E3F6FC" }} />
            {[
              ["M8 5v14M16 5v14", "Pausar"],
              ["M3 10h18M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z", "Cambiar último día"],
              ["M3 7h18M5 7v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7M9 7V4h6v3", "Quitar (se archiva)"],
            ].map(([d, t]) => (
              <div key={t} style={{ position: "relative", height: 26, display: "flex", alignItems: "center", gap: 8, padding: "0 8px", fontSize: 11.5, fontWeight: 600, color: "#0F181D" }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#0C5C7D" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d={d} />
                </svg>
                {t}
              </div>
            ))}
          </Card>
        </>
      );

    case "avance":
      return (
        <Card x={20} y={12} w={284} h={108} style={{ padding: "10px 14px" }}>
          <div style={{ ...row, fontSize: 11, fontWeight: 700, color: "#0C5C7D" }}>
            <span className={s.live} style={{ width: 8, height: 8, borderRadius: "50%", background: "#E0553B" }} />
            En vivo · se actualiza solo
          </div>
          {[
            ["LR", 0.9, "#3BC8F3"],
            ["JM", 0.62, "#1C99CA"],
            ["AP", 0.34, "#80DCFF"],
          ].map(([who, pct, c], i) => (
            <div key={who as string} style={{ ...row, marginTop: 9 }}>
              <span className={s.cal} style={{ width: 20, height: 20, borderRadius: "50%", background: "#0F181D", color: "#fff", fontSize: 9, display: "flex", alignItems: "center", justifyContent: "center" }}>
                {who}
              </span>
              <span style={{ flex: 1, height: 8, borderRadius: 4, background: "#E3F6FC", overflow: "hidden" }}>
                <span className={s.fill} style={{ display: "block", width: `${(pct as number) * 100}%`, height: "100%", borderRadius: 4, background: c as string, animationDelay: `${i * 0.15}s` }} />
              </span>
            </div>
          ))}
        </Card>
      );

    case "visor":
      return (
        <>
          {[
            [4, "#E0553B"],
            [6, "#1C99CA"],
            [3, "#F2C230"],
          ].map(([n, c], k) => (
            <Card key={k} x={20 + k * 104} y={12} w={76} h={92} style={{ display: "flex", flexDirection: "column-reverse", alignItems: "center", padding: "8px 0", gap: 3 }}>
              {Array.from({ length: n as number }, (_, i) => (
                <span key={i} className={s.brick} style={{ width: 22 + ((i + k) % 3) * 8, height: 9, borderRadius: 2, background: c as string, animationDelay: `${(k * 0.18 + i * 0.22).toFixed(2)}s` }} />
              ))}
            </Card>
          ))}
          <span className={s.abs} style={{ left: 20, top: 112, display: "flex", alignItems: "center", gap: 6, fontSize: 10.5, fontWeight: 600, color: "#3C5560" }}>
            <span className={s.live} style={{ width: 8, height: 8, borderRadius: "50%", background: "#E0553B" }} />
            Las obras crecen mientras construyen
          </span>
        </>
      );

    case "certificado":
      return (
        <>
          <Card x={60} y={12} w={204} h={108} className={s.certUp} style={{ padding: 6 }}>
            <div style={{ height: "100%", border: "1.5px solid #80DCFF", borderRadius: 7, boxSizing: "border-box", padding: "10px 12px" }}>
              <div style={{ fontSize: 9, fontWeight: 700, letterSpacing: 1, color: "#1C99CA" }}>CERTIFICADO</div>
              <div className={s.cal} style={{ fontSize: 15, marginTop: 4 }}>
                Laura Restrepo
              </div>
              <span className={s.ln} style={{ marginTop: 8, width: "70%" }} />
              <span className={s.ln} style={{ marginTop: 6, width: "50%" }} />
            </div>
          </Card>
          <span className={`${s.abs} ${s.seal}`} style={{ left: 214, top: 64, width: 44, height: 44, borderRadius: "50%", border: "2.5px solid #1C99CA", color: "#1C99CA", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
          </span>
        </>
      );

    case "informe":
      return (
        <>
          <Abs x={26} y={22} h={88} style={{ display: "flex", alignItems: "flex-end", gap: 10 }}>
            {[
              [44, "#80DCFF"],
              [76, "#3BC8F3"],
              [58, "#1C99CA"],
              [88, "#0C5C7D"],
            ].map(([h, c], i) => (
              <span key={i} className={s.grow} style={{ width: 24, height: h as number, borderRadius: "6px 6px 3px 3px", background: c as string, animationDelay: `${i * 0.12}s` }} />
            ))}
          </Abs>
          <Abs x={22} y={112} w={280} h={2} style={{ background: "#BFDDE7" }} />
          <Abs x={214} y={84} w={74} h={22} style={{ border: "3px solid #0F181D", borderTop: 0, borderRadius: "0 0 8px 8px", boxSizing: "border-box" }} />
          <Abs x={226} y={30} w={50} h={62} className={s.docDrop} style={{ borderRadius: 6, background: "#fff", boxShadow: "0 6px 14px rgba(12,92,125,.16)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 5 }}>
            <span style={{ fontSize: 10, fontWeight: 700, color: "#fff", background: "#C2412B", padding: "1px 5px", borderRadius: 3 }}>PDF</span>
            <span className={s.ln} style={{ width: 30, height: 4 }} />
            <span className={s.ln} style={{ width: 24, height: 4 }} />
          </Abs>
        </>
      );

    case "filtros": {
      const chips = [
        ["Escenas", 22, 74],
        ["Construcción", 104, 100],
        ["En vivo", 212, 70],
      ] as const;
      const to: Vars = { "--to": "190px" };
      return (
        <>
          <span className={`${s.abs} ${s.chipMove}`} style={{ left: 22, top: 14, width: 74, height: 26, borderRadius: 999, background: "#fff", boxShadow: "0 0 0 2px #3BC8F3, 0 4px 10px rgba(12,92,125,.12)", ...to }} />
          {chips.map(([t, x, w]) => (
            <span key={t} className={s.abs} style={{ left: x, top: 14, width: w, height: 26, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 600, color: "#0F181D" }}>
              {t}
            </span>
          ))}
          {[thumbs.green, thumbs.coffee, thumbs.blue, thumbs.green].map((bg, i) => (
            <Card key={i} x={22 + i * 72} y={54} w={64} h={66} className={i === 1 || i === 2 ? s.out : undefined} style={{ padding: 5 }}>
              <div style={{ height: 34, borderRadius: 6, background: bg }} />
              <span className={s.ln} style={{ marginTop: 6, width: "80%" }} />
            </Card>
          ))}
        </>
      );
    }

    case "probar":
      return (
        <>
          <Card x={20} y={20} w={120} h={92} style={{ padding: 6 }}>
            <div style={{ height: "100%", borderRadius: 7, background: thumbs.coffee, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <span className={s.press} style={{ width: 34, height: 34, borderRadius: "50%", background: "#0F181D", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="#fff">
                  <path d="M7 4l13 8-13 8z" />
                </svg>
              </span>
            </div>
          </Card>
          <Ripple x={80} y={66} />
          <Abs x={156} y={12} w={150} h={108} className={s.window} style={{ borderRadius: 10, overflow: "hidden", background: "linear-gradient(#BEE9F8, #E9F8FD)", boxShadow: "0 8px 20px rgba(12,92,125,.18)" }}>
            <span className={s.abs} style={{ left: 0, right: 0, bottom: 0, height: 30, background: "#8FD3B0" }} />
            <span className={`${s.abs} ${s.walk}`} style={{ left: 22, bottom: 26, width: 12, height: 22 }}>
              <span className={s.abs} style={{ left: 2, top: 0, width: 8, height: 8, borderRadius: 2, background: "#E8B48A" }} />
              <span className={s.abs} style={{ left: 0, top: 8, width: 12, height: 14, borderRadius: 2, background: "#E07A1F" }} />
            </span>
            <span className={`${s.chip} ${s.chipInk}`} style={{ left: 8, top: 8, fontSize: 9.5, padding: "3px 8px" }}>
              Prueba: no cuenta
            </span>
          </Abs>
          <Cursor x={80} y={66} sx={210} sy={130} />
        </>
      );

    case "editar-texto":
      return (
        <Card x={22} y={14} w={280} h={104} style={{ padding: 14 }}>
          <div style={{ fontSize: 10, fontWeight: 600, color: "#1C99CA", letterSpacing: 0.5 }}>PREGUNTA</div>
          <div style={{ fontSize: 13, fontWeight: 600, lineHeight: 1.45, marginTop: 4 }}>
            ¿Qué haces si ves{" "}
            <span style={{ position: "relative", display: "inline-block", minWidth: 78 }}>
              <span className={`${s.strike} ${s.transient}`}>un cable</span>
              <span className={`${s.abs} ${s.typeLate}`} style={{ left: 0, top: 0, color: "#0C5C7D", whiteSpace: "nowrap" }}>
                una zanja
              </span>
            </span>{" "}
            sin señalizar?
          </div>
          <span className={`${s.chip} ${s.chipOk} ${s.late}`} style={{ right: 12, bottom: 12 }}>
            <Ok size={14} /> Guardado
          </span>
        </Card>
      );

    case "preguntas":
      return (
        <>
          {[
            ["Quiz", "M4 6h16M4 12h10M4 18h7"],
            ["V o F", "M5 12.5l4.5 4.5L19 7.5"],
            ["Encuesta", "M5 20V10M12 20V4M19 20v-7"],
            ["Nube", "M7 18a4 4 0 1 1 1-7.9A5 5 0 0 1 18 11a3.5 3.5 0 0 1-1 7z"],
          ].map(([t, d], i) => (
            <Card key={t} x={20 + i * 72} y={22} w={64} h={88} className={s.stack} style={{ padding: 8, display: "flex", flexDirection: "column", alignItems: "center", gap: 8, animationDelay: `${i * 0.18}s` }}>
              <span style={{ width: 32, height: 32, borderRadius: 9, background: "#0F181D", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#3BC8F3" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                  <path d={d} />
                </svg>
              </span>
              <span style={{ fontSize: 10.5, fontWeight: 700 }}>{t}</span>
              <span style={{ fontSize: 9.5, color: "#4E6872" }}>20 s</span>
            </Card>
          ))}
        </>
      );

    case "en-vivo":
      return (
        <>
          <Abs x={0} y={0} w={324} h={132} style={{ background: "#0F181D" }} />
          <Abs x={0} y={14} w={324} style={{ textAlign: "center", fontSize: 10, fontWeight: 600, letterSpacing: 1, color: "#80DCFF" }}>
            PIN DE LA PARTIDA
          </Abs>
          <Abs x={0} y={32} w={324} style={{ display: "flex", justifyContent: "center", gap: 10 }}>
            <Flaps text="482" w={28} h={40} font={24} className={s.flipEarly} />
            <Flaps text="913" w={28} h={40} font={24} className={s.flipEarly} />
          </Abs>
          <Abs x={0} y={88} w={324} style={{ display: "flex", justifyContent: "center", gap: 6 }}>
            {[
              ["AM", "#3BC8F3"],
              ["JR", "#80DCFF"],
              ["LP", "#E07A1F"],
              ["DS", "#8FD3B0"],
              ["+12", "#1C99CA"],
            ].map(([t, c], i) => (
              <span key={t} className={`${s.cal} ${s.pop}`} style={{ width: 30, height: 30, borderRadius: "50%", background: c, color: "#0F181D", fontSize: 11, display: "flex", alignItems: "center", justifyContent: "center", animationDelay: `${i * 0.14}s` }}>
                {t}
              </span>
            ))}
          </Abs>
        </>
      );

    case "acceso":
      return (
        <>
          {["#1F8A4C", "#7A4FD0"].map((c, i) => (
            <Card key={c} x={176} y={18 + i * 54} w={128} h={46} className={s.fade} style={{ padding: 9 }}>
              <div style={row}>
                <span style={{ width: 14, height: 14, borderRadius: 4, background: c }} />
                <span className={s.ln} style={{ flex: 1 }} />
              </div>
              <span className={s.ln} style={{ marginTop: 8, width: "70%" }} />
            </Card>
          ))}
          <Card x={22} y={18} w={128} h={100} style={{ padding: 10 }}>
            <div style={row}>
              <span style={{ width: 14, height: 14, borderRadius: 4, background: "#E07A1F" }} />
              <span style={{ fontSize: 10, fontWeight: 600 }}>Andina</span>
            </div>
            <div style={{ display: "flex", alignItems: "flex-end", gap: 4, height: 40, marginTop: 10 }}>
              <span style={{ width: 14, height: "60%", background: "#80DCFF", borderRadius: 3 }} />
              <span style={{ width: 14, height: "100%", background: "#3BC8F3", borderRadius: 3 }} />
              <span style={{ width: 14, height: "75%", background: "#1C99CA", borderRadius: 3 }} />
            </div>
          </Card>
          <svg className={s.abs} style={{ left: 14, top: 10 }} width="144" height="116" viewBox="0 0 144 116" fill="none">
            <rect className={s.stroke} x="2" y="2" width="140" height="112" rx="16" pathLength={1} stroke="#3BC8F3" strokeWidth="3" />
          </svg>
          <span className={`${s.chip} ${s.userIn}`} style={{ left: 40, top: 104, background: "#0F181D", color: "#fff", padding: "4px 10px 4px 4px" }}>
            <span className={s.cal} style={{ width: 18, height: 18, borderRadius: "50%", background: "#3BC8F3", color: "#0F181D", fontSize: 8, display: "flex", alignItems: "center", justifyContent: "center" }}>
              LR
            </span>
            Laura · Andina
          </span>
          <span className={`${s.chip} ${s.chipInk} ${s.late}`} style={{ left: 190, top: 2, fontSize: 10, padding: "3px 9px" }}>
            Solo ve lo suyo
          </span>
        </>
      );
  }
}

function CopyBadge({ x, y }: { x: number; y: number }) {
  return (
    <span className={s.abs} style={{ left: x, top: y, width: 22, height: 22, borderRadius: 6, background: "#26363E", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#80DCFF" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
        <rect x="8" y="8" width="12" height="12" rx="2" />
        <path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" />
      </svg>
    </span>
  );
}

function Phone({ x, y, relative = false, children }: { x: number; y: number; relative?: boolean; children: ReactNode }) {
  return (
    <div
      style={{
        position: relative ? "relative" : "absolute",
        left: relative ? undefined : x,
        top: relative ? undefined : y,
        width: 68,
        height: 112,
        borderRadius: 14,
        border: "3px solid #0F181D",
        background: "#fff",
        boxSizing: "border-box",
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 7,
        padding: "0 6px",
      }}
    >
      {children}
    </div>
  );
}

function QrGlyph({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="#fff">
      <rect x="2" y="2" width="9" height="9" rx="1.5" />
      <rect x="4.5" y="4.5" width="4" height="4" fill="#0F181D" />
      <rect x="17" y="2" width="9" height="9" rx="1.5" />
      <rect x="19.5" y="4.5" width="4" height="4" fill="#0F181D" />
      <rect x="2" y="17" width="9" height="9" rx="1.5" />
      <rect x="4.5" y="19.5" width="4" height="4" fill="#0F181D" />
      <rect x="14" y="14" width="3" height="3" />
      <rect x="19" y="15" width="3" height="3" />
      <rect x="23" y="19" width="3" height="3" />
      <rect x="16" y="20" width="3" height="3" />
      <rect x="20" y="23" width="3" height="3" fill="#3BC8F3" />
      <rect x="13" y="3" width="2" height="5" />
    </svg>
  );
}
