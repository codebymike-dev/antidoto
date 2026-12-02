import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { individualExpo } from "@/lib/expo-data";
import { BRICKS_VISIBLE } from "@/lib/bricks/visible";
import ExpoStage from "@/components/bricks/expo/ExpoStage";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Exposición de las obras",
  robots: { index: false, follow: false },
};

// Fuera del layout del portal: pantalla completa, para proyectarla mientras cada persona expone.
export default async function ExponerPage({ params }: { params: Promise<{ missionId: string; companyId: string }> }) {
  if (!BRICKS_VISIBLE) notFound();
  const user = await currentUser();
  if (!user) redirect("/admin/login");
  const { missionId, companyId: raw } = await params;
  const companyId = Number(raw);
  if (!Number.isInteger(companyId) || companyId <= 0) notFound();
  const expo = await individualExpo(missionId, companyId, user);
  if (!expo) notFound();

  return <ExpoStage expo={expo} target={{ missionId, companyId }} storageKey={`${missionId}:${companyId}`} />;
}
