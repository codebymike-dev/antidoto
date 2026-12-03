import Link from "next/link";
import type { CatalogAction, CatalogItem, CatalogKind } from "@/lib/library-catalog";
import { launchMatch } from "@/lib/live-games-actions";
import SceneThumb from "@/components/experience/SceneThumb";
import BuildThumb from "@/components/bricks/BuildThumb";
import { KindThumb, Perf, hub as s } from "@/components/admin/hub";

const STATUS_TONE = {
  ok: { background: "#E8F7EF", color: "#147A55" },
  new: { background: "#0F181D", color: "#80DCFF" },
  muted: { background: "#F1F7F9", color: "#3C5560" },
} as const;

export function ActionButton({ action }: { action: CatalogAction }) {
  switch (action.type) {
    case "link":
      return (
        <Link href={action.href} className={action.quiet ? s.ctaQuiet : s.cta}>
          {action.label}
        </Link>
      );
    case "external":
      return (
        <a href={action.href} target="_blank" rel="noopener noreferrer" className={action.quiet ? s.ctaQuiet : s.cta}>
          {action.label}
        </a>
      );
    case "launch":
      return (
        <form action={launchMatch}>
          <input type="hidden" name="id" value={action.gameId} />
          <button type="submit" className={s.cta}>
            {action.label}
          </button>
        </form>
      );
    case "note":
      return <span className={s.meta}>{action.label}</span>;
  }
}

export default function CatalogCard({ item, kind }: { item: CatalogItem; kind: CatalogKind }) {
  const art =
    item.thumb.type === "scene" ? (
      <SceneThumb scene={item.thumb.scene} label={`Escena de ${item.title}`} />
    ) : item.thumb.type === "build" ? (
      <BuildThumb kind={item.thumb.kind} label={`Ladrillos de ${item.title}`} />
    ) : undefined;

  return (
    <article className={s.card}>
      <Link href={item.href} aria-label={`Abrir ${item.title}`} style={{ display: "block" }} tabIndex={-1}>
        <KindThumb
          kind={kind}
          overlay={
            <>
              <span className={s.thumbChip} style={{ left: 12, bottom: 12 }}>
                {item.note}
              </span>
              {item.status && (
                <span className={s.chip} style={{ position: "absolute", top: 12, right: 12, ...STATUS_TONE[item.status.tone] }}>
                  {item.status.label}
                </span>
              )}
            </>
          }
        >
          {art}
        </KindThumb>
      </Link>
      <div className={s.cardBody}>
        <span className={s.tag}>{item.tag}</span>
        <h2 className={s.cardTitle}>
          <Link href={item.href}>{item.title}</Link>
        </h2>
        <p className={s.cardDesc}>{item.description}</p>
        <div className={s.cardFacts}>
          {item.facts.map((f) => (
            <span key={f} className={s.fact}>
              {f}
            </span>
          ))}
        </div>
      </div>
      <Perf />
      <div className={s.stub}>
        <span>{item.usage}</span>
        <ActionButton action={item.action} />
      </div>
    </article>
  );
}
