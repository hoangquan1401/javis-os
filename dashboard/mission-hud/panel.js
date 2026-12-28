import { markup } from "./view.js?v=1";
import { createOrb } from "./orb.js?v=1";
import { snapshot, request } from "./data.js?v=1";
import { voiceControls } from "./voice.js?v=1";

const boards = ["running", "mine", "decisions", "done", "background"];
const source = { kanban: "Kanban", reminder: window.t("missionHud.schedule"), loop: window.t("missionHud.repeat"),
  workflow: window.t("missionHud.workflows"), job: window.t("missionHud.process"), task: window.t("missionHud.tasks"), mine: window.t("missionHud.mine") };
const blank = () => ({ running: [], mine: [], decisions: [], done: [], background: [] });
const now = () => new Date().toTimeString().slice(0, 8);
const stamp = seconds => seconds ? new Date(seconds * 1000).toLocaleString(window.JavisI18n.locale(),
  { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" }) : "";
const brain = () => window.JavisSessions.brain();

function describe(row, data) {
  if (row.src === "mine") return [row.over ? window.t("missionHud.late") : window.t("missionHud.today"), row.date, row.time].filter(Boolean).join(" · ");
  if (row.st === "queue") return data.orch === "off" ? window.t("missionHud.pausedQueue") : window.t("missionHud.queued");
  if (row.st === "calm") return window.t("missionHud.paused");
  if (row.st === "error") return window.t("missionHud.failed");
  if (row.blockKind === "needs_input") return window.t("missionHud.waitReply");
  if (row.st === "ask") return row.status === "review" ? window.t("missionHud.review") : window.t("missionHud.recheck");
  return [source[row.src], row.st === "run" ? "" : stamp(row.at)].filter(Boolean).join(" · ");
}

function textNode(css, value) {
  const node = document.createElement("span");
  node.className = css;
  node.textContent = value;
  return node;
}

export async function createPanel() {
  const host = document.createElement("div");
  host.id = "missionControl";
  const root = host.attachShadow({ mode: "open" });
  root.innerHTML = markup;
  const el = Object.fromEntries(Array.from(root.querySelectorAll("[id]")).map(node => [node.id, node]));
  const style = document.createElement("link");
  style.rel = "stylesheet";
  style.href = "/static/mission-hud/panel.css?v=1";
  const styled = new Promise((resolve, reject) => {
    style.onload = resolve;
    style.onerror = () => reject(new Error("Missing HUD styles"));
  });
  root.prepend(style);
  document.body.append(host);
  try {
    await styled;
    if (!window.JavisTasks) await window.JavisNapCham.cho("nhiemvu");
    if (!window.JavisTasks?._model) throw new Error("Missing task model");
  } catch (e) { host.remove(); throw e; }

  const state = {
    open: false, data: blank(), tabHidden: document.hidden, audioLevel: 0, bootProgress: 1,
    liteMode: matchMedia("(prefers-reduced-motion: reduce)").matches
  };
  let selected, active, refreshTimer, clockTimer, warningTimer, pollTimer, pending;
  let catalog, catalogTime = 0;
  const orb = createOrb(el, state);
  const current = () => state.open && !window.JavisAccount.member() && selected === brain();
  const voice = voiceControls(el, state, current, warn, mood);
  // In memory only. A late reply can only update the brain that initiated it.
  let chat;
  const answering = new Set();
  function warn(text, persistent = false) {
    el.warningText.textContent = text;
    el.warning.hidden = false;
    clearTimeout(warningTimer);
    if (!persistent) warningTimer = setTimeout(() => { el.warning.hidden = true; }, 6500);
  }
  function mood() {
    if (state.orbMood !== "boot") {
      state.orbMood = state.standby ? "standby" : el.command.readOnly ? "listening" :
        chat?.busy ? "thinking" : state.data.decisions.length ? "alert" : "online";
    }
    el.lite.textContent = state.liteMode ? window.t("missionHud.lite") : window.t("missionHud.full");
    el.lite.setAttribute("aria-pressed", String(state.liteMode));
    el.orbStatus.textContent = el.command.readOnly ? window.t("missionHud.listening") : chat?.busy ? window.t("missionHud.thinking") :
      state.data.counts ? (state.data.counts.agent ? window.t("missionHud.ready") : window.t("missionHud.offline")) : window.t("missionHud.connecting");
    el.send.disabled = !state.data.counts?.agent || !!chat?.busy || el.command.readOnly;
  }
  function response() {
    el.sender.textContent = chat.reply ? "Javis Nhanh" : window.t("missionHud.desk");
    el.route.textContent = chat.busy ? window.t("missionHud.thinking") : window.t("missionHud.session");
    el.answer.textContent = chat.reply || (chat.busy ? window.t("missionHud.waiting") :
      state.data.counts && !state.data.counts.agent ? window.t("missionHud.noAgent") :
      window.t("missionHud.intro"));
    el.answer.scrollTop = 0;
    mood();
  }
  function navigate(row) {
    if (!current()) return close();
    const b = selected;
    close();
    if (row.src === "workflow") {
      window.JavisNapCham.cho("congviec").then(() => {
        if (brain() === b) window.JavisWorkspace?.openCommand("workflow", row.slug, row.session);
      });
    } else if (row.src === "job") window.JavisNav.go("tasks");
    else window.JavisOpenTask(row.src === "mine" ? "m:" + row.ref : row.id);
  }
  function render(data) {
    state.data = data;
    const incomplete = data.missing.length > 0;
    const count = key => incomplete && !data[key].length ? "?" : String(data[key].length);
    for (const key of boards) {
      const list = el[key + "List"];
      const rows = data[key];
      const focused = root.activeElement?.dataset?.row;
      const top = list.scrollTop;
      const nodes = rows.map((row, index) => {
        const button = document.createElement("button");
        button.className = key === "decisions" ? "jmh-dec-item" : "jmh-compact-item";
        button.dataset.row = row.id;
        const title = row.title || source[row.src];
        button.append(textNode("jmh-item-title", (key === "running" ? (index + 1) + ". " : "") + title),
          textNode("jmh-item-note", describe(row, data)));
        if (key === "decisions" && row.reason) button.append(textNode("jmh-dec-q", row.reason.slice(0, 180)));
        button.onclick = () => navigate(row);
        if (row.blockKind === "needs_input" && row.reason && Number.isFinite(row.raw?.updated_at) && !row.raw.metadata?.once_pending) {
          const group = document.createElement("div");
          const quick = document.createElement("button");
          quick.className = "jmh-choice-btn";
          quick.textContent = window.t("missionHud.quick");
          quick.disabled = answering.has(row.id);
          quick.onclick = () => {
            if (!current() || el.confirm.open || answering.has(row.id)) return;
            voice.cancelMic();
            voice.stop();
            pending = { row, brain: selected };
            el.confirmHeading.textContent = row.title;
            el.jmhConfirmBody.textContent = row.reason;
            el.notice.textContent = window.t("missionHud.queueNotice");
            el.quickAnswer.value = "";
            el.quickAnswer.hidden = false;
            el.quickAnswer.required = true;
            el.confirm.returnValue = "";
            el.confirm.showModal();
            el.quickAnswer.focus();
          };
          group.append(button, quick);
          return group;
        }
        return button;
      });
      if (!nodes.length) nodes.push(textNode("jmh-empty-note", incomplete ? window.t("missionHud.partial") : window.t("missionHud.empty")));
      list.replaceChildren(...nodes);
      list.scrollTop = top;
      if (focused) nodes.find(n => n.dataset.row === focused)?.focus({ preventScroll: true });
      el[key + "Count"].textContent = count(key);
    }
    for (const key of ["agents","skills","workflows","plugins"]) el[key].textContent = data.counts[key] ?? "?";
    el.runTotal.textContent = count("running");
    el.askTotal.textContent = count("decisions");
    el.doneTotal.textContent = count("done");
    const mail = window.JavisInbox?.items();
    el.inbox.textContent = mail ? String(mail.filter(x => !x.read).length) : "?";
    el.inbox.title = window.t("missionHud.account");
    el.sync.textContent = incomplete ? window.t("missionHud.missing") + " · " + data.missing.map(key => key === "Kanban" ? key : window.t(key)).join(", ") : window.t("missionHud.updated") + " " + now();
    response();
  }
  async function refresh(force = false) {
    clearTimeout(refreshTimer);
    if (!current() || document.hidden || state.standby) return;
    active?.abort();
    const token = active = new AbortController();
    if (force || Date.now() - catalogTime > 300000) catalog = null;
    try {
      const result = await snapshot(selected, token.signal, catalog);
      if (!current() || token.signal.aborted || !result) return;
      if (!catalog && !result.missing.includes("missionHud.system")) {
        catalog = result.counts;
        catalogTime = Date.now();
      }
      render(result);
    } catch (_) {
      if (current() && !token.signal.aborted) {
        catalog = null;
        render({ ...blank(), missing: ["missionHud.network"], counts: {} });
      }
    } finally {
      if (!token.signal.aborted && current()) refreshTimer = setTimeout(refresh, 30000);
    }
  }
  function finish(turn, message, read) {
    turn.busy = false;
    turn.job = "";
    turn.reply = message;
    if (turn !== chat || !current()) return;
    response();
    if (read && !state.standby) voice.say(message);
    refresh();
  }
  async function poll(turn) {
    if (!turn.job || turn !== chat || !current() || document.hidden || turn.polling) return;
    turn.polling = true;
    try {
      const result = await request("/chat/jobs/" + encodeURIComponent(turn.job), { signal: AbortSignal.timeout(15000) });
      if (result.status === "done") return finish(turn, result.text || window.t("missionHud.emptyReply"), !!result.text);
      if (result.status !== "running") return finish(turn, window.t("missionHud.turnError"));
      turn.failures = 0;
    } catch (_) {
      if (++turn.failures >= 3) return finish(turn, window.t("missionHud.readError"));
    } finally { turn.polling = false; }
    if (current() && turn === chat) pollTimer = setTimeout(() => poll(turn), 2200);
  }
  async function submit(message) {
    if (!current() || chat.busy || !state.data.counts?.agent) return;
    const turn = chat;
    turn.busy = true;
    turn.reply = "";
    turn.failures = 0;
    el.command.value = "";
    response();
    const body = new FormData();
    body.set("message", message);
    body.set("session", turn.id);
    body.set("brain", selected);
    body.set("agent", "javis-nhanh");
    try {
      const job = await request("/chat/jobs", { method: "POST", body, signal: AbortSignal.timeout(25000) });
      if (!job.job_id) throw new Error("Missing job");
      turn.job = job.job_id;
      poll(turn);
    } catch (_) {
      finish(turn, window.t("missionHud.sendError"));
    }
  }
  el.form.onsubmit = e => {
    e.preventDefault();
    const message = el.command.value.trim();
    if (!message || !current() || el.send.disabled || el.confirm.open || e.isComposing) return;
    voice.stop();
    pending = { message, brain: selected };
    el.quickAnswer.required = false;
    el.quickAnswer.hidden = true;
    el.confirmHeading.textContent = window.t("missionHud.confirm");
    el.jmhConfirmBody.textContent = message;
    el.notice.textContent = el.brain.textContent + " · " + window.t("missionHud.notice");
    el.confirm.returnValue = "";
    el.confirm.showModal();
  };
  async function answerTask(row, answer) {
    if (!answer || answering.has(row.id) || !current()) return;
    const b = selected;
    const same = state.data.decisions.some(it => it.id === row.id && it.reason === row.reason &&
      it.raw?.updated_at === row.raw.updated_at && !it.raw.metadata?.once_pending && it.blockKind === "needs_input");
    if (!same) return warn(window.t("missionHud.changed"));
    const body = new FormData();
    body.set("id", row.ref);
    body.set("brain", b);
    body.set("answer", answer);
    body.set("expected_updated_at", String(row.raw.updated_at));
    answering.add(row.id);
    try {
      const result = await request("/kanban/task/answer", { method: "POST", body, signal: AbortSignal.timeout(20000) });
      if (result.ok !== true) throw new Error("Unconfirmed answer");
      if (current() && selected === b) warn(result.orchestration === "off" ?
        window.t("missionHud.answeredOff") : window.t("missionHud.answered"));
    } catch (error) {
      if (current() && selected === b) warn(window.t(error.code === "changed" ?
        "missionHud.changed" : "missionHud.unconfirmed"), true);
    } finally {
      answering.delete(row.id);
      if (current() && selected === b) refresh();
    }
  }
  el.confirm.onclose = () => {
    const value = pending;
    pending = null;
    const answer = el.quickAnswer.value.trim();
    el.quickAnswer.value = "";
    if (!value || el.confirm.returnValue !== "send" || value.brain !== selected) return;
    if (value.row) answerTask(value.row, answer);
    else submit(value.message);
  };

  function pause() {
    active?.abort();
    clearTimeout(refreshTimer);
    clearTimeout(pollTimer);
    voice.stop();
    voice.cancelMic();
    orb.stopLoop();
  }
  function resume() {
    if (!current() || document.hidden) return;
    orb.resizeCanvases();
    orb.startLoop();
    if (!state.standby) { refresh(); poll(chat); }
  }
  function close() {
    if (!state.open) return;
    state.open = false;
    pending = null;
    if (el.confirm.open) el.confirm.close();
    pause();
    clearInterval(clockTimer);
    clearTimeout(warningTimer);
    el.warning.hidden = true;
    voice.reset();
    el.hud.close();
    el.jmhConfirmBody.textContent = "";
    el.command.value = "";
    el.answer.textContent = "";
    for (const key of boards) el[key + "List"].replaceChildren();
    state.data = blank();
    catalog = null;
  }
  function boot(audio) {
    state.standby = false;
    state.orbMood = state.liteMode ? "online" : "boot";
    state.bootStartMs = performance.now();
    state.bootProgress = 0;
    el.overlay.classList.replace("is-standby","is-online");
    voice.toggleSound(audio);
    resume();
  }
  function open() {
    selected = brain();
    if (!selected || window.JavisAccount.member()) return;
    if (chat?.brain !== selected) chat = { brain: selected, id: "hud-" + window.newSid() };
    state.open = true;
    state.standby = false;
    state.orbMood = "online";
    state.tabHidden = document.hidden;
    el.overlay.classList.replace("is-standby","is-online");
    el.brain.textContent = document.getElementById("graphSource").selectedOptions[0]?.text || selected;
    for (const key of [...boards.map(k => k + "Count"), "agents", "skills", "workflows", "plugins",
        "runTotal", "askTotal", "doneTotal", "inbox"]) el[key].textContent = "...";
    el.sync.textContent = window.t("missionHud.loading");
    el.clock.textContent = now();
    el.hud.showModal();
    voice.reset();
    response();
    clockTimer = setInterval(() => {
      if (!current()) return close();
      el.clock.textContent = now();
    }, 1000);
    resume();
  }
  // Let the native dialog handle Escape before dashboard shortcuts can close a document.
  window.addEventListener("keydown", event => {
    if (state.open && event.key === "Escape") event.stopPropagation();
  }, true);
  el.dismiss.onclick = () => { el.warning.hidden = true; };
  el.hud.oncancel = e => {
    e.preventDefault();
    if (!el.settings.hidden) voice.settings(false);
    else close();
  };
  el.exit.onclick = close;
  el.reload.onclick = () => { window.JavisInbox?.refresh(); refresh(true); };
  el.inbox.onclick = () => { close(); window.JavisInbox?.open(); };
  el.tasks.onclick = () => { close(); window.JavisNav.go("tasks"); };
  el.lite.onclick = () => { state.liteMode = !state.liteMode; mood(); };
  el.standby.onclick = () => {
    state.standby = true;
    state.orbMood = "standby";
    pause();
    voice.reset();
    el.overlay.classList.replace("is-online","is-standby");
    orb.startLoop();
  };
  el.boot.onclick = () => boot(false);
  el.bootAudio.onclick = () => boot(true);
  el.orbCanvas.onclick = () => state.standby ? boot(false) : el.mic.click();
  window.addEventListener("pagehide", close);
  window.addEventListener("resize", () => { if (current()) orb.resizeCanvases(); });
  document.getElementById("graphSource").addEventListener("change", () => { close(); chat = null; });
  document.addEventListener("visibilitychange", () => {
    if (!state.open) return;
    state.tabHidden = document.hidden;
    if (state.tabHidden) pause();
    else resume();
  });
  return { open, close, isOpen: () => state.open };
}
