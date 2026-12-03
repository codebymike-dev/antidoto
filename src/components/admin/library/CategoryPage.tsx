import Link from "next/link";
import type { ReactNode } from "react";
import type { CatalogAction, CatalogItem, CatalogKind } from "@/lib/library-catalog";
import FlapText from "@/components/motion/FlapText";
import CatalogCard, { ActionButton } from "./CatalogCard";
import { Icon, KindThumb, KIND_META, hub as s } from "@/components/admin/hub";
import GuideHelp from "@/components/admin/guide/GuideHelp";

// Página de una categoría de la Biblioteca: ruta de vuelta, cabecera con el "cómo funciona",
// filtros y tarjetas. Las tres categorías la comparten para que se lean igual.

export interface CategoryFilter {
  label: string;
  href: string;
  on: boolean;
}

export default function CategoryPage({
  kind,
  description,
  steps,
  total,
  unit,
  items,
  filters,
  search,
  tools,
  extra,
  emptyText,
}: {
  kind: CatalogKind;
  description: string;
  steps: string[];
  total: number;
  unit: [string, string];
  items: CatalogItem[];
  filters: CategoryFilter[];
  /** Ruta del formulario de búsqueda y lo que ya se buscó; nulo = sin buscador. */
  search: { action: string; q: string; hidden?: Record<string, string> } | null;
  tools?: ReactNode;
  /** Tarjeta punteada al final de la grilla (crear o pedir algo). */
  extra?: { title: string; text: string; action: CatalogAction | ReactNode } | null;
  emptyText: string;
}) {
  const meta = KIND_META[kind];
  return (
    <div className={s.page}>
      <nav aria-label="Ruta" className={s.crumbs}>
        <Link href="/admin/biblioteca">
          <Icon name="back" size={15} stroke={2.4} />
          Biblioteca
        </Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page" style={{ color: "#0F181D", fontWeight: 600 }}>
          {meta.name}
        </span>
      </nav>

      <section aria-labelledby="titulo" className={s.hero}>
        <KindThumb kind={kind} className={s.heroThumb} iconSize={76} />
        <div className={s.heroBody}>
          <div className={s.heroTop}>
            <div style={{ display: "flex", flexDirection: "column", gap: 6, maxWidth: 620 }}>
              <h1 id="titulo" className={s.title}>
                {meta.name}
                <GuideHelp />
              </h1>
              <p className={s.lead} style={{ margin: 0 }}>
                {description}
              </p>
            </div>
            <span className={s.heroCount}>
              <FlapText text={String(total).padStart(2, "0")} tone="dark" />
              <span>{total === 1 ? unit[0] : unit[1]}</span>
            </span>
          </div>
          <ol className={s.steps} aria-label="Cómo funciona">
            {steps.map((text, i) => (
              <li key={i}>
                <span className={s.stepN}>{i + 1}</span>
                <span>{text}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <div className={s.toolbar} data-guide="biblioteca-filtros">
        <div className={s.pills} role="group" aria-label="Filtrar">
          {filters.map((f) => (
            <Link key={f.label} href={f.href} className={f.on ? s.pillOn : s.pill} aria-current={f.on ? "true" : undefined} scroll={false}>
              {f.label}
            </Link>
          ))}
        </div>
        <div className={s.tools}>
          {search && (
            <form action={search.action} className={s.search} role="search">
              {Object.entries(search.hidden ?? {}).map(([k, v]) => (
                <input key={k} type="hidden" name={k} value={v} />
              ))}
              <Icon name="search" size={16} stroke={2.2} />
              <input name="q" type="search" defaultValue={search.q} placeholder={`Buscar ${meta.short}`} aria-label={`Buscar en ${meta.name}`} />
            </form>
          )}
          {tools}
        </div>
      </div>

      {items.length === 0 && <p className={s.empty}>{emptyText}</p>}

      <div className={s.grid}>
        {items.map((item, i) =>
          // La guía «Editar los textos de una escena» ilumina la primera escena.
          i === 0 && kind === "escenas" ? (
            <div key={item.key} data-guide="biblioteca-escena" style={{ display: "flex", flexDirection: "column" }}>
              <CatalogCard item={item} kind={kind} />
            </div>
          ) : (
            <CatalogCard key={item.key} item={item} kind={kind} />
          )
        )}
        {extra && (
          <div className={s.ghost}>
            <span className={s.ico}>
              <Icon name={kind === "juegos" ? "plus" : "chat"} size={20} stroke={2.2} />
            </span>
            <span className={s.ghostTitle}>{extra.title}</span>
            <span className={s.ghostText}>{extra.text}</span>
            {isAction(extra.action) ? <ActionButton action={extra.action} /> : extra.action}
          </div>
        )}
      </div>
    </div>
  );
}

function isAction(x: unknown): x is CatalogAction {
  return typeof x === "object" && x !== null && "type" in x && typeof (x as { type: unknown }).type === "string" && "label" in x;
}
