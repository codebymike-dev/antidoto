import { fail, json, matchIdParam, readJson, requireHost } from "@/lib/live-http";
import { activitySimTick, setActivitySimPaused } from "@/lib/sandbox/sandbox";

/** Modo demo: la página pide un paso cada pocos segundos mientras la actividad simulada avanza. */
export async function POST(request: Request, ctx: RouteContext<"/api/demo/actividad/[codeId]">) {
  const user = await requireHost(request);
  if (user instanceof Response) return user;
  if (user.role !== "super") return fail("Solo el superadmin usa el modo demo.", 403);
  const codeId = matchIdParam((await ctx.params).codeId);
  if (!codeId) return fail("Actividad inválida.", 404);
  const body = await readJson(request);

  if (body.action === "pause" || body.action === "resume") {
    const res = await setActivitySimPaused(codeId, body.action === "pause");
    if (!res.ok) return fail(res.error, res.status);
  } else if (body.action !== "tick") {
    return fail("Acción no válida.");
  }
  const res = await activitySimTick(codeId);
  return res.ok ? json(res.sim) : fail(res.error, res.status);
}
