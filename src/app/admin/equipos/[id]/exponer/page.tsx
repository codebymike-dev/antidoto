import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { teamExpo } from "@/lib/expo-data";
import { BRICKS_VISIBLE } from "@/lib/bricks/visible";
import ExpoStage from "@/components/bricks/expo/ExpoStage";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Exposición de las obras",
  robots: { index: false, follow: false },
};

// Cada equipo expone su obra al terminar la sesión. Las fotos las toma el proyector de la sala.
export default async function ExponerEquiposPage({ params }: { params: Promise<{ id: string }> }) {
  if (!BRICKS_VISIBLE) notFound();
  const user = await currentUser();
  if (!user) redirect("/admin/login");
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const expo = await teamExpo(id, user);
  if (!expo) notFound();

  const notice =
    expo.missingPhotos > 0
      ? `${expo.missingPhotos === 1 ? "A una obra le falta la foto" : `A ${expo.missingPhotos} obras les falta la foto`}: abre la pantalla de la sala para que el proyector la tome y vuelve a cargar esta.`
      : null;
  return <ExpoStage expo={expo} target={{ sessionId: id }} storageKey={`equipos:${id}`} notice={notice} />;
}
