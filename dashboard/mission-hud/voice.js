import { request } from "./data.js?v=1";

export function voiceControls(el, state, isCurrent, warn, mood) {
  const pref = "mission-hud.voice.v1";
  let audio, recognition, epoch = 0;
  try {
    const saved = JSON.parse(localStorage.getItem(pref) || "{}");
    if (["HoaiMy", "NamMinh"].includes(saved.voice)) el.speaker.value = saved.voice;
    if (Number.isInteger(saved.speed)) el.rate.value = saved.speed;
  } catch (_) { /* Storage may be disabled. */ }
  function sync() {
    el.voice.textContent = el.speaker.selectedOptions[0].text + " ▾";
    el.rateValue.textContent = (el.rate.value / 100).toFixed(2).replace(".", ",") + "×";
    el.sound.setAttribute("aria-pressed", String(state.soundOn));
    el.sound.textContent = state.soundOn ? "Âm bật" : "Im lặng";
    el.mic.textContent = recognition ? "Dừng mic" : "Bấm để nói";
    el.mic.setAttribute("aria-pressed", String(!!recognition));
    el.mic.classList.toggle("is-listening", !!recognition);
    el.command.readOnly = !!recognition;
    mood();
  }
  function stop() {
    ++epoch;
    if (audio) {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      audio = null;
    }
    state.speaking = false;
    el.preview.textContent = "Nghe thử";
  }
  function cancelMic() {
    const previous = recognition;
    recognition = null;
    previous?.abort();
    sync();
  }
  function reset() {
    stop();
    cancelMic();
    state.soundOn = false;
    settings(false);
    sync();
  }
  async function say(text, sample = false) {
    if ((!state.soundOn && !sample) || !isCurrent() || document.hidden || recognition) return;
    stop();
    const ticket = epoch;
    const spoken = text.replace(/<!--[\s\S]*?(?:-->|$)|```[\s\S]*?(?:```|$)|https?:\/\/\S+/g, "")
      .replace(/[*#_`]/g, "").trim().slice(0, 320);
    if (!spoken) return;
    if (sample) el.preview.textContent = "Dừng nghe thử";
    const fail = () => {
      if (ticket !== epoch) return;
      stop();
      warn("Không phát được giọng đã chọn. Hãy thử lại hoặc xem câu trả lời trên màn hình.");
    };
    try {
      const options = await request("/voice/options?brains=0", { signal: AbortSignal.timeout(10000) });
      if (ticket !== epoch || !isCurrent()) return;
      if (options.tts?.provider !== "edge") {
        stop();
        warn("Javis OS đang dùng dịch vụ đọc khác. Chọn Edge trong Cài đặt để nghe Hoài My hoặc Nam Minh.");
        return;
      }
      const speed = Number(el.rate.value) - 100;
      const params = new URLSearchParams({ text: spoken, voice: "vi-VN-" + el.speaker.value + "Neural",
        rate: (speed >= 0 ? "+" : "") + speed + "%", en: "0" });
      audio = new Audio("/tts?" + params);
      audio.onplaying = () => { if (ticket === epoch) state.speaking = true; };
      audio.onended = () => { if (ticket === epoch) stop(); };
      audio.onerror = fail;
      await audio.play();
    } catch (_) { fail(); }
  }
  function listen() {
    if (recognition) { recognition.stop(); return; }
    if (!isCurrent() || state.standby || el.confirm.open) return;
    const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Rec) return warn("Trình duyệt chưa hỗ trợ mic tiếng Việt. Anh có thể gõ lệnh.");
    stop();
    try {
      const mic = recognition = new Rec();
      const before = el.command.value;
      mic.lang = "vi-VN";
      mic.continuous = false;
      mic.interimResults = false;
      mic.onresult = e => {
        if (mic !== recognition || !isCurrent()) return;
        const result = e.results[e.resultIndex];
        if (result?.isFinal) el.command.value = (before + " " + result[0].transcript).trim().slice(0, 2000);
      };
      mic.onerror = () => {
        if (mic === recognition) warn("Chưa nghe được lệnh. Kiểm tra quyền mic hoặc gõ trực tiếp.");
      };
      mic.onend = () => {
        if (mic !== recognition) return;
        recognition = null;
        sync();
        el.command.focus();
      };
      mic.start();
      sync();
    } catch (_) {
      recognition = null;
      sync();
      warn("Không mở được mic.");
    }
  }
  function settings(open) {
    el.settings.hidden = !open;
    el.voice.setAttribute("aria-expanded", String(open));
    if (!open && el.preview.textContent !== "Nghe thử") stop();
  }
  function toggleSound(on) {
    state.soundOn = on;
    stop();
    sync();
    if (on) say("Em nghe đây ạ. Anh muốn bắt đầu từ đâu?");
  }
  el.voice.onclick = () => settings(el.settings.hidden);
  el.hud.addEventListener("click", e => {
    if (!e.target.closest(".jmh-voice-tools")) settings(false);
  }, true);
  el.speaker.onchange = el.rate.oninput = () => {
    stop();
    sync();
    try { localStorage.setItem(pref, JSON.stringify({ voice: el.speaker.value, speed: Number(el.rate.value) })); }
    catch (_) { /* Session preferences still work. */ }
  };
  el.preview.onclick = () => {
    if (el.preview.textContent !== "Nghe thử") stop();
    else say("Em đây. Anh muốn xem việc nào trước ạ?", true);
  };
  el.sound.onclick = () => toggleSound(!state.soundOn);
  el.mic.onclick = el.dictate.onclick = listen;
  return { reset, sync, stop, settings, cancelMic, say, toggleSound, listening: () => !!recognition };
}
