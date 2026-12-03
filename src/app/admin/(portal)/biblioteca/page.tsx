import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { BRICKS_VISIBLE } from "@/lib/bricks/visible";
import { catalogCounts, type CatalogKind } from "@/lib/library-catalog";
import FlapText from "@/components/motion/FlapText";
import { Icon, KindThumb, KIND_META, Perf, hub as s } from "@/components/admin/hub";
import GuideHelp from "@/components/admin/guide/GuideHelp";

// Portada de la Biblioteca (rediseño aprobado el 2026-12-02): una tarjeta grande por categoría.
// Cada categoría tiene su propia página; aquí solo se elige por dónde entrar.

export const dynamic = "force-dynamic";

const LEGACY: Record<string, CatalogKind> = { escenas: "escenas", juegos: "juegos", construccion: "construccion" };

function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

export default async function BibliotecaPage({ searchParams }: { searchParams: Promise<{ tipo?: string }> }) {
  // Los enlaces viejos con ?tipo= llevan a la página de su categoría.
  const { tipo } = await searchParams;
  if (tipo && LEGACY[tipo] && (tipo !== "construccion" || BRICKS_VISIBLE)) redirect(KIND_META[LEGACY[tipo]].href);

  const user = (await currentUser())!;
  const isSuper = user.role === "super";
  const { scenes, builds, games } = await catalogCounts(user);

  const assignedScenes = scenes.filter((i) => i.status?.tone === "ok").length;
  const assignedBuilds = builds.filter((i) => i.status?.tone === "ok").length;
  const ownGames = games.filter((g) => g.origin === "empresa").length;

  const cats: { kind: CatalogKind; mode: string; desc: string; examples: string[]; count: number; countLabel: string }[] = [
    {
      kind: "escenas",
      mode: "A su ritmo",
      desc: "Cada persona entra desde su celular o computador, recorre escenas ilustradas, encuentra los riesgos escondidos y aprende la forma correcta de hacer las cosas.",
      examples: scenes.slice(0, 3).map((i) => i.title),
      count: scenes.length,
      countLabel: isSuper
        ? scenes.length === 1
          ? "actividad"
          : "actividades"
        : `${scenes.length === 1 ? "actividad" : "actividades"} · ${plural(assignedScenes, "asignada", "asignadas")} a tu equipo`,
    },
    {
      kind: "juegos",
      mode: "En sala",
      desc: "Se proyectan en la sala y todos responden desde el celular con un PIN: quiz, verdadero o falso, encuestas y nube de palabras. Ideales para abrir o cerrar una sesión.",
      examples: games.slice(0, 3).map((g) => g.title),
      count: games.length,
      countLabel: `${games.length === 1 ? "juego" : "juegos"} · ${isSuper ? plural(ownGames, "de empresa", "de empresas") : plural(ownGames, "de tu empresa", "de tu empresa")}`,
    },
    ...(BRICKS_VISIBLE
      ? [
          {
            kind: "construccion" as const,
            mode: "Individual o en equipo",
            desc: "Cada persona o equipo arma su obra con ladrillos 3D a partir de una consigna, y luego la presenta al grupo. Sirve para trabajo en equipo, comunicación y creatividad.",
            examples: builds.slice(0, 3).map((b) => b.title),
            count: builds.length,
            countLabel: isSuper ? (builds.length === 1 ? "reto" : "retos") : `${builds.length === 1 ? "reto" : "retos"} · ${plural(assignedBuilds, "asignado", "asignados")}`,
          },
        ]
      : []),
  ];

  return (
    <div className={s.page}>
      <header>
        <h1 className={s.title}>
          Biblioteca
          <GuideHelp />
        </h1>
        <p className={s.lead}>
          {isSuper
            ? `${cats.length === 3 ? "Tres" : "Dos"} formas de jugar. Entra a una categoría para ver sus actividades y asignarlas a una empresa.`
            : `${cats.length === 3 ? "Tres" : "Dos"} formas de jugar. Entra a una categoría para ver lo que tu equipo ya tiene y lo que puedes pedir.`}
        </p>
      </header>

      <nav aria-label="Categorías de la Biblioteca" className={s.cats} data-guide="biblioteca-categorias">
        {cats.map((c) => {
          const meta = KIND_META[c.kind];
          return (
            <Link key={c.kind} href={meta.href} className={s.cat}>
              <KindThumb
                kind={c.kind}
                className={s.catThumb}
                iconSize={84}
                overlay={
                  <span className={s.thumbChip} style={{ left: 16, top: 16 }}>
                    {c.mode}
                  </span>
                }
              />
              <span className={s.catBody}>
                <span className={s.catText}>
                  <span className={s.catTitle}>
                    <span className={s.dot} style={{ background: meta.dot }} />
                    {meta.name}
                  </span>
                  <span className={s.catDesc}>{c.desc}</span>
                  {c.examples.length > 0 && (
                    <span className={s.facts} style={{ marginTop: 6 }}>
                      {c.examples.map((e) => (
                        <span key={e} className={s.fact}>
                          {e}
                        </span>
                      ))}
                    </span>
                  )}
                </span>
                <Perf />
                <span className={s.stub}>
                  <span className={s.count}>
                    <FlapText text={String(c.count).padStart(2, "0")} />
                    {c.countLabel}
                  </span>
                  <span className={s.cta}>
                    Ver {meta.short}
                    <Icon name="arrow" size={15} stroke={2.4} />
                  </span>
                </span>
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
