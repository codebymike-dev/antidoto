import { currentUser } from "@/lib/auth";
import { listLiveGames } from "@/lib/library-catalog";
import { createGame } from "@/lib/live-games-actions";
import CategoryPage from "@/components/admin/library/CategoryPage";
import { hub as s } from "@/components/admin/hub";

export const dynamic = "force-dynamic";

type Origen = "todos" | "global" | "empresa";

export default async function JuegosCatalogoPage({ searchParams }: { searchParams: Promise<{ origen?: string; q?: string }> }) {
  const user = (await currentUser())!;
  const isSuper = user.role === "super";
  const { origen: raw, q = "" } = await searchParams;
  const origen: Origen = raw === "global" || raw === "empresa" ? raw : "todos";
  const all = await listLiveGames(user, q.trim());
  const shown = origen === "todos" ? all : all.filter((g) => g.origin === origen);
  const base = "/admin/biblioteca/juegos";
  const link = (o: Origen) => {
    const params = new URLSearchParams();
    if (o !== "todos") params.set("origen", o);
    if (q.trim()) params.set("q", q.trim());
    const qs = params.toString();
    return qs ? `${base}?${qs}` : base;
  };
  const labels: Record<Origen, string> = isSuper
    ? { todos: "Todos", global: "Globales", empresa: "De empresas" }
    : { todos: "Todos", global: "Del catálogo", empresa: "De mi empresa" };

  const newGame = (
    <form action={createGame}>
      <button type="submit" className={s.darkButton}>
        ＋ Nuevo juego
      </button>
    </form>
  );

  return (
    <CategoryPage
      kind="juegos"
      description="Se proyectan en la sala y todos responden desde el celular con un PIN: quiz, verdadero o falso, encuestas y nube de palabras. Ideales para abrir o cerrar una sesión."
      steps={[
        "Eliges un juego del catálogo o creas uno propio.",
        "Lo lanzas: se proyecta un PIN y cada persona entra desde su celular.",
        "Al final ves el podio y descargas el reporte de respuestas.",
      ]}
      total={all.length}
      unit={["juego", "juegos"]}
      items={shown}
      filters={(["todos", "global", "empresa"] as const).map((o) => ({ label: labels[o], href: link(o), on: o === origen }))}
      search={{ action: base, q, hidden: origen !== "todos" ? { origen } : undefined }}
      tools={newGame}
      extra={{
        title: "Crear juego en vivo",
        text: isSuper ? "Quiz, verdadero o falso, encuesta o nube de palabras, para todas las empresas o para una." : "Quiz, verdadero o falso, encuesta o nube de palabras, solo para tu empresa.",
        action: (
          <form action={createGame}>
            <button type="submit" className={s.cta}>
              Empezar
            </button>
          </form>
        ),
      }}
      emptyText={q ? "Ningún juego coincide con la búsqueda." : origen === "empresa" ? "Todavía no hay juegos propios. Crea uno con el botón de arriba." : "Aún no hay juegos en vivo."}
    />
  );
}
