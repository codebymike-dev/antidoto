import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { worksRegistry } from "@/lib/works-registry";
import { csvCell, formatDateTime } from "@/lib/live-report-format";
import { BRICKS_VISIBLE } from "@/lib/bricks/visible";

/** El registro de obras en CSV: una fila por obra, con su argumentación completa. */
export async function GET(request: Request) {
  if (!BRICKS_VISIBLE) return new NextResponse("No encontrado", { status: 404 });
  const user = await currentUser();
  if (!user) return new NextResponse("No autorizado", { status: 401 });

  const url = new URL(request.url);
  const empresa = Number(url.searchParams.get("empresa"));
  const actividad = url.searchParams.get("actividad") ?? "";
  const registry = await worksRegistry(user, {
    companyId: user.role === "super" && empresa > 0 ? empresa : null,
    activity: /^(m:bld-[\w-]+|s:\d+)$/.test(actividad) ? actividad : null,
  });

  const header = ["Empresa", "Actividad", "Tipo", "Autor", "Titulo", "Argumentacion", "Piezas", "Fecha", "Privada"];
  const lines = [header.join(",")];
  for (const c of registry)
    for (const a of c.activities)
      for (const w of a.works)
        lines.push(
          [c.name, a.title, a.kind === "individual" ? "Individual" : "Equipo", w.author, w.title, w.argument, w.brickCount, formatDateTime(w.date), w.hidden ? "Sí" : "No"]
            .map(csvCell)
            .join(","),
        );

  // BOM para que Excel abra bien los acentos.
  const csv = "\uFEFF" + lines.join("\r\n");
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent("registro_de_obras.csv")}`,
      "Cache-Control": "no-store",
    },
  });
}
