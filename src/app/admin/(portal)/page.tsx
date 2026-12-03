import Link from "next/link";
import { currentUser } from "@/lib/auth";
import { getHomeData, type HomeAlert } from "@/lib/home-data";
import FlapText from "@/components/motion/FlapText";
import { Icon, KindThumb, KIND_META, Perf, hub as s, type IconName } from "@/components/admin/hub";

// Inicio del portal (rediseño aprobado el 2026-12-02), para el superadmin y para el admin de
// empresa: accesos rápidos, la sala en vivo, cifras con contexto, actividades en curso, lo que
// requiere atención, los cierres que vienen y lo nuevo del catálogo.

export const dynamic = "force-dynamic";

const TZ = "America/Bogota";

function greeting(): string {
  const hour = Number(new Intl.DateTimeFormat("es-CO", { timeZone: TZ, hour: "numeric", hourCycle: "h23" }).format(new Date()));
  if (hour < 12) return "Buenos días";
  if (hour < 19) return "Buenas tardes";
  return "Buenas noches";
}

function today(): string {
  return new Intl.DateTimeFormat("es-CO", { timeZone: TZ, weekday: "long", day: "numeric", month: "long" }).format(new Date());
}

function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

const ALERT_ICON: Record<HomeAlert["kind"], IconName> = { stale: "pause", empty: "door", closing: "clock" };

