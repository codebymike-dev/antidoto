import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLegalTexts } from "@/lib/queries";
import { playerSnapshot } from "@/lib/brick-session";
import { brickPlayerId } from "@/lib/brick-http";
import TeamPlayerApp from "@/components/bricks/team/TeamPlayerApp";
import { BRICKS_VISIBLE } from "@/lib/bricks/visible";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Construir en equipo",
  description: "Entra a la construcción en equipo con el PIN que ves en la pantalla.",
};

/** Cuánto sigue abierto el cierre de una sesión terminada en el celular de cada jugador. */
const CLOSING_WINDOW_MS = 3 * 60 * 60 * 1000;

const LEGAL_NO_DISPONIBLE =
  "No pudimos cargar este texto en este momento. Escríbenos a antidotocolombia.com si necesitas consultarlo.";

export default async function ConstruirPage({ searchParams }: { searchParams: Promise<{ pin?: string }> }) {
  if (!BRICKS_VISIBLE) notFound();
  const { pin: rawPin = "" } = await searchParams;
  const pin = rawPin.replace(/\D/g, "").slice(0, 6);
  // Si ya está en una sesión (recargó o volvió de otra app), sigue con su equipo. Una sesión
  // terminada se le sigue mostrando un rato, porque al cierre el equipo escribe la argumentación
  // de su obra; después de eso, el celular queda listo para entrar con otro PIN.
  const playerId = await brickPlayerId();
  const current = playerId ? await playerSnapshot(playerId) : null;
  const s = current?.ok ? current.view.session : null;
  const recent = s !== null && (s.status !== "finished" || (s.endsMs !== null && s.serverNow - s.endsMs < CLOSING_WINDOW_MS && (!pin || pin === s.pin)));
  const initial = current?.ok && recent ? current.view : null;
  const legal = await getLegalTexts().catch(() => ({ privacidad: LEGAL_NO_DISPONIBLE, terminos: LEGAL_NO_DISPONIBLE }));

  return <TeamPlayerApp initial={initial} initialPin={pin} policyText={legal.privacidad} termsText={legal.terminos} />;
}
