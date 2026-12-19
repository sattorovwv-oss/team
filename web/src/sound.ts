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
