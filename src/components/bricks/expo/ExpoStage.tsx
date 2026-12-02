"use client";

// Exposición de las obras en el proyector (fase 9 de docs/plan-construccion-3d.md). Todas las
// obras en una cuadrícula que se ajusta para que quepan en la pantalla; el admin toca la de quien
// va a exponer y esa crece desde su lugar hasta ocupar el centro, con su argumentación al lado y
// un reloj con los segundos de exposición. Al acabarse el tiempo vuelve sola a la cuadrícula.
// Solo se anima transform y opacity; con movimiento reducido el cambio es inmediato.

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Expo } from "@/lib/expo-data";
import { saveExpoSeconds, type ExpoTarget } from "@/lib/expo-actions";
import { clampExpo, durationLabel, EXPO_TIME, fitGrid, formatClock, paragraphs } from "@/lib/bricks/expo";
import { brickSound } from "../sound";
import styles from "./expo.module.css";

interface Props {
  expo: Expo;
  target: ExpoTarget;
  /** Para recordar en esta pestaña quién ya expuso. */
  storageKey: string;
  /** Aviso extra bajo el título (por ejemplo, fotos de equipos que faltan). */
  notice?: string | null;
}

const GAP = 16;
/** Por debajo de esto la cuadrícula se desplaza: unas 24 obras caben enteras desde 1280 px. */
const MIN_TILE = 130;
/** Tarjetas angostas: solo el nombre, en una franja más baja, para que se vea la obra. */
const COMPACT_TILE = 175;
/** Alto / ancho de cada tarjeta antes de medir las fotos (4:3 apaisada). */
const ASPECT = 0.75;
/** Las fotos salen con la forma de la pantalla de quien construyó (verticales en el celular). */
const clampAspect = (a: number) => Math.min(1.6, Math.max(0.5, a));
const STEP = 15;
/** Lo que se queda el aviso de "¡Tiempo!" antes de volver a la cuadrícula. */
const TIME_UP_MS = 2600;
const WARN_MS = 10_000;
const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

