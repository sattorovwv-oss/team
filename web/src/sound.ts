import type { Settings } from './api/types';
import songUrl from './assets/music.mp3';

// Короткие сигналы синтезируются, музыка — файл.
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

export function beep(kind: 'take' | 'back' | 'scan' | 'paid' | 'ring' | 'open' | 'close', s: Settings) {
  if (!s.volume) return;
  const c = audio();
  void c.resume();
  const t = c.currentTime;
  const v = (s.volume / 100) * 0.25;
  if (kind === 'scan') tone(1850, t, 0.12, v * 0.6, 'square', c.destination);
  if (kind === 'take') { tone(520, t, 0.1, v, 'triangle', c.destination); tone(780, t + 0.07, 0.14, v, 'triangle', c.destination); }
  if (kind === 'back') { tone(620, t, 0.1, v, 'triangle', c.destination); tone(410, t + 0.07, 0.14, v, 'triangle', c.destination); }
  if (kind === 'ring') [0, 0.18, 0.5, 0.68].forEach((d, i) => tone(i % 2 ? 880 : 700, t + d, 0.16, v, 'sine', c.destination));
  // Дверца холодильника: открылась — тихий щелчок уплотнителя, закрылась — глухой стук
  if (kind === 'open') { tone(260, t, 0.05, v * 0.35, 'triangle', c.destination); tone(130, t + 0.03, 0.16, v * 0.5, 'sine', c.destination); }
  if (kind === 'close') { tone(95, t, 0.17, v * 0.9, 'sine', c.destination); tone(160, t, 0.05, v * 0.35, 'triangle', c.destination); }
  if (kind === 'paid') [523, 659, 784, 1047].forEach((f, i) => tone(f, t + i * 0.1, 0.35, v, 'triangle', c.destination));
}

/** Музыка зала: файл src/assets/music.mp3. Закончилась — сразу играет сначала. Чтобы сменить песню, замените файл. */
let song: HTMLAudioElement | null = null;
let quiet = 0;

/** Вызывать после первого клика: иначе браузер не даст звук. */
export function updateMusic(s: Settings, on: boolean) {
  const want = on && s.music && s.volume > 0;
  if (!want && !music) return;
  const c = audio();
  void c.resume();
  if (!music) {
    song = new Audio(songUrl);
    song.loop = true;
    // Громкость через усилитель: на iPhone у самого плеера она не меняется.
    music = c.createGain();
    music.gain.value = 0;
    // Свернули вкладку или телефон — музыка молчит, вернулись — играет дальше.
    document.addEventListener('visibilitychange', () => { if (document.hidden) song!.pause(); else if (!quiet) { void c.resume(); void song!.play().catch(() => {}); } });
    c.createMediaElementSource(song).connect(music).connect(c.destination);
  }
  music.gain.setTargetAtTime(want ? (s.volume / 100) * 0.45 : 0, c.currentTime, 0.4);
  clearTimeout(quiet);
  if (want) void song!.play().catch(() => {
    // Браузер ждёт касания: попробуем на следующем.
    addEventListener('pointerdown', () => { if (!quiet) { void c.resume(); void song!.play().catch(() => {}); } }, { once: true });
  });
  quiet = want ? 0 : window.setTimeout(() => song!.pause(), 1600);
}

// ---------- Кофе: звуки собраны из шума и тонов, без файлов ----------
let noiseBuf: AudioBuffer | null = null;
function noise(c: AudioContext) {
  if (noiseBuf) return noiseBuf;
  noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return noiseBuf;
}
/** Шум через фильтр с огибающей громкости: основа для струи, глотка и щелчков. */
function hiss(c: AudioContext, at: number, len: number, vol: number, type: BiquadFilterType, freq: number, q = 1, attack = 0.02) {
  const src = c.createBufferSource(); src.buffer = noise(c); src.loop = true;
  const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = c.createGain();
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + attack); g.gain.setValueAtTime(vol, at + Math.max(attack, len - 0.15)); g.gain.linearRampToValueAtTime(0, at + len);
  src.connect(f).connect(g).connect(c.destination); src.start(at); src.stop(at + len + 0.05);
  return { f, g };
}
export function coffeeSound(kind: 'button' | 'pour' | 'lid' | 'sip' | 'cup', s: Settings) {
  if (!s.volume) return;
  const c = audio(); void c.resume();
  const t = c.currentTime; const v = (s.volume / 100) * 0.3;
  if (kind === 'button') { tone(1400, t, 0.05, v * 0.5, 'square', c.destination); tone(900, t + 0.04, 0.06, v * 0.4, 'square', c.destination); }
  if (kind === 'cup') { hiss(c, t, 0.08, v * 0.5, 'bandpass', 2400, 2, 0.005); tone(620, t, 0.07, v * 0.25, 'triangle', c.destination); }
  if (kind === 'lid') { hiss(c, t, 0.06, v * 0.7, 'highpass', 3000, 1, 0.003); tone(260, t + 0.01, 0.08, v * 0.4, 'triangle', c.destination); }
  if (kind === 'pour') {
    // Машина гудит, потом льётся струя: шум «булькает», потому что частота фильтра качается
    hiss(c, t, 3.4, v * 0.25, 'lowpass', 180, 1, 0.1);
    const { f } = hiss(c, t + 0.35, 2.9, v * 0.6, 'bandpass', 900, 3, 0.15);
    const lfo = c.createOscillator(); const depth = c.createGain(); lfo.frequency.value = 7; depth.gain.value = 260;
    lfo.connect(depth).connect(f.frequency); lfo.start(t + 0.35); lfo.stop(t + 3.3);
    f.frequency.setValueAtTime(700, t + 0.35); f.frequency.linearRampToValueAtTime(1300, t + 3.2); // стакан наполняется — звук выше
  }
  if (kind === 'sip') {
    hiss(c, t, 0.32, v * 0.5, 'bandpass', 1500, 1.5, 0.04);
    const o = c.createOscillator(); const g = c.createGain(); o.type = 'sine';
    o.frequency.setValueAtTime(150, t + 0.38); o.frequency.exponentialRampToValueAtTime(70, t + 0.52);
    g.gain.setValueAtTime(0, t + 0.38); g.gain.linearRampToValueAtTime(v * 0.9, t + 0.41); g.gain.exponentialRampToValueAtTime(0.001, t + 0.56);
    o.connect(g).connect(c.destination); o.start(t + 0.38); o.stop(t + 0.6);
  }
}
/** Раздвижные двери входа: створки шуршат по рельсу, в конце мягкий стук. */
export function doorSound(open: boolean, s: Settings) {
  if (!s.volume) return;
  const c = audio(); void c.resume();
  const t = c.currentTime; const v = (s.volume / 100) * 0.3; const len = open ? 0.55 : 0.95;
  hiss(c, t, len, v * 0.3, 'bandpass', open ? 700 : 520, 1.2, 0.08);
  tone(open ? 120 : 90, t + len - 0.08, 0.14, v * 0.5, 'sine', c.destination);
}
