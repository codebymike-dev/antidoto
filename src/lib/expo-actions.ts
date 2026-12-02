"use server";

import { requireUser } from "./admin-guard";
import { parseExpoTime } from "./bricks/expo";
import { storeExpoSeconds } from "./expo-data";

export type ExpoTarget = { missionId: string; companyId: number } | { sessionId: number };

/** El proyector guarda el tiempo de exposición que el admin ajustó, para la próxima vez. */
export async function saveExpoSeconds(target: ExpoTarget, seconds: number): Promise<{ ok: boolean; error?: string }> {
  const user = await requireUser();
  const parsed = parseExpoTime(seconds);
  if (!parsed.ok) return { ok: false, error: parsed.error };
  const clean: ExpoTarget =
    "sessionId" in target
      ? { sessionId: Number(target.sessionId) }
      : { missionId: String(target.missionId), companyId: Number(target.companyId) };
  const saved = await storeExpoSeconds(clean, parsed.value, user);
  return saved ? { ok: true } : { ok: false, error: "No tienes acceso a esta actividad." };
}
