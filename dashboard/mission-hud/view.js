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
<dialog id="hud" aria-label="Mission Control" lang="vi">
  <div class="jmh-overlay is-open is-online" id="overlay">
    <canvas class="jmh-bg-canvas" id="bgCanvas" aria-hidden="true"></canvas>
    <div class="jmh-grid-layer" aria-hidden="true"></div>
    <header class="jmh-topbar">
      <div class="jmh-brand-block">
        <div class="jmh-title-row"><span class="jmh-title">Javis Mission Control</span><span class="jmh-badge" id="brain"></span></div>
        <div class="jmh-meta-line"><button class="jmh-ctrl-btn" id="reload">Làm mới</button><span id="sync" role="status">Đang tải</span></div>
      </div>
      <time class="jmh-clock" id="clock"></time>
      <div class="jmh-controls">
        <div class="jmh-voice-tools">
          <button class="jmh-ctrl-btn" id="voice" aria-expanded="false" aria-controls="settings">Hoài My ▾</button>
          <section class="jmh-voice-panel" id="settings" hidden>
            <label for="speaker">Giọng đọc tiếng Việt</label>
            <select class="jmh-voice-select" id="speaker">
              <option value="HoaiMy">Hoài My</option><option value="NamMinh">Nam Minh</option>
            </select>
            <label class="jmh-rate-row" for="rate">Tốc độ đọc <output id="rateValue">1,00×</output></label>
            <input type="range" id="rate" min="85" max="120" step="5" value="100">
            <button class="jmh-ctrl-btn" id="preview">Nghe thử</button>
            <small>Giọng Edge qua Javis OS. Khi bật âm, phần đầu câu trả lời được gửi tới dịch vụ đọc.</small>
          </section>
        </div>
        <button class="jmh-ctrl-btn" id="sound" aria-pressed="false" title="Bật âm để đọc phần đầu phản hồi qua Edge TTS">Im lặng</button>
        <button class="jmh-ctrl-btn" id="mic" aria-pressed="false" title="Trình duyệt nhận dạng tiếng Việt. Kiểm tra câu lệnh trước khi gửi.">Bấm để nói</button>
        <button class="jmh-ctrl-btn" id="lite">Hiệu ứng</button>
        <button class="jmh-ctrl-btn" id="standby">Về chờ</button>
        <button class="jmh-ctrl-btn" id="exit" aria-label="Đóng HUD">Esc</button>
      </div>
      <div class="jmh-voice-status" role="status" id="warning" hidden></div>
    </header>
    <main class="jmh-stage">
      <div class="jmh-col jmh-col-left">
        ${board("running","running","cyan","Đang chạy","Mở chi tiết")}
        ${board("mine","mine","green","Việc của tôi","Hôm nay và quá hạn")}
      </div>
      <section class="jmh-center">
        <div class="jmh-orb-stage">
          <canvas class="jmh-orb-canvas" id="orbCanvas" aria-hidden="true"></canvas>
          <div class="jmh-standby-cta">
            <div class="jmh-standby-name">Mission Control</div>
            <div class="jmh-standby-desc">Đang chờ</div>
            <div class="jmh-standby-actions">
              <button class="jmh-boot-btn" id="boot">Khởi động HUD</button>
              <button class="jmh-boot-sub-btn" id="bootAudio">Khởi động có âm</button>
            </div>
          </div>
          <div class="jmh-core-caption"><div class="jmh-core-wordmark">Javis Nhanh</div><div class="jmh-core-status" id="orbStatus"></div></div>
        </div>
        <section class="jmh-reply-box" aria-live="polite">
          <div class="jmh-reply-head"><span class="jmh-reply-sender" id="sender">Phiên trực</span>
            <span class="jmh-reply-route" id="route"></span></div>
          <p class="jmh-reply-text" id="answer" tabindex="0"></p>
        </section>
        <form class="jmh-cmd-bar" id="form">
          <input class="jmh-cmd-input" id="command" required maxlength="2000" autocomplete="off"
            aria-label="Lệnh cho Javis Nhanh" placeholder="Nhập lệnh hoặc bấm để nói…">
          <button type="button" id="dictate" class="jmh-cmd-mic-btn" aria-label="Đọc lệnh">
            <svg class="jmh-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v5M8 22h8"/>
            </svg>
          </button>
          <button type="submit" class="jmh-cmd-send-btn" id="send">Gửi</button>
        </form>
        <div class="jmh-bottom-dock">
          <section class="jmh-dock-card">
            <div class="jmh-dock-head"><span>Thông báo chưa đọc</span><button class="jmh-ctrl-btn" id="inbox">...</button></div>
            <div class="jmh-dock-metrics">${metric("runTotal","Đang chạy")}${metric("askTotal","Chờ duyệt","jmh-metric-amber")}${metric("doneTotal","Vừa xong","jmh-metric-green")}</div>
          </section>
          <section class="jmh-dock-card">
            <div class="jmh-dock-head"><span>Hệ thống</span><button id="tasks" class="jmh-ctrl-btn">Nhiệm vụ</button></div>
            <div class="jmh-dock-metrics jmh-dock-metrics-4">${metric("agents","Trợ lý")}${metric("skills","Kỹ năng")}${metric("workflows","Quy trình")}${metric("plugins","Plugin")}</div>
          </section>
        </div>
      </section>
      <div class="jmh-col jmh-col-right">
        ${board("decisions","decision","amber","Cần anh quyết","Mở để duyệt")}
        ${board("done","done","green","Vừa xong","Gần nhất")}
        ${board("background","bg","cyan","Hàng đợi và lịch","Sắp tới")}
      </div>
    </main>
  </div>
</dialog>
<dialog class="jmh-confirm-backdrop" id="confirm" aria-labelledby="confirmHeading">
  <form method="dialog" class="jmh-confirm-card">
    <h3 id="confirmHeading">Gửi lệnh cho Javis Nhanh?</h3>
    <p id="jmhConfirmBody"></p>
    <textarea id="quickAnswer" aria-label="Câu trả lời" maxlength="1000" rows="3" hidden></textarea>
    <small id="notice"></small>
    <div class="jmh-confirm-actions">
      <button class="jmh-confirm-cancel" value="cancel" formnovalidate autofocus>Hủy</button>
      <button class="jmh-confirm-ok" value="send">Xác nhận gửi</button>
    </div>
  </form>
</dialog>`;
