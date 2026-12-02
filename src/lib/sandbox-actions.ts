"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { audit, requireSuper } from "./admin-guard";
import { isArrival, isCrowd } from "./sandbox/crowd";
import { createActivitySim, createLiveSim, resetSandbox } from "./sandbox/sandbox";

export type DemoState = { error: string } | null;

/** Abre una partida en vivo con público simulado y lleva a la pantalla del proyector. */
export async function startLiveDemo(_prev: DemoState, formData: FormData): Promise<DemoState> {
  const user = await requireSuper();
  const crowd = formData.get("crowd");
  const arrival = formData.get("arrival");
  if (!isCrowd(crowd) || !isArrival(arrival)) return { error: "Elige cómo es el grupo y cómo llega." };
  const res = await createLiveSim(user, {
    gameId: Number(formData.get("gameId")),
    bots: Number(formData.get("bots")),
    crowd,
    arrival,
  });
  if (!res.ok) return { error: res.error };
  redirect(`/admin/vivo/${res.matchId}`);
}

/** Crea un código de prueba de una actividad y la llena con participantes simulados. */
export async function startActivityDemo(_prev: DemoState, formData: FormData): Promise<DemoState> {
  await requireSuper();
  const crowd = formData.get("crowd");
  if (!isCrowd(crowd)) return { error: "Elige cómo es el grupo." };
  const res = await createActivitySim({
    experienceKey: String(formData.get("experience") ?? ""),
    people: Number(formData.get("people")),
    crowd,
    minutes: Number(formData.get("minutes")),
    askCargo: formData.get("askCargo") === "on",
    askPlace: formData.get("askPlace") === "on",
  });
  if (!res.ok) return { error: res.error };
  revalidatePath("/admin/demo");
  redirect(`/admin/demo?creada=${encodeURIComponent(res.code)}#actividades`);
}

/** Vacía el modo demo: partidas y actividades de prueba con todos sus datos. */
export async function resetDemo() {
  const user = await requireSuper();
  await resetSandbox();
  await audit("Modo demo vaciado.", user);
  revalidatePath("/admin/demo");
  redirect("/admin/demo?vaciado=1");
}
