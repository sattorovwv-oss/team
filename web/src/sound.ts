import type { Settings } from './api/types';

// Все звуки синтезируются: без файлов и чужих записей.
let ctx: AudioContext | null = null;
let music: GainNode | null = null;
const audio = () => (ctx ??= new AudioContext());

function tone(freq: number, at: number, len: number, vol: number, type: OscillatorType, out: AudioNode) {
  const c = audio();
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(vol, at + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  o.connect(g).connect(out);
  o.start(at);
  o.stop(at + len + 0.05);
}

export function beep(kind: 'take' | 'back' | 'scan' | 'paid', s: Settings) {
  if (!s.volume) return;
  const c = audio();
  void c.resume();
  const t = c.currentTime;
  const v = (s.volume / 100) * 0.25;
  if (kind === 'scan') tone(1850, t, 0.12, v * 0.6, 'square', c.destination);
  if (kind === 'take') { tone(520, t, 0.1, v, 'triangle', c.destination); tone(780, t + 0.07, 0.14, v, 'triangle', c.destination); }
  if (kind === 'back') { tone(620, t, 0.1, v, 'triangle', c.destination); tone(410, t + 0.07, 0.14, v, 'triangle', c.destination); }
  if (kind === 'paid') [523, 659, 784, 1047].forEach((f, i) => tone(f, t + i * 0.1, 0.35, v, 'triangle', c.destination));
}

const CHORDS = [[261.6, 329.6, 392, 493.9], [220, 261.6, 329.6, 392], [174.6, 220, 261.6, 329.6], [196, 246.9, 293.7, 349.2]];

/** Тихая фоновая музыка зала. Вызывать после первого клика: иначе браузер не даст звук. */
export function updateMusic(s: Settings, on: boolean) {
  const want = on && s.music && s.volume > 0;
  if (!want && !music) return;
  const c = audio();
  void c.resume();
  if (!music) {
    const out = c.createGain();
    out.gain.value = 0;
    out.connect(c.destination);
    music = out;
    let bar = 0;
    let next = c.currentTime + 0.1;
    setInterval(() => {
      if (next < c.currentTime) next = c.currentTime + 0.1;
      while (next < c.currentTime + 1.2) {
        const ch = CHORDS[bar % 4];
        ch.forEach((f, i) => tone(f, next + i * 0.4, 1.8, 0.16, 'sine', out));
        tone(ch[(bar * 3) % 4] * 2, next + 1.6, 1, 0.07, 'triangle', out);
        tone(ch[0] / 2, next, 2.2, 0.2, 'sine', out);
        next += 2.4;
        bar++;
      }
    }, 400);
  }
  music.gain.setTargetAtTime(want ? (s.volume / 100) * 0.22 : 0, c.currentTime, 0.4);
}
