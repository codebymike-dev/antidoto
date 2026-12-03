"use client";

// Asistente de guías del portal: el botón "Guía del portal" del menú lateral (o el botón de ayuda junto
// al título de cada pantalla, ver GuideHelp) abre la lista de recorridos;
// al elegir uno, un globo acompaña al admin pantalla por pantalla e ilumina lo que toca usar. No
// bloquea nada: la página se sigue usando normal mientras la guía está abierta.

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import { guidesFor, resolveStep, startStep, stepHref, stepMatches, type Guide, type GuideRole } from "@/lib/admin-guides";
import { CheckIcon } from "@/components/icons";
import { connector } from "@/lib/guide-geometry";
import { guidePanelStore, guideStore } from "./guide-store";
import GuideScene, { buttonLabel } from "./GuideScene";
import GuideGlyph from "./GuideGlyph";
import styles from "./guide.module.css";
import side from "../sidebar/sidebar.module.css";

interface Props {
  role: GuideRole;
  /** Empresa del admin de empresa: para llevarlo directo a su página. */
  companyId: number | null;
  /** Fila con el avance en el menú abierto, o solo el ícono en el menú contraído. */
  variant?: "sidebar" | "rail";
}

export default function GuideAssistant({ role, companyId, variant = "sidebar" }: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const state = useSyncExternalStore(guideStore.subscribe, guideStore.get, guideStore.server);
  const guides = guidesFor(role);
  const panel = useSyncExternalStore(guidePanelStore.subscribe, guidePanelStore.get, guidePanelStore.server);
  const panelOpen = panel.open;
  const launcher = useRef<HTMLButtonElement>(null);
  // Guía recién terminada: se muestra el pase sellado antes de volver al portal.
  const [sealed, setSealed] = useState<string | null>(null);

  const guide = state.active ? (guides.find((g) => g.id === state.active!.id) ?? null) : null;
  const stored = guide ? Math.min(state.active!.step, guide.steps.length - 1) : 0;
  const stepIndex = guide ? resolveStep(guide, stored, pathname) : 0;

  // Llegó solo a la pantalla del paso siguiente (tocó el botón que se le pidió): se guarda el avance.
  useEffect(() => {
    if (guide && stepIndex !== state.active?.step) guideStore.go(stepIndex, 1);
  }, [guide, stepIndex, state.active?.step]);

  const doneCount = guides.filter((g) => state.done.includes(g.id)).length;

  function start(g: Guide) {
    const first = startStep(g, pathname);
    guideStore.start(g.id, first);
    guidePanelStore.close();
    const step = g.steps[first];
    const href = stepHref(step, companyId);
    if (!stepMatches(step, pathname) && href) router.push(href);
  }

  function finishGuide() {
    if (guide) setSealed(guide.id);
    guideStore.finish(true);
  }

  function openPanel() {
    guidePanelStore.open(null);
  }

  function closePanel() {
    // El foco vuelve a quien abrió el panel: el menú o el botón de ayuda de la pantalla.
    const back = guidePanelStore.opener() ?? launcher.current;
    guidePanelStore.close();
    back?.focus();
  }

  return (
    <>
      <button
        ref={launcher}
        type="button"
        className={variant === "rail" ? `${side.square} ${side.hasTip}` : `${side.item} ${side.guideRow}`}
        onClick={openPanel}
        aria-haspopup="dialog"
        aria-expanded={panelOpen}
        aria-label={`Guía paso a paso: ${doneCount} de ${guides.length} hechas`}
      >
        <GuideRing done={doneCount} total={guides.length} />
        {variant === "sidebar" && (
          <>
            <span className={side.itemLabel}>Guía del portal</span>
            {state.seen ? (
              <span className={side.pct}>
                {doneCount} de {guides.length}
              </span>
            ) : (
              <span className={side.fresh}>Nuevo</span>
            )}
          </>
        )}
        {variant === "rail" && (
          <span className={side.tip}>
            Guía del portal{" "}
            <em>
              {doneCount} de {guides.length}
            </em>
          </span>
        )}
      </button>
      {panelOpen &&
        createPortal(
          <GuidePanel
            key={panel.scope ?? "todas"}
            guides={guides}
            scope={panel.scope}
            done={state.done}
            activeId={guide?.id ?? null}
            onStart={start}
            onClose={closePanel}
          />,
          document.body,
        )}
      {guide &&
        createPortal(
          <Coach
            key={`${guide.id}-${stepIndex}`}
            guide={guide}
            index={stepIndex}
            dir={state.active!.dir}
            pathname={pathname}
            companyId={companyId}
            onGo={(href) => router.push(href)}
            onFinish={finishGuide}
          />,
          document.body,
        )}
      {sealed &&
        createPortal(
          <SealedPass
            guides={guides}
            id={sealed}
            done={state.done}
            onNext={(g) => {
              setSealed(null);
              start(g);
            }}
            onClose={() => {
              setSealed(null);
              launcher.current?.focus();
            }}
          />,
          document.body,
        )}
    </>
  );
}

