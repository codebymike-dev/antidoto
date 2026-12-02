import { fail, json, matchIdParam, readJson, requireHost } from "@/lib/live-http";
import { addLiveBots, liveSimTick, setLiveSimPaused } from "@/lib/sandbox/sandbox";

/**
 * Modo demo: la pantalla del host de una partida con público simulado llama esto cada
 * segundo ("tick") para que los bots entren y respondan. No hay un proceso vivo aparte:
 * si se cierra el proyector, los bots se quedan quietos.
 */
export async function POST(request: Request, ctx: RouteContext<"/api/demo/vivo/[matchId]">) {
  const user = await requireHost(request);
  if (user instanceof Response) return user;
  if (user.role !== "super") return fail("Solo el superadmin usa el modo demo.", 403);
  const matchId = matchIdParam((await ctx.params).matchId);
  if (!matchId) return fail("Partida inválida.", 404);
  const body = await readJson(request);

  if (body.action === "pause" || body.action === "resume") {
    const res = await setLiveSimPaused(matchId, user, body.action === "pause");
    if (!res.ok) return fail(res.error, res.status);
  } else if (body.action === "add") {
    const res = await addLiveBots(matchId, user, Number(body.n) || 10);
    if (!res.ok) return fail(res.error, res.status);
  } else if (body.action !== "tick") {
    return fail("Acción no válida.");
  }
  const res = await liveSimTick(matchId, user);
  return res.ok ? json(res.sim) : fail(res.error, res.status);
}
