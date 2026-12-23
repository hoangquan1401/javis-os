// Christmas skin: 1 Dec to 6 Jan, on by default, one button in the header, choice kept per device ("javis.noel").
// Loaded in <head> after the stylesheets so the first paint already has the colours. Outside the season it does nothing.
(function () {
  var KEY = "javis.noel", root = document.documentElement, FLAKES = 26, layer = null, btns = [];
  var d = new Date(), m = d.getMonth();
  if (!(m === 11 || (m === 0 && d.getDate() <= 6))) return;
  function on() { try { return localStorage.getItem(KEY) !== "off"; } catch (e) { return true; } }
  function snow(show) {
    if (!show) { if (layer) layer.remove(); layer = null; return; }
    if (layer || !document.body) return;
    layer = document.createElement("div"); layer.className = "noel-fall"; layer.setAttribute("aria-hidden", "true");
    for (var i = 0; i < FLAKES; i++) {
      var f = document.createElement("i"), s = 2 + Math.random() * 4, t = 14 + Math.random() * 16;
      f.style.cssText = "left:" + (Math.random() * 100) + "%;width:" + s + "px;height:" + s + "px;opacity:" + (0.45 + Math.random() * 0.5) +
        ";--dx:" + (Math.random() * 120 - 60) + "px;animation-duration:" + t + "s;animation-delay:-" + (Math.random() * t) + "s";
      layer.appendChild(f);
    }
    document.body.appendChild(layer);
  }
  function apply() {
    var v = on();
    root.toggleAttribute("data-noel", v);
    snow(v);
    btns.forEach(function (btn) {
      btn.setAttribute("aria-pressed", String(v));
      btn.title = window.JavisI18n ? window.JavisI18n.t(v ? "top.noel_on" : "top.noel_off") : "";
      btn.setAttribute("aria-label", btn.title);
    });
  }
  function add(id, before) {
    if (!before) return;
    var b = document.createElement("button");
    b.id = id; b.type = "button"; b.className = "hud-icon-btn noel-btn";
    b.addEventListener("click", function () {
      try { localStorage.setItem(KEY, on() ? "off" : "on"); } catch (e) { /* private mode */ }
      apply();
    });
    before.parentNode.insertBefore(b, before);
    btns.push(b);
  }
  function ready() {
    add("noelToggle", document.getElementById("themeToggle"));
    add("noelToggleFoot", document.querySelector(".rail-foot .rail-collapse-btn"));   // phone: the drawer's foot, by light/dark
    apply();
  }
  apply();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ready); else ready();
  window.addEventListener("javis:i18n", apply);
  window.addEventListener("storage", function (e) { if (e.key === KEY) apply(); });
})();
