// Prueba de punta a punta del modo demo contra la base local y `next dev -p 3100`.
import { createHash, randomBytes } from "node:crypto";
import { createClient } from "@libsql/client";

const BASE = "http://localhost:3100";
if (!/127\.0\.0\.1/.test(process.env.TURSO_DATABASE_URL ?? "")) throw new Error("solo base local");
const db = createClient({ url: process.env.TURSO_DATABASE_URL, authToken: process.env.TURSO_AUTH_TOKEN });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
let tempGame = null;
const check = (ok, label) => {
  if (!ok) fails++;
  console.log(`${ok ? "ok   " : "FALLO"} ${label}`);
};

const token = randomBytes(32).toString("hex");
const tokenHash = createHash("sha256").update(token).digest("hex");
const admin = (await db.execute("SELECT id FROM admin_users WHERE role = 'super' ORDER BY id LIMIT 1")).rows[0];
await db.execute({ sql: "INSERT INTO sessions (token_hash, admin_user_id, expires_at) VALUES (?, ?, ?)", args: [tokenHash, admin.id, new Date(Date.now() + 3600e3).toISOString()] });
const cookie = `antidoto_session=${token}`;
async function call(path, body) {
  const res = await fetch(BASE + path, {
    method: body ? "POST" : "GET",
    headers: { "content-type": "application/json", origin: BASE, cookie },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = null;
  try { data = JSON.parse(text); } catch { data = text; }
  return { status: res.status, data };
}

try {
  // --- Empresa de prueba (lo que haría ensureSandboxCompany)
  let sb = (await db.execute("SELECT company_id FROM sandbox_company")).rows[0]?.company_id;
  if (!sb) {
    const r = await db.execute("INSERT INTO companies (name) VALUES ('Modo demo (pruebas)')");
    sb = Number(r.lastInsertRowid);
    await db.execute({ sql: "INSERT INTO sandbox_company (company_id) VALUES (?)", args: [sb] });
  }

  // --- Juego temporal de 3 preguntas (quiz, encuesta, nube)
  const g = await db.execute({ sql: "INSERT INTO live_games (title, created_by) VALUES ('Prueba modo demo', ?)", args: [admin.id] });
  tempGame = Number(g.lastInsertRowid);
  const qs = [["quiz", "¿Qué EPP protege los oídos?", [["Casco", 0], ["Tapones", 1], ["Guantes", 0], ["Botas", 0]]], ["encuesta", "¿Cómo te sientes hoy?", [["Bien", 0], ["Cansado", 0], ["Con energía", 0]]], ["nube", "Una palabra sobre seguridad", []]];
  for (const [i, [type, prompt, opts]] of qs.entries()) {
    const q = await db.execute({ sql: "INSERT INTO live_questions (game_id, position, type, prompt, time_limit) VALUES (?, ?, ?, ?, 15)", args: [tempGame, i + 1, type, prompt] });
    for (const [k, [text, ok]] of opts.entries()) await db.execute({ sql: "INSERT INTO live_options (question_id, position, text, is_correct) VALUES (?, ?, ?, ?)", args: [Number(q.lastInsertRowid), k + 1, text, ok] });
  }

  // --- Partida en vivo con 40 bots que llegan de golpe
  const game = (await db.execute("SELECT g.id, (SELECT COUNT(*) FROM live_questions q WHERE q.game_id = g.id) n FROM live_games g WHERE archived_at IS NULL ORDER BY n DESC LIMIT 1")).rows[0];
  const created = await call("/api/live/matches", { gameId: Number(game.id) });
  check(created.status === 201, `partida creada (${created.status})`);
  const matchId = created.data.matchId;
  await db.execute({ sql: "UPDATE live_matches SET company_id = ? WHERE id = ?", args: [sb, matchId] });
  await db.execute({ sql: "INSERT INTO sandbox_live_sims (match_id, bots, crowd, arrival, seed, started_ms) VALUES (?, 40, 'mixto', 'golpe', 12345, ?)", args: [matchId, Date.now()] });

  const page = await call(`/admin/vivo/${matchId}`);
  check(page.status === 200 && String(page.data).includes("Modo demo"), "el proyector muestra el panel del modo demo");

  for (let i = 0; i < 8; i++) {
    await call(`/api/demo/vivo/${matchId}`, { action: "tick" });
    await sleep(900);
  }
  let st = (await call(`/api/demo/vivo/${matchId}`, { action: "tick" })).data;
  check(st.joined >= 36, `entraron ${st.joined}/40 en ~8 s`);

  // Pausa: nadie más entra; +10 suma gente
  await call(`/api/demo/vivo/${matchId}`, { action: "add", n: 10 });
  st = (await call(`/api/demo/vivo/${matchId}`, { action: "tick" })).data;
  check(st.bots === 50, `se sumaron 10 (${st.bots})`);
  for (let i = 0; i < 7; i++) { await call(`/api/demo/vivo/${matchId}`, { action: "tick" }); await sleep(900); }

  const totalQ = Number(game.n);
  for (let position = 1; position <= totalQ; position++) {
    const cmd = await call(`/api/live/host/${matchId}/command`, { command: position === 1 ? "start" : "next" });
    check(cmd.status === 200, `pregunta ${position}: abierta`);
    let snap;
    const t0 = Date.now();
    for (;;) {
      await call(`/api/demo/vivo/${matchId}`, { action: "tick" });
      snap = (await call(`/api/live/host/${matchId}`)).data;
      if (snap.status !== "question" || Date.now() - t0 > 260_000) break;
      await sleep(900);
    }
    const r = snap.reveal;
    console.log(`        cerró en ${Math.round((Date.now() - t0) / 1000)} s · respondieron ${r?.answered}/${snap.nicknames.length} · reparto ${JSON.stringify(r?.distribution ?? r?.words?.slice(0, 4))}`);
    check(snap.status === "reveal", `pregunta ${position}: se reveló`);
    if (position === 1) {
      const rt = (await db.execute({ sql: `SELECT MIN(a.response_ms) mn, MAX(a.response_ms) mx, COUNT(DISTINCT a.response_ms) d FROM live_answers a JOIN live_players p ON p.id = a.player_id WHERE p.match_id = ?`, args: [matchId] })).rows[0];
      check(Number(rt.d) > 20, `tiempos de respuesta variados (${rt.mn}..${rt.mx} ms, ${rt.d} distintos)`);
    }
  }
  await call(`/api/live/host/${matchId}/command`, { command: "finish" });
  const lb = (await call(`/api/live/host/${matchId}`)).data;
  check(lb.status === "finished" && lb.entries.length >= 45, `podio con ${lb.entries.length} entradas; primero ${lb.entries[0]?.nickname} ${lb.entries[0]?.score ?? lb.entries[0]?.points}`);

  // La partida no aparece en el historial del juego ni lo bloquea
  const hist = await call(`/admin/juegos/${game.id}`);
  check(hist.status === 200 && !String(hist.data).includes(`/partidas/${matchId}"`), "el historial real del juego no muestra la partida de prueba");
  const rep = await call(`/admin/juegos/${game.id}/partidas/${matchId}`);
  check(rep.status === 200, `el reporte de la partida de prueba abre (${rep.status})`);

  // --- Actividad al instante con 80 personas
  const mission = (await db.execute("SELECT mission_id FROM mission_experiences ORDER BY mission_id LIMIT 1")).rows[0]?.mission_id;
  const code = "T" + randomBytes(3).toString("hex").toUpperCase().slice(0, 5);
  const ac = await db.execute({ sql: "INSERT INTO activity_codes (code, mission_id, company_id) VALUES (?, ?, ?)", args: [code, mission, sb] });
  const codeId = Number(ac.lastInsertRowid);
  await db.execute({ sql: "INSERT INTO activity_code_profile (activity_code_id, cargos, ask_place) VALUES (?, ?, 1)", args: [codeId, JSON.stringify(["Operario", "Supervisor", "Directivo"])] });
  await db.execute({ sql: "INSERT INTO sandbox_activity_sims (activity_code_id, people, crowd, seed, started_ms, duration_ms) VALUES (?, 80, 'mixto', 777, ?, 0)", args: [codeId, Date.now()] });
  const t1 = Date.now();
  const tick = await call(`/api/demo/actividad/${codeId}`, { action: "tick" });
  check(tick.status === 200 && tick.data.done && tick.data.entered === 80, `actividad al instante: ${JSON.stringify(tick.data)} en ${Date.now() - t1} ms`);
  const agg = (await db.execute({ sql: `SELECT COUNT(*) n, COUNT(completed_at) c, ROUND(AVG(puntaje),1) pj, MIN(started_at) desde, (SELECT COUNT(*) FROM experience_answers ea JOIN participations p2 ON p2.id = ea.participation_id WHERE p2.activity_code_id = ?) ans, (SELECT COUNT(*) FROM participant_profiles pp JOIN participations p3 ON p3.id = pp.participation_id WHERE p3.activity_code_id = ?) fichas FROM participations WHERE activity_code_id = ?`, args: [codeId, codeId, codeId] })).rows[0];
  console.log("        ", JSON.stringify(agg));
  check(Number(agg.c) > 40 && Number(agg.c) < 80, "terminó la mayoría, no todos");
  check(Number(agg.fichas) === 80, "todos con ficha");

  // Actividad en el tiempo: 6 s
  const code2 = "U" + randomBytes(3).toString("hex").toUpperCase().slice(0, 5);
  const ac2 = await db.execute({ sql: "INSERT INTO activity_codes (code, mission_id, company_id) VALUES (?, ?, ?)", args: [code2, mission, sb] });
  const codeId2 = Number(ac2.lastInsertRowid);
  await db.execute({ sql: "INSERT INTO sandbox_activity_sims (activity_code_id, people, crowd, seed, started_ms, duration_ms) VALUES (?, 30, 'atento', 99, ?, 6000)", args: [codeId2, Date.now()] });
  const seen = [];
  for (let i = 0; i < 5; i++) {
    seen.push((await call(`/api/demo/actividad/${codeId2}`, { action: "tick" })).data);
    await sleep(1600);
  }
  console.log("        ", seen.map((s) => `${s.entered}/${s.completed}`).join(" → "));
  check(seen.at(-1).done && seen[0].entered < seen.at(-1).entered, "la actividad avanzó con el tiempo y terminó");

  // --- No se cuela en lo real
  const home = await call("/admin");
  check(home.status === 200 && !String(home.data).includes("Modo demo (pruebas)"), "Inicio no muestra la empresa de prueba");
  const emp = await call("/admin/empresas");
  check(emp.status === 200 && !String(emp.data).includes("Modo demo (pruebas)"), "Empresas no muestra la empresa de prueba");
  const demo = await call("/admin/demo");
  check(demo.status === 200 && String(demo.data).includes(code), "la página del modo demo lista la actividad de prueba");
  const res = await call(`/admin/empresas/${sb}/actividades/${mission}`);
  check(res.status === 200, `resultados de la actividad de prueba abren (${res.status})`);
} catch (e) {
  fails++;
  console.error("FALLO inesperado", e);
} finally {
  await db.execute({ sql: "DELETE FROM sessions WHERE token_hash = ?", args: [tokenHash] });
  // Limpieza: lo de prueba y el juego temporal.
  const sbc = (await db.execute("SELECT company_id FROM sandbox_company")).rows[0]?.company_id;
  if (sbc) {
    await db.execute({ sql: "DELETE FROM live_matches WHERE company_id = ?", args: [sbc] });
    await db.execute({ sql: "DELETE FROM activity_codes WHERE company_id = ?", args: [sbc] });
  }
  if (tempGame) {
    await db.execute({ sql: "DELETE FROM live_matches WHERE game_id = ?", args: [tempGame] });
    await db.execute({ sql: "DELETE FROM live_games WHERE id = ?", args: [tempGame] });
  }
  console.log(fails ? `\n${fails} fallos` : "\nSin fallos");
}