export default async function InicioPage() {
  const user = (await currentUser())!;
  const isSuper = user.role === "super";
  const data = await getHomeData(user);
  const companyId = user.company_id;
  const featured = data.missions[0];

  const actions: { label: string; hint: string; href: string; icon: IconName }[] = isSuper
    ? [
        { label: "Asignar actividad", hint: "Elige una actividad y una empresa", href: "/admin/asignar", icon: "plus" },
        { label: "Lanzar juego en vivo", hint: "Abre una sala con PIN en un minuto", href: "/admin/biblioteca/juegos", icon: "play" },
        { label: "Nueva empresa", hint: "Registra un cliente y sus grupos", href: "/admin/empresas/nueva", icon: "building" },
      ]
    : [
        { label: "Lanzar juego en vivo", hint: "Abre una sala con PIN en un minuto", href: "/admin/biblioteca/juegos", icon: "play" },
        {
          label: "Ver resultados",
          hint: "Avance y respuestas por grupo",
          href: featured ? `/admin/empresas/${companyId}/actividades/${featured.id}` : `/admin/empresas/${companyId}`,
          icon: "chart",
        },
        featured
          ? { label: "Descargar certificados", hint: "De quienes ya terminaron", href: `/admin/reporte/certificados/${featured.id}/${companyId}`, icon: "report" }
          : { label: "Explorar la Biblioteca", hint: "Mira qué puede jugar tu equipo", href: "/admin/biblioteca", icon: "map" },
      ];

  const pending = data.alerts.length;
  const summary = [
    data.live ? "1 sala en vivo" : null,
    data.missions.length ? plural(data.missions.length, "actividad en curso", "actividades en curso") : null,
    pending ? plural(pending, "cosa por revisar", "cosas por revisar") : null,
  ].filter(Boolean);
  const lead =
    summary.length > 0
      ? `Hay ${summary.length > 1 ? `${summary.slice(0, -1).join(", ")} y ${summary.at(-1)}` : summary[0]}.`
      : isSuper
        ? "No hay nada en curso. Asigna una actividad o lanza un juego en vivo para empezar."
        : "Tu equipo no tiene actividades abiertas. Mira la Biblioteca o lanza un juego en vivo.";

  return (
    <div className={s.page}>
      <header data-guide="inicio-acciones">
        <p className={s.eyebrow}>{today()}</p>
        <h1 className={s.title}>
          {greeting()}
          {isSuper ? ", Superadmin" : user.company_name ? `, ${user.company_name}` : ""}
        </h1>
        <p className={s.lead}>{lead}</p>
        <div className={s.actions}>
          {actions.map((a, i) => (
            <Link key={a.label} href={a.href} className={i === 0 ? s.actionPrimary : s.action}>
              <span className={s.ico}>
                <Icon name={a.icon} size={20} stroke={2.2} />
              </span>
              <span>
                <span className={s.actionLabel}>{a.label}</span>
                <span className={s.actionHint}>{a.hint}</span>
              </span>
            </Link>
          ))}
        </div>
      </header>

      {data.live && (
        <section aria-labelledby="en-vivo" className={s.live}>
          <div className={s.liveInfo}>
            <span className={s.liveBadge}>
              <span className={s.livePulse} />
              EN VIVO AHORA
            </span>
            <h2 id="en-vivo" className={s.h2} style={{ fontSize: 22 }}>
              {data.live.title}
            </h2>
            <p className={s.liveMeta}>
              {[
                isSuper ? data.live.company : null,
                data.live.position === null ? "En la sala de espera" : `Pregunta ${data.live.position} de ${data.live.total}`,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
          <div className={s.liveFigure}>
            <span className={s.liveLabel}>PIN</span>
            <FlapText text={`${data.live.pin.slice(0, 3)} ${data.live.pin.slice(3)}`} tone="dark" />
          </div>
          <div className={s.liveFigure}>
            <span className={s.liveLabel}>CONECTADOS</span>
            <FlapText text={String(data.live.players)} tone="dark" />
          </div>
          <Link href={`/admin/vivo/${data.live.matchId}`} className={s.liveButton}>
            Abrir sala
            <Icon name="arrow" size={16} stroke={2.4} />
          </Link>
        </section>
      )}

      <dl className={s.stats} aria-label="Resumen">
        {data.stats.map((st) => (
          <div key={st.label} className={s.stat}>
            <dt>{st.label}</dt>
            <dd className={s.statValue}>
              <FlapText text={st.value} />
            </dd>
            <dd className={st.up ? s.statUp : s.statContext}>{st.context}</dd>
          </div>
        ))}
      </dl>

      <div className={s.columns}>
        <section aria-labelledby="en-curso" className={s.mainCol}>
          <div className={s.sectionHead}>
            <h2 id="en-curso" className={s.h2}>
              Actividades en curso
            </h2>
            <Link href={isSuper ? "/admin/empresas" : `/admin/empresas/${companyId}#actividades`} className={s.textLink}>
              {isSuper ? "Ver empresas" : "Ver todas"}
              <Icon name="chevron" size={14} stroke={2.4} />
            </Link>
          </div>
          {data.missions.length === 0 && (
            <div className={s.emptyCard}>
              <strong>Nada en curso por ahora</strong>
              <p className={s.empty} style={{ margin: 0 }}>
                {isSuper ? "Cuando asignes una actividad a una empresa, su avance aparece aquí." : "Cuando Antídoto asigne una actividad a tu equipo, su avance aparece aquí."}
              </p>
              <Link href={isSuper ? "/admin/asignar" : "/admin/biblioteca"} className={s.cta}>
                {isSuper ? "Asignar actividad" : "Ver la Biblioteca"}
              </Link>
            </div>
          )}
          {data.missions.map((m) => (
            <Link key={m.id} href={`/admin/actividades/${m.id}`} className={s.ticket}>
              <div className={s.missionTop}>
                <KindThumb kind={m.kind} className={s.ico} iconSize={24}>
                  <Icon name={KIND_META[m.kind].icon} size={24} />
                </KindThumb>
                <div className={s.missionText}>
                  <span className={s.tag}>{m.tag}</span>
                  <span className={s.missionTitle}>{m.title}</span>
                  <span className={s.meta}>
                    {[m.where, plural(m.groups, "grupo", "grupos"), plural(m.participantes, "participante", "participantes")].filter(Boolean).join(" · ")}
                  </span>
                </div>
                <div className={s.progress}>
                  <div className={s.progressHead}>
                    <span>Avance</span>
                    <strong>{m.avance}%</strong>
                  </div>
                  <div className={s.bar}>
                    <span style={{ width: `${m.avance}%` }} />
                  </div>
                </div>
              </div>
              <Perf />
              <div className={s.stub}>
                <span>
                  {[m.pendientes > 0 ? `${plural(m.pendientes, "persona", "personas")} sin terminar` : m.participantes > 0 ? "Todos terminaron" : "Nadie ha entrado aún", m.closing?.toLowerCase()]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
                <span className={s.rowCta}>Ver grupos</span>
              </div>
            </Link>
          ))}
        </section>

        <div className={s.sideCol}>
          <section aria-labelledby="atencion" className={s.panel}>
            <h2 id="atencion" className={s.h2}>
              <span className={s.dot} style={{ background: "#E8862E" }} />
              Requiere atención
            </h2>
            {data.alerts.length === 0 && <p className={s.empty}>Todo en orden. Aquí aparecen los grupos sin avance, sin gente o a punto de cerrar.</p>}
            {data.alerts.map((a, i) => (
              <Link key={i} href={a.href} className={s.row}>
                <span className={s.alertIco}>
                  <Icon name={ALERT_ICON[a.kind]} size={18} stroke={2.2} />
                </span>
                <span className={s.rowText}>
                  <span className={s.rowTitle}>{a.title}</span>
                  <span className={s.meta}>{a.detail}</span>
                </span>
                <span className={s.rowCta}>{a.cta}</span>
              </Link>
            ))}
          </section>

          <section aria-labelledby="viene" className={s.panel}>
            <h2 id="viene" className={s.h2}>
              Lo que viene
            </h2>
            {data.upcoming.length === 0 && <p className={s.empty}>No hay cierres programados. Las fechas de cierre de los grupos aparecen aquí.</p>}
            {data.upcoming.map((u, i) => (
              <Link key={i} href={u.href} className={s.row}>
                <span className={s.date}>
                  <span className={s.dateDay}>{u.day}</span>
                  <span className={s.dateMonth}>{u.month}</span>
                </span>
                <span className={s.rowText}>
                  <span className={s.rowTitle}>{u.title}</span>
                  <span className={s.meta}>{u.detail}</span>
                </span>
                {u.pendientes > 0 && (
                  <span className={s.chip} style={{ background: "#FFF1E3", color: "#A8541A" }}>
                    {u.pendientes} sin terminar
                  </span>
                )}
              </Link>
            ))}
          </section>
        </div>
      </div>

      {data.news.length > 0 && (
        <section aria-labelledby="novedades" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className={s.sectionHead}>
            <div>
              <h2 id="novedades" className={s.h2}>
                Novedades del catálogo
              </h2>
              <p className={s.hint}>
                {isSuper ? "Lo último que se sumó a la Biblioteca, listo para asignar." : "Actividades que puedes pedir a Antídoto para tu equipo."}
              </p>
            </div>
            <Link href="/admin/biblioteca" className={s.textLink}>
              Ir a la Biblioteca
              <Icon name="chevron" size={14} stroke={2.4} />
            </Link>
          </div>
          <div className={s.grid}>
            {data.news.map((n) => (
              <Link key={n.id} href={n.href} className={s.ticket}>
                <KindThumb
                  kind={n.kind}
                  iconSize={46}
                  overlay={
                    <>
                      <span className={s.thumbChip} style={{ top: 12, left: 12 }}>
                        {KIND_META[n.kind].name}
                      </span>
                      {n.isNew && (
                        <span className={s.chip} style={{ position: "absolute", top: 12, right: 12, background: "#0F181D", color: "#80DCFF" }}>
                          NUEVO
                        </span>
                      )}
                    </>
                  }
                />
                <div className={s.cardBody}>
                  <span className={s.cardTitle}>{n.title}</span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
