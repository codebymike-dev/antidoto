import { currentUser } from "@/lib/auth";
import { filterByTopic, listScenes, requestAction } from "@/lib/library-catalog";
import CategoryPage from "@/components/admin/library/CategoryPage";

export const dynamic = "force-dynamic";

export default async function EscenasPage({ searchParams }: { searchParams: Promise<{ tema?: string; q?: string }> }) {
  const user = (await currentUser())!;
  const isSuper = user.role === "super";
  const { tema = "", q = "" } = await searchParams;
  const items = await listScenes(user);
  const base = "/admin/biblioteca/escenas";
  const { shown, filters, current } = filterByTopic(items, base, tema, q);

  return (
    <CategoryPage
      kind="escenas"
      description="Cada persona entra desde su celular o computador, recorre escenas ilustradas a su ritmo, encuentra los riesgos escondidos y aprende la forma correcta."
      steps={
        isSuper
          ? ["Asignas la actividad a una empresa y sus grupos.", "Cada persona entra con el código del grupo y juega a su ritmo.", "Ves el avance por grupo y se generan los certificados."]
          : ["Antídoto asigna la actividad a tus grupos.", "Cada persona entra con el código del grupo y juega a su ritmo.", "Ves el avance por grupo y descargas los certificados."]
      }
      total={items.length}
      unit={["actividad", "actividades"]}
      items={shown}
      filters={filters}
      search={{ action: base, q, hidden: current ? { tema: current } : undefined }}
      extra={isSuper ? null : { title: "¿Buscas otro tema?", text: "Cuéntale a Antídoto qué necesita tu equipo y lo preparamos.", action: requestAction(null, user.company_name) }}
      emptyText={q ? "Ninguna escena coincide con la búsqueda." : "Aún no hay escenas en este tema."}
    />
  );
}
