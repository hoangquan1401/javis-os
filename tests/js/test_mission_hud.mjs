import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import model from "../../dashboard/tasks.js";

// The dashboard loads browser modules directly. Keep this test independent of package.json.
const code = readFileSync(new URL("../../dashboard/mission-hud/data.js", import.meta.url));
const { combine } = await import("data:text/javascript;base64," + code.toString("base64"));
const task = { id: "one", title: "Work", status: "running" };
const input = {
  kanban: { operations: {
    active: [task], attention: [{ id: "two", status: "blocked", block_kind: "needs_input" }],
    queue: [{ id: "three", status: "ready" }], history: [task, { id: "four", status: "done" }]
  } },
  runs: { runs: [{ id: "a", status: "running", task_id: "one" }, { id: "b", status: "waiting" }] },
  background: { items: [{ kind: "task", id: "one", status: "running" }, { kind: "job", id: "p", status: "running" }] },
  loops: { loops: [{ slug: "next", enabled: true, next_run: 2000000000, interval_min: 30 },
    { slug: "off", enabled: false, next_run: 2000000000 }] },
  reminders: { pending: [], history: [] },
  mine: { tasks: [{ id: "m", date: "2000-01-01" }, { id: "n", date: "2000-01-01", status: "done" }] }
};
const board = combine("brain", input, {}, model);
assert.deepEqual(board.running.map(x => x.id), ["k:one", "job:p"]);
assert.deepEqual(board.decisions.map(x => x.id), ["k:two", "wf:b"]);
assert.deepEqual(board.mine.map(x => x.id), ["m:m"]);
assert.deepEqual(board.done.map(x => x.id), ["k:four"]);
assert.deepEqual(board.background.map(x => x.id), ["k:three", "l:next"]);
assert.deepEqual(board.missing, []);
assert.ok(combine("brain", { ...input, kanban: null }, {}, model).missing.includes("Kanban"));
console.log("Mission Control board grouping and missing source checks passed.");
