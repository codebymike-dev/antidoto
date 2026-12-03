import { fail, json, matchIdParam, readJson, requireHost } from "@/lib/live-http";
import { addBrickBots, brickSimTick, setBrickSimPaused } from "@/lib/sandbox/sandbox";

/**
 * Modo demo: el proyector de una sala de construcción con constructores simulados llama esto
 * cada segundo ("tick") para que entren, construyan, escriban y voten. Sin proyector abierto,
 * nadie se mueve.
 */
export async function POST(request: Request, ctx: RouteContext<"/api/demo/equipos/[sessionId]">) {
  const user = await requireHost(request);
  if (user instanceof Response) return user;
  if (user.role !== "super") return fail("Solo el superadmin usa el modo demo.", 403);
  const sessionId = matchIdParam((await ctx.params).sessionId);
  if (!sessionId) return fail("Sala inválida.", 404);
  const body = await readJson(request);

  if (body.action === "pause" || body.action === "resume") {
    const res = await setBrickSimPaused(sessionId, body.action === "pause");
    if (!res.ok) return fail(res.error, res.status);
  } else if (body.action === "add") {
    const res = await addBrickBots(sessionId, Number(body.n) || 5);
    if (!res.ok) return fail(res.error, res.status);
  } else if (body.action !== "tick") {
    return fail("Acción no válida.");
  }
  const res = await brickSimTick(sessionId, user);
  return res.ok ? json(res.sim) : fail(res.error, res.status);
}
