// Use the same state classification, date calculations and task links as the Tasks page.
export async function request(path, init = {}) {
  const result = await fetch(path, { cache: "no-store", credentials: "same-origin",
    redirect: "error", ...init });
  if (!result.ok) throw new Error("HTTP " + result.status);
  const body = await result.json();
  if (!body || body.ok === false) throw Object.assign(new Error("Invalid response"), { code: body?.code });
  return body;
}

export async function snapshot(brain, signal, catalog) {
  const q = "?brain=" + encodeURIComponent(brain);
  const routes = {
    kanban: "/kanban" + q + "&history=40", mine: "/my-tasks" + q,
    reminders: "/reminders" + q, loops: "/loops" + q, background: "/background" + q,
    runs: "/workflows/runs" + q + "&limit=30"
  };
  if (!catalog) Object.assign(routes, {
    agents: "/agents" + q + "&prompt=0", skills: "/skills" + q,
    workflows: "/workflows" + q, plugins: "/plugins" + q
  });
  const data = {};
  await Promise.all(Object.entries(routes).map(async ([key, url]) => {
    try {
      data[key] = await request(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]) });
    } catch (_) { data[key] = null; }
  }));
  if (signal.aborted) return null;
  const counts = catalog || {};
  if (!catalog) {
    for (const key of ["agents", "skills", "plugins", "workflows"]) {
      const rows = data[key]?.[key];
      counts[key] = Array.isArray(rows) ? (key === "plugins" ? rows.filter(x => x.loaded).length : rows.length) : null;
    }
    counts.agent = data.agents?.agents?.some(x => x.slug === "javis-nhanh");
  }
  return combine(brain, data, counts, window.JavisTasks._model);
}

export function combine(brain, data, counts, model) {
  const pending = data.reminders?.pending;
  const ai = model.model({
    brain, kanban: data.kanban, rems: data.reminders,
    viec: { brains: [{ path: brain, reminders: pending || [], loops: data.loops?.loops || [] }] }
  });
  const me = model.mineModel(data.mine || {}, ai.today, new Date().toTimeString().slice(0, 5));
  const running = [], decisions = [], background = [], done = [];
  const mine = me.items.filter(x => x.st === "todo" && (x.date === ai.today || x.over))
    .sort((a,b) => (a.date + a.time).localeCompare(b.date + b.time));
  const known = new Set(ai.items.map(x => x.id));
  for (const it of ai.items) {
    if (it.st === "ask") decisions.push(it);
    if (it.st === "run") running.push(it);
    if (it.st === "done") done.push(it);
    if (["queue", "sched", "calm"].includes(it.st)) background.push(it);
  }
  for (const row of data.background?.items || []) {
    if (!["job", "loop", "reminder", "task"].includes(row.kind) || row.status !== "running") continue;
    const prefix = { job: "job:", loop: "l:", reminder: "r:", task: "k:" }[row.kind];
    const id = prefix + row.id;
    if (!known.has(id)) running.push({ id, src: row.kind, title: row.title, at: row.at });
  }
  for (const run of data.runs?.runs || []) {
    if (run.task_id && known.has("k:" + run.task_id)) continue;
    const item = { id: "wf:" + run.id, src: "workflow", title: run.name || run.slug,
      at: run.finished_at || run.started_at, slug: run.slug, session: run.session_id };
    if (run.status === "running") running.push(item);
    if (run.status === "waiting") decisions.push(item);
    if (run.status === "done") done.push(item);
    if (run.status === "error") background.push({ ...item, st: "error" });
  }
  background.sort((a,b) => a.at - b.at);
  done.sort((a,b) => b.at - a.at);
  const missing = [];
  if (!data.kanban?.operations) missing.push("Kanban");
  if (!Array.isArray(data.mine?.tasks)) missing.push("missionHud.myTasks");
  if (!Array.isArray(data.loops?.loops)) missing.push("missionHud.repeat");
  if (!Array.isArray(pending)) missing.push("missionHud.schedule");
  if (!Array.isArray(data.background?.items)) missing.push("missionHud.background");
  if (!Array.isArray(data.runs?.runs)) missing.push("missionHud.workflows");
  if (Object.values(counts).some(v => v == null)) missing.push("missionHud.system");
  return { running, mine, decisions, background, done: done.slice(0, 12), missing, counts, orch: ai.orch };
}