type Phase = "talk" | "up";

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export default function ExpoStage({ expo, target, storageKey, notice }: Props) {
  const { works } = expo;
  const [seconds, setSeconds] = useState(expo.expoSeconds);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [done, setDone] = useState<string[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>("talk");
  const [endsAt, setEndsAt] = useState(0);
  const [totalMs, setTotalMs] = useState(0);
  const [pausedLeft, setPausedLeft] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [aspect, setAspect] = useState(ASPECT);

  const gridRef = useRef<HTMLDivElement>(null);
  const frames = useRef(new Map<string, HTMLElement>());
  const spotFrame = useRef<HTMLDivElement>(null);
  const spotPanel = useRef<HTMLDivElement>(null);
  const spotBackdrop = useRef<HTMLDivElement>(null);
  const pauseBtn = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const closing = useRef(false);
  const refocus = useRef(false);

  const storage = `antidoto-expo:${storageKey}`;

  // Quién ya expuso se recuerda en la pestaña: recargar el proyector no lo pierde.
  useEffect(() => {
    const id = setTimeout(() => {
      try {
        const raw = sessionStorage.getItem(storage);
        if (raw) setDone((JSON.parse(raw) as string[]).filter((x) => works.some((w) => w.id === x)));
      } catch {
        // Sin almacenamiento: se empieza de cero.
      }
    }, 0);
    return () => clearTimeout(id);
  }, [storage, works]);

  const markDone = useCallback(
    (id: string) => {
      setDone((prev) => {
        const next = prev.includes(id) ? prev : [...prev, id];
        try {
          sessionStorage.setItem(storage, JSON.stringify(next));
        } catch {
          // Sin almacenamiento: solo dura mientras la página siga abierta.
        }
        return next;
      });
    },
    [storage],
  );

  // La cuadrícula se mide para que todas las obras quepan en la pantalla.
  useEffect(() => {
    const el = gridRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setSize({ w: entry.contentRect.width, h: entry.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const fit = size
    ? fitGrid(works.length, size.w, size.h, {
        aspect,
        gap: GAP,
        minTile: MIN_TILE,
      })
    : null;

  // Tarjetas y destacado toman la forma más común de las fotos: así no quedan franjas vacías y el
  // vuelo de la tarjeta al centro sigue siendo una escala uniforme.
  const ratios = useRef(new Map<string, number>());
  const noteRatio = useCallback((id: string, img: HTMLImageElement | null) => {
    if (!img?.naturalWidth) return;
    ratios.current.set(id, img.naturalHeight / img.naturalWidth);
    const all = [...ratios.current.values()].sort((a, b) => a - b);
    const median = clampAspect(all[Math.floor(all.length / 2)]);
    setAspect((prev) => (Math.abs(prev - median) > 0.02 ? median : prev));
  }, []);

  // El tiempo de exposición se guarda solo, un momento después del último cambio.
  const firstSeconds = useRef(seconds);
  useEffect(() => {
    if (seconds === firstSeconds.current) return;
    const id = setTimeout(async () => {
      setSaveState("saving");
      try {
        const out = await saveExpoSeconds(target, seconds);
        setSaveState(out.ok ? "saved" : "error");
        if (out.ok) firstSeconds.current = seconds;
      } catch {
        setSaveState("error");
      }
    }, 700);
    return () => clearTimeout(id);
  }, [seconds, target]);

  // ---- Reloj ----
  const running = active !== null && phase === "talk" && pausedLeft === null;
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(id);
  }, [running]);

  const remaining = active === null ? 0 : (pausedLeft ?? Math.max(0, endsAt - now));
  const warn = active !== null && phase === "talk" && remaining > 0 && remaining <= WARN_MS;
  const timeUp = active !== null && phase === "talk" && pausedLeft === null && now > 0 && remaining <= 0;

  useEffect(() => {
    if (warn) brickSound().play("invalid");
  }, [warn]);

  useEffect(() => {
    if (!timeUp) return;
    const id = setTimeout(() => {
      brickSound().play("remove");
      setPhase("up");
    }, 0);
    return () => clearTimeout(id);
  }, [timeUp]);

  // ---- Destacar y volver ----
  const order = useMemo(() => works.map((w) => w.id), [works]);
  const current = works.find((w) => w.id === active) ?? null;

  const start = useCallback(
    (id: string) => {
      brickSound().unlock();
      brickSound().play("pick");
      const t = Date.now();
      opener.current = frames.current.get(id)?.closest("button") ?? null;
      closing.current = false;
      setActive(id);
      setPhase("talk");
      setPausedLeft(null);
      setNow(t);
      setEndsAt(t + seconds * 1000);
      setTotalMs(seconds * 1000);
    },
    [seconds],
  );

  /** Anima de vuelta a su lugar en la cuadrícula y la marca como expuesta. */
  const finish = useCallback(
    async (then?: () => void) => {
      if (active === null || closing.current) return;
      closing.current = true;
      const id = active;
      const frame = spotFrame.current;
      const tile = frames.current.get(id);
      if (frame && tile && !reducedMotion()) {
        const from = frame.getBoundingClientRect();
        const to = tile.getBoundingClientRect();
        spotPanel.current?.animate([{ opacity: 1 }, { opacity: 0 }], {
          duration: 200,
          fill: "forwards",
        });
        spotBackdrop.current?.animate([{ opacity: 1 }, { opacity: 0 }], {
          duration: 420,
          easing: EASE,
          fill: "forwards",
        });
        await frame
          .animate([{ transform: "none" }, { transform: flip(from, to) }], {
            duration: 420,
            easing: EASE,
            fill: "forwards",
          })
          .finished.catch(() => undefined);
      }
      markDone(id);
      setActive(null);
      setPhase("talk");
      setPausedLeft(null);
      closing.current = false;
      if (then) then();
      else refocus.current = true;
    },
    [active, markDone],
  );

  // La tarjeta sigue deshabilitada hasta que se pinta la cuadrícula: el foco vuelve a ella después.
  useEffect(() => {
    if (active !== null || !refocus.current) return;
    refocus.current = false;
    opener.current?.focus();
  }, [active]);

  const next = useCallback(() => {
    if (active === null) return;
    const pending = order.filter((id) => id !== active && !done.includes(id));
    if (pending.length === 0) return void finish();
    const after = pending.find((id) => order.indexOf(id) > order.indexOf(active)) ?? pending[0];
    void finish(() => start(after));
  }, [active, done, order, finish, start]);

  // Después del aviso de "¡Tiempo!", de vuelta a la cuadrícula.
  useEffect(() => {
    if (phase !== "up") return;
    const id = setTimeout(() => void finish(), TIME_UP_MS);
    return () => clearTimeout(id);
  }, [phase, finish]);

  // La obra crece desde su tarjeta hasta el centro (FLIP: se pinta en su lugar final y se anima
  // desde el de la tarjeta).
  useLayoutEffect(() => {
    if (active === null) return;
    pauseBtn.current?.focus({ preventScroll: true });
    const frame = spotFrame.current;
    // Con "Siguiente" el destacado no se desmonta: la salida de la anterior quedó fija con
    // fill "forwards" y hay que soltarla antes de animar la nueva.
    for (const el of [frame, spotPanel.current, spotBackdrop.current]) el?.getAnimations().forEach((a) => a.cancel());
    const tile = frames.current.get(active);
    if (!frame || !tile || reducedMotion()) return;
    const to = frame.getBoundingClientRect();
    const from = tile.getBoundingClientRect();
    frame.animate([{ transform: flip(to, from) }, { transform: "none" }], {
      duration: 560,
      easing: EASE,
    });
    spotBackdrop.current?.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 360,
      easing: EASE,
    });
    spotPanel.current?.animate(
      [
        { opacity: 0, transform: "translateX(24px)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 420, delay: 160, easing: EASE, fill: "backwards" },
    );
  }, [active]);

  const togglePause = useCallback(() => {
    if (active === null || phase !== "talk") return;
    if (pausedLeft === null) {
      setPausedLeft(Math.max(0, endsAt - Date.now()));
    } else {
      const t = Date.now();
      setNow(t);
      setEndsAt(t + pausedLeft);
      setPausedLeft(null);
    }
  }, [active, phase, pausedLeft, endsAt]);

  const addTime = useCallback(() => {
    if (active === null) return;
    if (phase === "up") {
      // Se acabó pero el grupo quiere oír el final: 15 segundos más desde cero.
      const t = Date.now();
      setNow(t);
      setEndsAt(t + STEP * 1000);
      setTotalMs(STEP * 1000);
      setPhase("talk");
      return;
    }
    if (pausedLeft !== null) setPausedLeft(pausedLeft + STEP * 1000);
    else setEndsAt((e) => e + STEP * 1000);
    setTotalMs((t) => t + STEP * 1000);
  }, [active, phase, pausedLeft]);

  // Atajos del proyector: Esc termina, espacio pausa, flecha a la derecha pasa a la siguiente.
  useEffect(() => {
    if (active === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "Escape") {
        e.preventDefault();
        void finish();
      } else if (e.key === " " && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        togglePause();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        next();
      } else if (e.key === "+") {
        e.preventDefault();
        addTime();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, finish, togglePause, next, addTime]);

  const reset = () => {
    setDone([]);
    try {
      sessionStorage.removeItem(storage);
    } catch {
      // Nada que borrar.
    }
  };

  const progress = totalMs > 0 ? Math.min(1, remaining / totalMs) : 0;
  const hasNext = active !== null && order.some((id) => id !== active && !done.includes(id));

  return (
    <div className={styles.root}>
      <header className={styles.head}>
        <div className={styles.headText}>
          <p className={styles.kicker}>Exposición</p>
          <h1 className={styles.title}>{expo.heading}</h1>
          <p className={styles.sub}>
            {expo.subheading} · {works.length === 1 ? "1 obra" : `${works.length} obras`}
            {expo.hidden > 0 && ` · ${expo.hidden === 1 ? "1 prefirió no mostrarse" : `${expo.hidden} prefirieron no mostrarse`}`}
          </p>
          {notice && <p className={styles.notice}>{notice}</p>}
        </div>
        <div className={styles.controls}>
          <div className={styles.timeSetting} role="group" aria-label="Tiempo para exponer cada obra">
            <span className={styles.timeLabel}>Tiempo por obra</span>
            <button
              type="button"
              className={styles.stepBtn}
              onClick={() => setSeconds((s) => clampExpo(s - STEP))}
              disabled={seconds <= EXPO_TIME.min}
              aria-label={`Quitar ${STEP} segundos`}
            >
              −
            </button>
            <output className={styles.timeValue} aria-live="polite">
              {durationLabel(seconds)}
            </output>
            <button
              type="button"
              className={styles.stepBtn}
              onClick={() => setSeconds((s) => clampExpo(s + STEP))}
              disabled={seconds >= EXPO_TIME.max}
              aria-label={`Sumar ${STEP} segundos`}
            >
              +
            </button>
            <span className={styles.saveState} aria-live="polite">
              {saveState === "saving" ? "Guardando…" : saveState === "saved" ? "Guardado" : saveState === "error" ? "No se pudo guardar" : ""}
            </span>
          </div>
          {works.length > 0 && (
            <p className={styles.progressText}>
              <b>{done.length}</b> de {works.length} {done.length === 1 ? "expuso" : "expusieron"}
              {done.length > 0 && (
                <button type="button" className={styles.linkBtn} onClick={reset}>
                  Empezar de nuevo
                </button>
              )}
            </p>
          )}
          <Link href={expo.backHref} className={styles.back}>
            Salir
          </Link>
        </div>
      </header>

      <div ref={gridRef} className={styles.stage}>
        {/* Lo que se desplaza va aparte: así la obra destacada siempre queda a la vista. */}
        <div className={styles.scroller} data-scroll={fit?.scroll || undefined}>
          {works.length === 0 ? (
            <div className={styles.empty}>
              <p className={styles.emptyTitle}>Todavía no hay obras para exponer</p>
              <p className={styles.emptyText}>Las obras aparecen aquí cuando cada persona o equipo las entrega con su foto.</p>
            </div>
          ) : (
            <ul
              className={styles.grid}
              data-spot={active !== null || undefined}
              data-compact={(fit && fit.tile < COMPACT_TILE) || undefined}
              style={
                fit
                  ? {
                      gridTemplateColumns: `repeat(${fit.cols}, ${fit.tile}px)`,
                      gridAutoRows: `${Math.floor(fit.tile * aspect)}px`,
                    }
                  : undefined
              }
              aria-label="Obras"
            >
              {works.map((w, n) => {
                const isDone = done.includes(w.id);
                return (
                  <li key={w.id} className={styles.cell} data-active={w.id === active || undefined}>
                    <button
                      type="button"
                      className={styles.tile}
                      onClick={() => start(w.id)}
                      disabled={active !== null}
                      aria-label={`Destacar la obra de ${w.author}${w.title ? `: ${w.title}` : ""}${isDone ? " (ya expuso)" : ""}`}
                    >
                      <span
                        className={styles.frame}
                        ref={(el) => {
                          if (el) frames.current.set(w.id, el);
                          else frames.current.delete(w.id);
                        }}
                      >
                        {/* Rutas privadas que revisan el alcance del admin: next/image no aporta aquí. */}
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={w.src}
                          alt=""
                          loading={n < 24 ? "eager" : "lazy"}
                          ref={(img) => {
                            if (img?.complete) noteRatio(w.id, img);
                          }}
                          onLoad={(e) => noteRatio(w.id, e.currentTarget)}
                        />
                      </span>
                      <span className={styles.caption}>
                        <span className={styles.captionName}>
                          {w.color && <i className={styles.dot} style={{ background: w.color }} aria-hidden="true" />}
                          {w.author}
                        </span>
                        {w.title && <span className={styles.captionTitle}>{w.title}</span>}
                      </span>
                      {isDone && <span className={styles.doneBadge}>Expuso</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {current && (
          <div className={styles.spot} style={{ "--photo-ar": 1 / aspect } as React.CSSProperties} role="dialog" aria-modal="true" aria-labelledby="expo-author" data-phase={phase}>
            <div ref={spotBackdrop} className={styles.spotBackdrop} aria-hidden="true" />
            <div className={styles.spotPhoto}>
              <div ref={spotFrame} className={styles.spotFrame}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={current.src} alt={current.title ? `Obra "${current.title}" de ${current.author}` : `Obra de ${current.author}`} />
              </div>
            </div>
            <div ref={spotPanel} className={styles.panel}>
              <p className={styles.panelKicker}>Expone</p>
              <p id="expo-author" className={styles.author}>
                {current.color && <i className={styles.dot} style={{ background: current.color }} aria-hidden="true" />}
                {current.author}
              </p>
              {current.title && <h2 className={styles.workTitle}>{current.title}</h2>}
              <div className={styles.argument}>
                {paragraphs(current.argument).length > 0 ? (
                  paragraphs(current.argument).map((p, i) => <p key={i}>{p}</p>)
                ) : (
                  <p className={styles.noArgument}>Sin argumentación escrita: que la cuente en voz alta.</p>
                )}
              </div>

              <div className={styles.clockBox} data-warn={warn || undefined}>
                {phase === "up" ? (
                  <p className={styles.timeUp} role="status">
                    ¡Tiempo!
                  </p>
                ) : (
                  <p className={styles.clock} role="timer" aria-label={`Quedan ${formatClock(remaining)}`}>
                    {formatClock(remaining)}
                    {pausedLeft !== null && <span className={styles.paused}>En pausa</span>}
                  </p>
                )}
                <span className={styles.bar} aria-hidden="true">
                  <span
                    style={{
                      transform: `scaleX(${phase === "up" ? 0 : progress})`,
                    }}
                  />
                </span>
              </div>

              <div className={styles.actions}>
                <button ref={pauseBtn} type="button" className={styles.ghost} onClick={togglePause} disabled={phase === "up"}>
                  {pausedLeft === null ? "Pausar" : "Seguir"}
                </button>
                <button type="button" className={styles.ghost} onClick={addTime}>
                  +{STEP} s
                </button>
                <button type="button" className={styles.ghost} onClick={() => void finish()}>
                  Terminar
                </button>
                <button type="button" className={styles.primary} onClick={next} disabled={!hasNext} title={hasNext ? undefined : "Ya expusieron todas las demás"}>
                  Siguiente
                </button>
              </div>
              <p className={styles.keys}>Esc termina · espacio pausa · → siguiente</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/** El transform que lleva un rectángulo `from` hasta `to` (escala uniforme por el ancho). */
function flip(from: DOMRect, to: DOMRect): string {
  const s = to.width / Math.max(1, from.width);
  return `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(${s})`;
}
