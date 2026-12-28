(async function () {
  "use strict";
  const account = window.JavisAccount;
  if (!account || !(await account.ready).owner || account.member()) return;
  const bell = document.getElementById("notificationTrigger");
  if (!bell) return;
  const desktop = matchMedia("(min-width: 1041px)");
  const button = document.createElement("button");
  button.type = "button";
  button.id = "missionHudToggle";
  button.className = "notification-trigger";
  button.title = "Mission Control (Alt+H)";
  button.textContent = "HUD";
  button.setAttribute("aria-haspopup", "dialog");
  button.setAttribute("aria-keyshortcuts", "Alt+H");
  bell.before(button);
  let panel;
  function resize() {
    button.style.display = desktop.matches ? "" : "none";
    if (!desktop.matches) panel?.close();
  }
  resize();
  desktop.addEventListener("change", resize);
  async function toggle() {
    if (button.disabled || !desktop.matches || account.member()) return;
    if (panel?.isOpen()) return panel.close();
    if (document.querySelector("dialog[open]")) return;
    button.disabled = true;
    try {
      if (!panel) {
        const mod = await import("/static/mission-hud/panel.js?v=1");
        panel = await mod.createPanel();
      }
      if (desktop.matches && !account.member()) panel.open();
      button.textContent = "HUD";
    } catch (err) {
      button.textContent = "HUD ↻";
      console.warn("Mission Control unavailable", err.name);
    } finally {
      button.disabled = false;
    }
  }
  button.addEventListener("click", toggle);
  window.addEventListener("keydown", event => {
    if (event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey &&
        event.code === "KeyH" && !event.repeat && desktop.matches) {
      event.preventDefault();
      toggle();
    }
  });
})();
