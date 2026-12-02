let audio: AudioContext | null = null;
let lastPing = 0;
let armed = false;

function context() {
  const Ctx = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audio) audio = new Ctx();
  return audio;
}

export function armMessageAlerts() {
  if (armed || typeof window === "undefined") return;
  armed = true;
  window.addEventListener("pointerdown", () => {
    const ctx = context();
    if (ctx?.state === "suspended") void ctx.resume();
  });
  if (typeof Notification !== "undefined" && Notification.permission === "default") {
    void Notification.requestPermission().catch(() => {});
  }
}

export function messagePreview(body: string) {
  if (body.startsWith("IMAGE|")) {
    const caption = body.split("\n").slice(1).join("\n").trim();
    return caption || "Picture";
  }
  if (body.startsWith("STICKER|")) return "Sticker";
  return body;
}

export function playMessageSound() {
  const now = Date.now();
  if (now - lastPing < 900) return;
  lastPing = now;
  const ctx = context();
  if (!ctx) return;
  if (ctx.state === "suspended") void ctx.resume();
  const tone = ctx.createOscillator();
  const gain = ctx.createGain();
  tone.type = "sine";
  tone.frequency.setValueAtTime(784, ctx.currentTime);
  tone.frequency.exponentialRampToValueAtTime(988, ctx.currentTime + 0.08);
  gain.gain.setValueAtTime(0.0001, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.07, ctx.currentTime + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.22);
  tone.connect(gain);
  gain.connect(ctx.destination);
  tone.start();
  tone.stop(ctx.currentTime + 0.24);
}

export function announceMessage(body: string) {
  playMessageSound();
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
  if (!document.hidden && document.hasFocus()) return;
  try {
    const pop = new Notification("New chat message", { body: messagePreview(body).slice(0, 140), silent: true });
    window.setTimeout(() => pop.close(), 6000);
  } catch {
    /* The browser blocked the pop. The sound still played. */
  }
}