/** Ícono de ayuda: un signo de interrogación dentro del anillo que marca cuántas guías van hechas. */
function GuideRing({ done, total }: { done: number; total: number }) {
  const r = 16;
  const len = 2 * Math.PI * r;
  return (
    <svg aria-hidden width="22" height="22" viewBox="0 0 36 36" style={{ flex: "none" }}>
      <circle cx="18" cy="18" r={r} fill="none" stroke="rgba(255,255,255,.18)" strokeWidth="2.5" />
      {done > 0 && (
        <circle
          cx="18"
          cy="18"
          r={r}
          fill="none"
          stroke="#3BC8F3"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray={`${(len * done) / Math.max(1, total)} ${len}`}
          transform="rotate(-90 18 18)"
        />
      )}
      <path
        d="M13.4 14.2a4.8 4.8 0 1 1 6.7 4.4c-1.3.6-2.1 1.6-2.1 3v.9"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="18" cy="27" r="1.9" fill="currentColor" />
    </svg>
  );
}

// --- Panel con la lista de guías ------------------------------------------------------------

function GuidePanel({
  guides,
  scope,
  done,
  activeId,
  onStart,
  onClose,
}: {
  guides: Guide[];
  /** Pantalla desde la que se pidió ayuda; null = se abrió desde el menú. */
  scope: string | null;
  done: string[];
  activeId: string | null;
  onStart: (g: Guide) => void;
  onClose: () => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  // Desde el botón de ayuda se muestran primero las guías que pasan por esa pantalla; si ninguna
  // pasa por ahí, van todas.
  const here = scope ? guides.filter((g) => g.steps.some((st) => stepMatches(st, scope))) : [];
  const [showAll, setShowAll] = useState(here.length === 0);
  const shown = showAll ? guides : here;

  useEffect(() => {
    panel.current?.querySelector<HTMLElement>("button")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const finished = guides.filter((g) => done.includes(g.id)).length;
  // La que conviene hacer ahora: la primera sin hacer, en el orden del portal.
  const suggested = activeId ? null : (guides.find((g) => !done.includes(g.id)) ?? null);

  return (
    <div className={styles.backdrop} onClick={onClose}>
      <div
        ref={panel}
        className={styles.panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="guia-titulo"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={styles.panelHead}>
          <div>
            <h2 id="guia-titulo" className={styles.panelTitle}>
              Guía paso a paso
            </h2>
            <p className={styles.panelIntro}>
              {showAll
                ? "Elige qué quieres hacer. Te llevamos a cada pantalla y te mostramos dónde tocar."
                : here.length === 1
                  ? "Esta es la guía que pasa por esta pantalla. Te mostramos dónde tocar, paso a paso."
                  : "Estas son las guías que pasan por esta pantalla. Te mostramos dónde tocar, paso a paso."}
            </p>
          </div>
          <button type="button" className={styles.close} onClick={onClose} aria-label="Cerrar la guía">
            ×
          </button>
        </div>
        <div className={styles.progressCard}>
          <ProgressRing done={finished} total={guides.length} />
          <div className={styles.progressText}>
            <span className={styles.progressTitle}>
              {finished === guides.length ? "Hiciste todas las guías" : finished > 0 ? `Vas bien: ${finished} de ${guides.length} guías` : `${guides.length} guías cortas`}
            </span>
            <span className={styles.progressHint}>
              {suggested ? `Te sugerimos seguir con «${suggested.title}».` : finished === guides.length ? "Puedes repetir cualquiera cuando quieras." : "Retoma la que tienes en curso."}
            </span>
          </div>
          <span className={styles.progressShine} aria-hidden />
        </div>
        <ol className={styles.list}>
          {shown.map((g) => {
            const i = guides.indexOf(g);
            const isDone = done.includes(g.id);
            const isActive = activeId === g.id;
            const isSuggested = suggested?.id === g.id;
            return (
              <li key={g.id}>
                <button
                  type="button"
                  className={`${styles.item} ${isSuggested ? styles.itemSuggested : ""}`}
                  style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}
                  onClick={() => onStart(g)}
                  aria-current={isActive ? "step" : undefined}
                >
                  <span className={`${styles.itemNum} ${isDone ? styles.itemNumDone : ""}`} aria-hidden>
                    {isDone ? <CheckIcon /> : <GuideGlyph id={g.id} />}
                  </span>
                  <span className={styles.itemText}>
                    <span className={styles.itemTitle}>{g.title}</span>
                    <span className={styles.itemSummary}>{g.summary}</span>
                    <span className={styles.itemMeta}>
                      {g.steps.length} pasos
                      {isActive ? " · en curso" : isDone ? " · hecha" : isSuggested ? " · sugerida" : ""}
                    </span>
                  </span>
                  <span className={styles.itemGo} aria-hidden>
                    {isActive ? "Seguir" : isDone ? "Repetir" : "Empezar"}
                    {isSuggested && (
                      <svg className={styles.nudge} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M5 12h14M13 6l6 6-6 6" />
                      </svg>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
        {!showAll && (
          <button type="button" className={styles.showAll} onClick={() => setShowAll(true)}>
            Ver las {guides.length} guías del portal
          </button>
        )}
      </div>
    </div>
  );
}

// --- Globo que acompaña cada paso ---------------------------------------------------------------

interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

/** undefined = todavía buscando; null = no está en la pantalla. */
type Found = Box | null | undefined;

/** Sigue la posición del elemento marcado en cada cuadro: la página puede moverse, cargar o cambiar. */
function useTarget(target: string | undefined, enabled: boolean): Found {
  const [found, setFound] = useState<{ box: Box | null } | undefined>(undefined);
  useEffect(() => {
    if (!enabled || !target) return;
    let raf = 0;
    let last = "";
    const tick = () => {
      const el = document.querySelector(`[data-guide="${target}"]`);
      const r = el?.getBoundingClientRect();
      const box = r && r.width > 0 && r.height > 0 ? { top: r.top, left: r.left, width: r.width, height: r.height } : null;
      const key = box ? `${Math.round(box.top)},${Math.round(box.left)},${Math.round(box.width)},${Math.round(box.height)}` : "no";
      if (key !== last) {
        last = key;
        setFound({ box });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, enabled]);
  return enabled && target ? found?.box : null;
}

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Dónde quedaron el foco y el globo del paso anterior: el paso nuevo se desliza desde ahí en vez
 * de aparecer de golpe. Solo entre pasos seguidos de la misma guía y en la misma pantalla.
 */
let lastSpot: { guideId: string; index: number; pathname: string; hole: Box; coach: { left: number; top: number }; leftAt: number } | null = null;

interface CoachProps {
  guide: Guide;
  index: number;
  dir: 1 | -1;
  pathname: string;
  companyId: number | null;
  onGo: (href: string) => void;
  onFinish: () => void;
}

function Coach({ guide, index, dir, pathname, companyId, onGo, onFinish }: CoachProps) {
  const step = guide.steps[index];
  const total = guide.steps.length;
  const last = index === total - 1;
  const onPage = stepMatches(step, pathname);
  const box = useTarget(step.target, onPage);
  const href = stepHref(step, companyId);
  const scrolled = useRef(false);
  const coachEl = useRef<HTMLElement>(null);
  const spotEl = useRef<HTMLDivElement>(null);
  const glided = useRef(false);
  // Copia de cómo quedó el paso anterior, tomada al montar (antes de que este la sobrescriba).
  const [prevSpot] = useState(() => lastSpot);

  // Alto real del globo (cambia con la escena y el largo del texto): decide si cabe arriba o abajo.
  const [coachH, setCoachH] = useState<number | null>(null);
  useEffect(() => {
    const el = coachEl.current;
    if (!el) return;
    const measure = () => setCoachH(el.offsetHeight);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // El elemento queda a la vista una vez por paso, sin pelear con el scroll del admin.
  useEffect(() => {
    if (!box || scrolled.current || !step.target) return;
    scrolled.current = true;
    const margin = 90;
    if (box.top < margin || box.top + Math.min(box.height, 320) > window.innerHeight - margin) {
      document.querySelector(`[data-guide="${step.target}"]`)?.scrollIntoView({ block: "center", behavior: reducedMotion() ? "auto" : "smooth" });
    }
  }, [box, step.target]);

  // Un paso que no aplica aquí (sin kit, sin certificados todavía) se salta en la dirección en que iba.
  const missing = onPage && !!step.target && box === null;
  // La pantalla puede tardar en cargar: el aviso de "no lo vemos" espera un momento.
  const [waited, setWaited] = useState(false);
  useEffect(() => {
    if (!missing) return;
    const id = setTimeout(() => setWaited(true), 1500);
    return () => {
      clearTimeout(id);
      setWaited(false);
    };
  }, [missing]);
  useEffect(() => {
    if (!missing || !step.optional) return;
    const id = setTimeout(() => {
      const next = index + dir;
      if (next < 0) guideStore.go(index + 1, 1);
      else if (next >= total) onFinish();
      else guideStore.go(next, dir);
    }, 1200);
    return () => clearTimeout(id);
  }, [missing, step.optional, index, dir, total, onFinish]);

  const next = () => (last ? onFinish() : guideStore.go(index + 1, 1));
  const back = () => guideStore.go(index - 1, -1);

  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const narrow = vw < 640;
  const PAD = 6;
  const hole = box ? { top: box.top - PAD, left: box.left - PAD, width: box.width + PAD * 2, height: box.height + PAD * 2 } : null;

  // Posición del globo: debajo del elemento si cabe, si no encima; en celular, una hoja abajo o arriba.
  const W = 360;
  const H = coachH ?? 420;
  let place: { top?: number; bottom?: number; left: number; right?: number; width?: number };
  if (narrow) {
    const lowTarget = hole && hole.top + hole.height / 2 > vh * 0.55;
    place = lowTarget ? { top: 12, left: 12, right: 12 } : { bottom: 12, left: 12, right: 12 };
  } else if (hole && hole.top + hole.height + 14 + H < vh) {
    place = { top: hole.top + hole.height + 14, left: clamp(hole.left, 16, vw - W - 16), width: W };
  } else if (hole && hole.top - 14 - H > 0) {
    place = { bottom: vh - hole.top + 14, left: clamp(hole.left, 16, vw - W - 16), width: W };
  } else {
    place = { bottom: 24, left: vw - W - 24, width: W };
  }
  const cw = narrow ? vw - 24 : W;
  const coachRect = { left: place.left, top: place.top ?? vh - (place.bottom ?? 0) - H, width: cw, height: H };

  // Trazo del globo al elemento y cursor de muestra que va a tocarlo.
  const link = hole && coachH !== null ? connector(hole, coachRect) : null;
  const ghost =
    step.tap && box && coachH !== null
      ? {
          "--fx": `${link ? link.ax : coachRect.left + cw / 2}px`,
          "--fy": `${link ? link.ay : coachRect.top}px`,
          "--tx": `${box.left + box.width / 2}px`,
          "--ty": `${box.top + box.height / 2}px`,
        }
      : null;

  // Al encontrar el elemento, foco y globo se deslizan desde donde estaban en el paso anterior.
  useEffect(() => {
    if (!hole || coachH === null) return;
    lastSpot = { guideId: guide.id, index, pathname, hole, coach: { left: coachRect.left, top: coachRect.top }, leftAt: 0 };
    if (glided.current) return;
    glided.current = true;
    const from = prevSpot;
    if (!from || from.guideId !== guide.id || from.pathname !== pathname || Math.abs(from.index - index) !== 1) return;
    if (Date.now() - from.leftAt > 1500 || reducedMotion()) return;
    const timing = { duration: 600, easing: "cubic-bezier(0.22, 1, 0.36, 1)" };
    spotEl.current?.animate([{ top: `${from.hole.top}px`, left: `${from.hole.left}px`, width: `${from.hole.width}px`, height: `${from.hole.height}px` }, {}], timing);
    const dx = from.coach.left - coachRect.left;
    const dy = from.coach.top - coachRect.top;
    const el = coachEl.current;
    if (el && Math.hypot(dx, dy) > 4) {
      // Sin el "pop" de entrada: el globo es el mismo que se mueve.
      el.getAnimations().forEach((a) => a.cancel());
      el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], timing);
    }
  });
  // Al irse, se anota cuándo: el paso siguiente solo se desliza si llega enseguida.
  useEffect(
    () => () => {
      if (lastSpot && lastSpot.guideId === guide.id && lastSpot.index === index) lastSpot.leftAt = Date.now();
    },
    [guide.id, index],
  );

  const showScene = !narrow || vh >= 700;

  return (
    <>
      {hole && (
        <div
          ref={spotEl}
          className={styles.spotlight}
          style={{ top: hole.top, left: hole.left, width: hole.width, height: hole.height }}
          aria-hidden
        >
          <span className={`${styles.corner} ${styles.cornerTL}`} />
          <span className={`${styles.corner} ${styles.cornerTR}`} />
          <span className={`${styles.corner} ${styles.cornerBL}`} />
          <span className={`${styles.corner} ${styles.cornerBR}`} />
        </div>
      )}
      {link && (
        <>
          <svg className={styles.link} width={vw} height={vh} viewBox={`0 0 ${vw} ${vh}`} aria-hidden>
            <path className={styles.linkPath} d={link.d} pathLength={1} />
            <circle className={styles.linkDot} cx={link.bx} cy={link.by} r={5} />
          </svg>
          <span className={styles.runner} style={{ offsetPath: `path('${link.d}')` }} aria-hidden />
        </>
      )}
      {ghost && (
        <>
          <span className={styles.ghostTap} style={ghost as React.CSSProperties} aria-hidden />
          <svg className={styles.ghost} style={ghost as React.CSSProperties} width="26" height="26" viewBox="0 0 24 24" aria-hidden>
            <path d="M5 3l14 8-6 1.6L10 19z" fill="#0F181D" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" />
          </svg>
        </>
      )}
      <section ref={coachEl} className={styles.coach} style={place} role="dialog" aria-modal="false" aria-labelledby="guia-paso" aria-live="polite">
        <div className={styles.coachHead}>
          <span className={styles.coachGuide}>
            {guide.title} · Paso {index + 1} de {total}
          </span>
          <button type="button" className={styles.close} onClick={() => guideStore.finish(false)} aria-label="Salir de la guía">
            ×
          </button>
        </div>
        <div className={styles.steps} aria-hidden>
          {guide.steps.map((_, i) => (
            <span key={i} className={i < index ? styles.stepDone : undefined}>
              {i === index && <i className={styles.stepFill} />}
            </span>
          ))}
        </div>
        {showScene && <GuideScene scene={step.scene} guideId={guide.id} label={buttonLabel(step.body)} />}
        <h3 id="guia-paso" className={styles.coachTitle}>
          {step.title}
        </h3>
        <p className={styles.coachBody}>{step.body}</p>

        {!onPage && (
          <div className={styles.away}>
            <span>Este paso es en otra pantalla.</span>
            {href ? (
              <a
                href={href}
                className={styles.goBtn}
                onClick={(e) => {
                  // Navegación del lado del cliente, sin recargar el portal.
                  e.preventDefault();
                  onGo(href);
                }}
              >
                Llévame
              </a>
            ) : (
              step.goHint && <b>{step.goHint}</b>
            )}
          </div>
        )}
        {missing && waited && !step.optional && <p className={styles.hint}>No lo vemos en esta pantalla todavía. Si la página sigue cargando, espera un momento.</p>}
        {missing && waited && step.optional && <p className={styles.hint}>Esto no aplica aquí: pasamos al siguiente.</p>}

        <div className={styles.coachFoot}>
          <button type="button" className={styles.backBtn} onClick={back} disabled={index === 0}>
            Atrás
          </button>
          <button type="button" className={styles.nextBtn} onClick={next}>
            {last ? "Terminar" : "Siguiente"}
          </button>
        </div>
      </section>
    </>
  );
}

// --- Pase sellado al terminar una guía ------------------------------------------------------------

function SealedPass({ guides, id, done, onNext, onClose }: { guides: Guide[]; id: string; done: string[]; onNext: (g: Guide) => void; onClose: () => void }) {
  const guide = guides.find((g) => g.id === id);
  const box = useRef<HTMLDivElement>(null);
  const finished = guides.filter((g) => done.includes(g.id)).length;
  const next = guides.find((g) => !done.includes(g.id)) ?? null;

  useEffect(() => {
    box.current?.querySelector<HTMLElement>("button")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  if (!guide) return null;
  const pct = (finished / Math.max(1, guides.length)) * 100;
  const before = (Math.max(0, finished - 1) / Math.max(1, guides.length)) * 100;

  return (
    <div className={styles.sealBackdrop} onClick={onClose}>
      <div ref={box} className={styles.sealPass} role="dialog" aria-modal="true" aria-labelledby="guia-hecha" onClick={(e) => e.stopPropagation()}>
        <div className={styles.sealTop} aria-hidden>
          <svg className={styles.guilloche} viewBox="0 0 200 200" width="520" height="520">
            <g fill="none" stroke="#1C99CA" strokeWidth=".45">
              {Array.from({ length: 9 }, (_, i) => (
                <ellipse key={i} cx="100" cy="100" rx="92" ry="38" transform={`rotate(${i * 20} 100 100)`} />
              ))}
            </g>
          </svg>
          <span className={styles.inkRing} />
          <div className={styles.stamp}>
            <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
            <span className={styles.stampTitle}>GUÍA HECHA</span>
            <span className={styles.stampSub}>
              {guide.steps.length} DE {guide.steps.length} PASOS
            </span>
          </div>
        </div>
        <div className={styles.perf} aria-hidden />
        <div className={styles.sealBody}>
          <h2 id="guia-hecha" className={styles.sealTitle}>
            {guide.title}: lista
          </h2>
          <p className={styles.sealText}>{next ? "Ya sabes hacerlo. Cuando quieras, sigue con la próxima guía." : "Terminaste todas las guías del portal. Puedes repetir cualquiera desde el botón de ayuda."}</p>
          <div className={styles.sealProgress}>
            <span className={styles.flapPair} aria-hidden>
              <span className={styles.flapTile}>{finished}</span>
              <span className={styles.flapSlash}>/</span>
              <span className={`${styles.flapTile} ${styles.flapStill}`}>{guides.length}</span>
            </span>
            <span className={styles.sealBar} aria-hidden>
              <span style={{ width: `${pct}%`, ["--from" as string]: `${before}%` }} />
            </span>
            <span>guías hechas</span>
          </div>
          <div className={styles.sealActions}>
            {next && (
              <button type="button" className={styles.sealNext} onClick={() => onNext(next)}>
                Siguiente: {next.title}
              </button>
            )}
            <button type="button" className={styles.sealClose} onClick={onClose}>
              {next ? "Volver al portal" : "Cerrar"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Anillo de avance del panel. */
function ProgressRing({ done, total }: { done: number; total: number }) {
  return (
    <svg className={styles.progressRing} width="52" height="52" viewBox="0 0 52 52" aria-hidden>
      <circle cx="26" cy="26" r="21" fill="none" stroke="#26363E" strokeWidth="5" />
      {done > 0 && (
        <circle
          className={styles.progressArc}
          cx="26"
          cy="26"
          r="21"
          fill="none"
          stroke="#3BC8F3"
          strokeWidth="5"
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray={`${done / Math.max(1, total)} 1`}
          transform="rotate(-90 26 26)"
        />
      )}
      <text x="26" y="31" textAnchor="middle" fill="#fff" fontSize="14" fontFamily="Cal Sans, sans-serif">
        {done}/{total}
      </text>
    </svg>
  );
}

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}
