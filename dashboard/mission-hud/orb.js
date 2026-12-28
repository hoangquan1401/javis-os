export function createOrb(el, state) {
  const bgCtx = el.bgCanvas.getContext("2d");
  const orbCtx = el.orbCanvas.getContext("2d");
  let rafId = null;

  const particles = Array.from({ length: 64 }, function (_, i) {
    return {
      angle: (Math.PI * 2 * i) / 64 + Math.random() * 0.4,
      radius: 0.42 + Math.random() * 0.48,
      speed: (Math.random() * 0.45 + 0.15) * (i % 2 === 0 ? 1 : -1),
      size: Math.random() * 2 + 0.9,
      alpha: Math.random() * 0.65 + 0.25
    };
  });

  function resizeCanvases() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    el.bgCanvas.width = Math.floor(window.innerWidth * dpr);
    el.bgCanvas.height = Math.floor(window.innerHeight * dpr);
    bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const rect = el.orbCanvas.getBoundingClientRect();
    const size = Math.max(1, Math.floor(Math.min(rect.width || 380, rect.height || 380)));
    el.orbCanvas.width = Math.floor(size * dpr);
    el.orbCanvas.height = Math.floor(size * dpr);
    orbCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function drawHexagon(ctx, cx, cy, r, rot) {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = rot + (Math.PI / 3) * i;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
  }

  function drawBackground(tSec) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    bgCtx.clearRect(0, 0, w, h);

    const cx = w * 0.5;
    const cy = h * 0.46;

    if (state.orbMood === "boot" && state.bootProgress < 1) {
      const p = state.bootProgress;
      for (let i = 0; i < 6; i++) {
        const wave = (p * 1.45 - i * 0.14) % 1;
        if (wave <= 0) continue;
        const r = 60 + wave * Math.max(w, h) * 0.65;
        const alpha = Math.sin(wave * Math.PI) * 0.42;
        bgCtx.strokeStyle = "rgba(56, 217, 232, " + alpha.toFixed(3) + ")";
        bgCtx.lineWidth = 1.6;
        drawHexagon(bgCtx, cx, cy, r, tSec * 0.25 + i * 0.08);
      }
    } else if (!state.liteMode && !state.standby) {
      bgCtx.strokeStyle = "rgba(56, 217, 232, 0.065)";
      bgCtx.lineWidth = 1;
      drawHexagon(bgCtx, cx, cy, Math.min(w, h) * 0.34, tSec * 0.04);
      drawHexagon(bgCtx, cx, cy, Math.min(w, h) * 0.45, -tSec * 0.025);
    }
  }

  function getPalette() {
    if (state.orbMood === "listening") {
      return { ring: "52, 211, 153", coreHot: "#86efac", coreMid: "#22c55e", coreEdge: "rgba(16, 185, 129, 0)" };
    }
    if (state.orbMood === "standby") {
      return { ring: "52, 211, 153", coreHot: "#ffd08a", coreMid: "#f97316", coreEdge: "rgba(249, 115, 22, 0)" };
    }
    if (state.orbMood === "alert") {
      return { ring: "56, 217, 232", accent: "255, 168, 76", coreHot: "#ffe3a3", coreMid: "#ff8c3a", coreEdge: "rgba(255, 122, 47, 0)" };
    }
    return { ring: "56, 217, 232", accent: "56, 217, 232", coreHot: "#ffe8b0", coreMid: "#ff9442", coreEdge: "rgba(56, 217, 232, 0)" };
  }

  function drawOrb(tSec) {
    const rect = el.orbCanvas.getBoundingClientRect();
    const size = Math.max(1, Math.min(rect.width || 380, rect.height || 380));
    const cx = size / 2;
    const cy = size / 2;
    const R = size * 0.42;

    orbCtx.clearRect(0, 0, size, size);

    const pal = getPalette();
    const speedMult = state.liteMode
      ? 0.2
      : state.orbMood === "thinking" || state.orbMood === "boot"
      ? 2.2
      : state.orbMood === "listening"
      ? 1.55
      : 1;

    state.audioLevel *= 0.92;
    if (state.speaking && !state.liteMode) {
      state.audioLevel = Math.max(state.audioLevel, 0.35 + Math.abs(Math.sin(tSec * 9.5)) * 0.45);
    }
    const pulse = state.liteMode
      ? 1
      : 1 + Math.sin(tSec * 2.6) * 0.025 + state.audioLevel * 0.08;

    const outerGlow = orbCtx.createRadialGradient(cx, cy, R * 0.25, cx, cy, R * 1.12);
    outerGlow.addColorStop(0, "rgba(" + pal.ring + ", 0.26)");
    outerGlow.addColorStop(0.58, "rgba(" + pal.ring + ", 0.10)");
    outerGlow.addColorStop(1, "rgba(" + pal.ring + ", 0)");
    orbCtx.fillStyle = outerGlow;
    orbCtx.beginPath();
    orbCtx.arc(cx, cy, R * 1.12, 0, Math.PI * 2);
    orbCtx.fill();

    orbCtx.save();
    orbCtx.translate(cx, cy);

    orbCtx.save();
    orbCtx.rotate(tSec * 0.16 * speedMult);
    orbCtx.strokeStyle = "rgba(" + pal.ring + ", 0.42)";
    orbCtx.lineWidth = 1.2;
    orbCtx.beginPath();
    orbCtx.arc(0, 0, R * 0.96, 0, Math.PI * 2);
    orbCtx.stroke();

    const ticks = 48;
    for (let i = 0; i < ticks; i++) {
      const a = (Math.PI * 2 * i) / ticks;
      const major = i % 6 === 0;
      const r1 = R * (major ? 0.87 : 0.91);
      const r2 = R * 0.96;
      orbCtx.strokeStyle = major ? "rgba(" + pal.ring + ", 0.72)" : "rgba(" + pal.ring + ", 0.28)";
      orbCtx.lineWidth = major ? 1.6 : 1;
      orbCtx.beginPath();
      orbCtx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
      orbCtx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
      orbCtx.stroke();
    }
    orbCtx.restore();

    orbCtx.save();
    orbCtx.rotate(-tSec * 0.28 * speedMult);
    const accentRgb = pal.accent || pal.ring;
    orbCtx.strokeStyle = "rgba(" + accentRgb + ", 0.78)";
    orbCtx.lineWidth = 2.6;
    orbCtx.beginPath();
    orbCtx.arc(0, 0, R * 0.83, -0.5, 1.35);
    orbCtx.stroke();
    orbCtx.beginPath();
    orbCtx.arc(0, 0, R * 0.83, Math.PI - 0.3, Math.PI + 1.1);
    orbCtx.stroke();
    orbCtx.restore();

    orbCtx.save();
    orbCtx.rotate(tSec * 0.42 * speedMult);
    orbCtx.strokeStyle = "rgba(" + pal.ring + ", 0.72)";
    orbCtx.lineWidth = 2;
    orbCtx.setLineDash([14, 9, 4, 9]);
    orbCtx.beginPath();
    orbCtx.arc(0, 0, R * 0.71, 0, Math.PI * 2);
    orbCtx.stroke();
    orbCtx.setLineDash([]);
    orbCtx.restore();

    if (!state.liteMode) {
      for (let i = 0; i < particles.length; i++) {
        const pt = particles[i];
        const a = pt.angle + tSec * pt.speed * speedMult;
        const pr = R * pt.radius * pulse;
        const px = Math.cos(a) * pr;
        const py = Math.sin(a) * pr;
        orbCtx.fillStyle = "rgba(" + pal.ring + ", " + pt.alpha.toFixed(2) + ")";
        orbCtx.beginPath();
        orbCtx.arc(px, py, pt.size, 0, Math.PI * 2);
        orbCtx.fill();
      }
    }

    const coreR = R * 0.44 * pulse;
    const halo = orbCtx.createRadialGradient(0, 0, coreR * 0.15, 0, 0, coreR * 1.45);
    halo.addColorStop(0, pal.coreHot);
    halo.addColorStop(0.42, pal.coreMid);
    halo.addColorStop(0.75, "rgba(" + pal.ring + ", 0.38)");
    halo.addColorStop(1, pal.coreEdge);
    orbCtx.fillStyle = halo;
    orbCtx.beginPath();
    orbCtx.arc(0, 0, coreR * 1.45, 0, Math.PI * 2);
    orbCtx.fill();

    if (!state.standby) {
      const runs = state.data.running.slice(0, 18);
      for (let i = 0; i < runs.length; i++) {
        const baseAngle = -Math.PI * 0.78 + (Math.PI * 1.65 * i) / Math.max(runs.length, 1);
        const orbitAngle = baseAngle + (state.liteMode ? 0 : Math.sin(tSec * 0.45 + i) * 0.08);
        const ox = Math.cos(orbitAngle) * R * 0.89;
        const oy = Math.sin(orbitAngle) * R * 0.89;
        const isSel = i === 0;

        orbCtx.fillStyle = isSel ? "#ffa84c" : "#071525";
        orbCtx.strokeStyle = isSel ? "#ffe3a3" : "#38d9e8";
        orbCtx.lineWidth = isSel ? 2.2 : 1.4;
        orbCtx.beginPath();
        orbCtx.arc(ox, oy, isSel ? 11 : 9, 0, Math.PI * 2);
        orbCtx.fill();
        orbCtx.stroke();

        orbCtx.fillStyle = isSel ? "#040911" : "#eaf6ff";
        orbCtx.font = "600 10px 'JetBrains Mono', monospace";
        orbCtx.textAlign = "center";
        orbCtx.textBaseline = "middle";
        orbCtx.fillText(String(i + 1), ox, oy + 0.5);
      }
    }

    orbCtx.restore();
  }

  let previous = 0;
  function frame(nowMs) {
    if (!state.open || state.tabHidden) {
      rafId = null;
      return;
    }

    if (state.orbMood === "boot") {
      state.bootProgress = Math.min(1, (nowMs - state.bootStartMs) / 1150);
      if (state.bootProgress >= 1) {
        state.orbMood = state.data.decisions.length > 0 ? "alert" : "online";
      }
    }

    if (nowMs - previous < (state.liteMode ? 100 : 32)) {
      rafId = requestAnimationFrame(frame);
      return;
    }
    previous = nowMs;
    const tSec = nowMs * 0.001;
    drawBackground(tSec);
    drawOrb(tSec);
    rafId = window.requestAnimationFrame(frame);
  }

  function startLoop() {
    if (rafId == null && state.open && !state.tabHidden) {
      rafId = window.requestAnimationFrame(frame);
    }
  }

  function stopLoop() {
    if (rafId != null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  return { startLoop, stopLoop, resizeCanvases };
}
