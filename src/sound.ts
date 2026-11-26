const MUTE_KEY = "connect-four-muted";

let ctx: AudioContext | null = null;
let muted = loadMuted();

function loadMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

export const isMuted = () => muted;

export function setMuted(value: boolean) {
  muted = value;
  try {
    localStorage.setItem(MUTE_KEY, value ? "1" : "0");
  } catch {
    /* ignore */
  }
}

function getCtx(): AudioContext | null {
  if (!ctx) {
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function tone(
  freq: number,
  start: number,
  duration: number,
  type: OscillatorType = "sine",
  volume = 0.15,
  endFreq?: number
) {
  if (muted) return;
  const c = getCtx();
  if (!c) return;

  const t = c.currentTime + start;
  const osc = c.createOscillator();
  const gain = c.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, t + duration);

  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);

  osc.connect(gain).connect(c.destination);
  osc.start(t);
  osc.stop(t + duration + 0.05);
}

// delay = بعد كم ثانية من الآن يبدأ الصوت (لنزامن مع الأنيميشن)
export const play = {
  drop(delay = 0) {
    tone(190, delay, 0.14, "sine", 0.35, 70); // الطرقة
    tone(900, delay, 0.04, "triangle", 0.1, 400); // الكليك
  },
  win(delay = 0) {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
      tone(f, delay + i * 0.12, i === 3 ? 0.5 : 0.22, "triangle", 0.18)
    );
  },
  lose(delay = 0) {
    [392, 349.23, 311.13, 261.63].forEach((f, i) =>
      tone(f, delay + i * 0.18, i === 3 ? 0.5 : 0.25, "sawtooth", 0.07)
    );
  },
  draw(delay = 0) {
    tone(392, delay, 0.2, "triangle", 0.15);
    tone(330, delay + 0.2, 0.35, "triangle", 0.15);
  },
  tick() {
    tone(880, 0, 0.06, "square", 0.05);
  },
};