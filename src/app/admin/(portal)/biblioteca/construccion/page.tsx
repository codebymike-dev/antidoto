import { notFound } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { BRICKS_VISIBLE } from "@/lib/bricks/visible";
import { filterByTopic, listBuilds, requestAction } from "@/lib/library-catalog";
import CategoryPage from "@/components/admin/library/CategoryPage";

export const dynamic = "force-dynamic";

export default async function ConstruccionPage({ searchParams }: { searchParams: Promise<{ tema?: string; q?: string }> }) {
  if (!BRICKS_VISIBLE) notFound();
  const user = (await currentUser())!;
  const isSuper = user.role === "super";
  const { tema = "", q = "" } = await searchParams;
  const items = await listBuilds(user);
  const base = "/admin/biblioteca/construccion";
  const { shown, filters, current } = filterByTopic(items, base, tema, q);

  return (
    <CategoryPage
      kind="construccion"
      description="Cada persona o equipo arma su obra con ladrillos 3D a partir de una consigna, y luego la presenta al grupo."
      steps={[
        isSuper ? "Eliges el reto y lo asignas a una empresa, o lo lanzas en sala." : "Eliges un reto en equipo para jugar en sala, o pides uno a Antídoto.",
        "Cada persona o equipo construye desde su celular o computador.",
        "Las obras se proyectan para que cada quien cuente la suya.",
      ]}
      total={items.length}
      unit={["reto", "retos"]}
      items={shown}
      filters={filters}
      search={{ action: base, q, hidden: current ? { tema: current } : undefined }}
      extra={isSuper ? null : { title: "¿Buscas otro reto?", text: "Cuéntale a Antídoto qué quieres trabajar con tu equipo.", action: requestAction(null, user.company_name) }}
      emptyText={q ? "Ningún reto coincide con la búsqueda." : "Aún no hay retos en este tema."}
    />
  );
}
