function label(key) {
  return window.t(key).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
}
// Static markup only. All server data is assigned with textContent.
const board = (id, style, tint, title, hint) => `
  <section class="jmh-panel jmh-panel-${style}">
    <header class="jmh-panel-head">
      <h2 class="jmh-panel-title"><span class="jmh-count jmh-count-${tint}" id="${id}Count">...</span>${title}</h2>
      <span class="jmh-panel-hint">${hint}</span>
    </header>
    <div class="jmh-list" id="${id}List"></div>
  </section>`;
const metric = (id, label, tint = "") =>
  `<div class="jmh-metric ${tint}"><strong id="${id}">...</strong><span>${label}</span></div>`;

export const markup = `
<dialog id="hud" aria-label="Mission Control">
  <div class="jmh-overlay is-open is-online" id="overlay">
    <canvas class="jmh-bg-canvas" id="bgCanvas" aria-hidden="true"></canvas>
    <div class="jmh-grid-layer" aria-hidden="true"></div>
    <header class="jmh-topbar">
      <div class="jmh-brand-block">
        <div class="jmh-title-row"><span class="jmh-title">Javis Mission Control</span><span class="jmh-badge" id="brain"></span></div>
        <div class="jmh-meta-line"><button class="jmh-ctrl-btn" id="reload">${label("missionHud.refresh")}</button><span id="sync" role="status">${label("missionHud.loading")}</span></div>
      </div>
      <time class="jmh-clock" id="clock"></time>
      <div class="jmh-controls">
        <div class="jmh-voice-tools">
          <button class="jmh-ctrl-btn" id="voice" aria-expanded="false" aria-controls="settings">Hoài My ▾</button>
          <section class="jmh-voice-panel" id="settings" hidden>
            <label for="speaker">${label("missionHud.voice")}</label>
            <select class="jmh-voice-select" id="speaker">
              <option value="HoaiMy">Hoài My</option><option value="NamMinh">Nam Minh</option>
            </select>
            <label class="jmh-rate-row" for="rate">${label("missionHud.rate")} <output id="rateValue">1,00×</output></label>
            <input type="range" id="rate" min="85" max="120" step="5" value="100">
            <button class="jmh-ctrl-btn" id="preview">${label("missionHud.sample")}</button>
            <small>${label("missionHud.privacy")}</small>
          </section>
        </div>
        <button class="jmh-ctrl-btn" id="sound" aria-pressed="false" title="${label('missionHud.soundHint')}">${label("missionHud.mute")}</button>
        <button class="jmh-ctrl-btn" id="mic" aria-pressed="false" title="${label('missionHud.micHint')}">${label("missionHud.mic")}</button>
        <button class="jmh-ctrl-btn" id="lite">${label("missionHud.effects")}</button>
        <button class="jmh-ctrl-btn" id="standby">${label("missionHud.standby")}</button>
        <button class="jmh-ctrl-btn" id="exit" aria-label="${label('missionHud.close')}">Esc</button>
      </div>
      <div class="jmh-voice-status" role="status" id="warning" hidden>
        <span id="warningText"></span>
        <button class="jmh-ctrl-btn" id="dismiss" aria-label="${label('missionHud.dismiss')}">×</button>
      </div>
    </header>
    <main class="jmh-stage">
      <div class="jmh-col jmh-col-left">
        ${board("running","running","cyan",label("missionHud.running"),label("missionHud.details"))}
        ${board("mine","mine","green",label("missionHud.myTasks"),label("missionHud.todayAndLate"))}
      </div>
      <section class="jmh-center">
        <div class="jmh-orb-stage">
          <canvas class="jmh-orb-canvas" id="orbCanvas" aria-hidden="true"></canvas>
          <div class="jmh-standby-cta">
            <div class="jmh-standby-name">Mission Control</div>
            <div class="jmh-standby-desc">${label("missionHud.idle")}</div>
            <div class="jmh-standby-actions">
              <button class="jmh-boot-btn" id="boot">${label("missionHud.start")}</button>
              <button class="jmh-boot-sub-btn" id="bootAudio">${label("missionHud.startSound")}</button>
            </div>
          </div>
          <div class="jmh-core-caption"><div class="jmh-core-wordmark">Javis Nhanh</div><div class="jmh-core-status" id="orbStatus"></div></div>
        </div>
        <section class="jmh-reply-box" aria-live="polite">
          <div class="jmh-reply-head"><span class="jmh-reply-sender" id="sender">${label("missionHud.desk")}</span>
            <span class="jmh-reply-route" id="route"></span></div>
          <p class="jmh-reply-text" id="answer" tabindex="0"></p>
        </section>
        <form class="jmh-cmd-bar" id="form">
          <input class="jmh-cmd-input" id="command" required maxlength="2000" autocomplete="off"
            aria-label="${label('missionHud.command')}" placeholder="${label('missionHud.input')}">
          <button type="button" id="dictate" class="jmh-cmd-mic-btn" aria-label="${label('missionHud.dictate')}">
            <svg class="jmh-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v5M8 22h8"/>
            </svg>
          </button>
          <button type="submit" class="jmh-cmd-send-btn" id="send">${label("missionHud.send")}</button>
        </form>
        <div class="jmh-bottom-dock">
          <section class="jmh-dock-card">
            <div class="jmh-dock-head"><span>${label("missionHud.unread")}</span><button class="jmh-ctrl-btn" id="inbox">...</button></div>
            <div class="jmh-dock-metrics">${metric("runTotal",label("missionHud.running"))}${metric("askTotal",label("missionHud.review"),"jmh-metric-amber")}${metric("doneTotal",label("missionHud.done"),"jmh-metric-green")}</div>
          </section>
          <section class="jmh-dock-card">
            <div class="jmh-dock-head"><span>${label("missionHud.system")}</span><button id="tasks" class="jmh-ctrl-btn">${label("missionHud.tasks")}</button></div>
            <div class="jmh-dock-metrics jmh-dock-metrics-4">${metric("agents",label("missionHud.agents"))}${metric("skills",label("missionHud.skills"))}${metric("workflows",label("missionHud.workflows"))}${metric("plugins",label("missionHud.plugins"))}</div>
          </section>
        </div>
      </section>
      <div class="jmh-col jmh-col-right">
        ${board("decisions","decision","amber",label("missionHud.decide"),label("missionHud.openReview"))}
        ${board("done","done","green",label("missionHud.done"),label("missionHud.latest"))}
        ${board("background","bg","cyan",label("missionHud.queue"),label("missionHud.upcoming"))}
      </div>
    </main>
  </div>
</dialog>
<dialog class="jmh-confirm-backdrop" id="confirm" aria-labelledby="confirmHeading">
  <form method="dialog" class="jmh-confirm-card">
    <h3 id="confirmHeading">${label("missionHud.confirm")}</h3>
    <p id="jmhConfirmBody"></p>
    <textarea id="quickAnswer" aria-label="${label('missionHud.answer')}" maxlength="1000" rows="3" hidden></textarea>
    <small id="notice"></small>
    <div class="jmh-confirm-actions">
      <button class="jmh-confirm-cancel" value="cancel" formnovalidate autofocus>${label("missionHud.cancel")}</button>
      <button class="jmh-confirm-ok" value="send">${label("missionHud.confirmSend")}</button>
    </div>
  </form>
</dialog>`;
