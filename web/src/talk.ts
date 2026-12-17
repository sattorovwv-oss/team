import { create } from 'zustand';
import { api, ApiError } from './api/client';
import type { TalkIn, TalkOut } from './api/types';
import { translate, type Key } from './i18n';
import { ID, walkers } from './presence';
import { beep } from './sound';
import { player, useStore } from './store';

// Расстояния, м
const NEAR = 3; // подошли: можно начать разговор
const HEAR = 9; // сообщения и звонки от тех, кто дальше, не принимаем; на таком расстоянии обрывается и звонок
// Паузы между запросами, мс
const BUSY = 600; // открыт чат или идёт дозвон
const CLOSE = 1000; // кто-то рядом
const IDLE = 20_000; // рядом никого: только напоминаем серверу о себе
const MISSING = 300_000; // сервер такого запроса не знает
const RING = 30_000;
const CONNECT = 20_000;
const LOST = 4000; // столько ждём, если собеседник отошёл или пропал из зала
export const MAX_TEXT = 300;

export interface Line { mine: boolean; text: string; lost?: boolean }
export interface Call { id: string; n: string; state: 'out' | 'in' | 'link' | 'live'; offer?: string; mute?: boolean }
interface Signal { n: string; sdp?: string; why?: 'no' | 'busy' }

export const useTalk = create<{
  ready: boolean; near: string | null; chats: Record<string, Line[]>; unread: Record<string, number>; muted: string[]; call: Call | null;
}>(() => ({ ready: false, near: null, chats: {}, unread: {}, muted: [], call: null }));
const set = useTalk.setState;
const get = useTalk.getState;

const KEY = crypto.getRandomValues(new Uint32Array(4)).join('-');
const say = (key: Key, bad = true) => { const s = useStore.getState(); s.toast(translate(s.lang, key), { bad }); };
const distance = (id: string) => { const w = walkers.get(id); return w ? Math.hypot(w.x - player.x, w.z - player.z) : Infinity; };
const someoneClose = () => [...walkers.keys()].some((id) => distance(id) < HEAR);
const chatWith = () => { const p = useStore.getState().panel; return p?.kind === 'chat' ? p.id : null; };

/* ---------- Обмен с сервером ---------- */

let outbox: TalkOut[] = [];
let timer = 0;
let running = false;
let flying = false;
let hurry = false;

function post(to: string, kind: TalkOut['kind'], data: string) {
  outbox.push({ to, kind, data });
  soon();
}
const signal = (to: string, kind: 'call' | 'answer' | 'bye', s: Signal) => post(to, kind, JSON.stringify(s));

/** Не ждём очереди: есть что отправить или кто-то подошёл. */
function soon() {
  if (!running) return;
  if (flying) { hurry = true; return; }
  clearTimeout(timer);
  timer = window.setTimeout(tick, 0);
}

async function tick() {
  flying = true;
  hurry = false;
  const messages = outbox.splice(0, 10);
  let pause = IDLE;
  try {
    const res = await api.talk({ id: ID, key: KEY, messages });
    if (!get().ready) set({ ready: true });
    for (const m of messages) if (res.missed.includes(m.to)) failed(m, 'talkLeft');
    for (const m of res.messages) receive(m);
    const { call } = get();
    if (chatWith() || (call && call.state !== 'live')) pause = BUSY;
    else if (call || someoneClose()) pause = CLOSE;
  } catch (e) {
    messages.forEach((m) => failed(m, 'noNet'));
    const missing = e instanceof ApiError && e.status === 404;
    if (missing) set({ ready: false });
    pause = missing ? MISSING : 3000;
  }
  flying = false;
  if (running) timer = window.setTimeout(tick, (hurry && pause !== MISSING) || outbox.length ? 0 : pause);
}

function failed(m: TalkOut, why: Key) {
  if (m.kind === 'bye') return;
  if (m.kind === 'text') {
    const lines = get().chats[m.to] ?? [];
    const at = lines.findLastIndex((l) => l.mine && !l.lost && l.text === m.data);
    set((s) => ({ chats: { ...s.chats, [m.to]: lines.map((l, i) => (i === at ? { ...l, lost: true } : l)) } }));
  } else if (get().call?.id === m.to) stop();
  else return;
  say(why);
}

/* ---------- Сообщения ---------- */

const addLine = (id: string, line: Line) => set((s) => ({ chats: { ...s.chats, [id]: [...(s.chats[id] ?? []).slice(-99), line] } }));

export function write(id: string, raw: string) {
  const text = raw.trim().slice(0, MAX_TEXT);
  if (!text) return;
  addLine(id, { mine: true, text });
  post(id, 'text', text);
}

export function read(id: string) {
  if (!get().unread[id]) return;
  set((s) => ({ unread: { ...s.unread, [id]: 0 } }));
  useStore.setState((s) => ({ toasts: s.toasts.filter((t) => t.from !== id) })); // иначе всплывшее сообщение закроет чат
}

export function toggleMuted(id: string) {
  const was = get().muted.includes(id);
  set((s) => ({ muted: was ? s.muted.filter((m) => m !== id) : [...s.muted, id] }));
  if (!was && get().call?.id === id) hangUp();
}

function receive({ from, kind, data }: TalkIn) {
  const { call, muted } = get();
  if (kind === 'answer' || kind === 'bye') {
    const s = parse(data);
    if (!s || call?.id !== from || call.n !== s.n) return;
    if (kind === 'answer') void answered(s);
    else { stop(); say(s.why === 'no' ? 'callNo' : s.why === 'busy' ? 'callBusy' : 'callEnd', !!s.why); }
    return;
  }
  if (muted.includes(from) || distance(from) > HEAR) return;
  const { settings, toast } = useStore.getState();
  if (kind === 'text') {
    const text = data.trim().slice(0, MAX_TEXT);
    if (!text) return;
    addLine(from, { mine: false, text });
    if (chatWith() === from) return;
    set((s) => ({ unread: { ...s.unread, [from]: (s.unread[from] ?? 0) + 1 } }));
    beep('take', settings);
    toast(text, { from });
  } else if (kind === 'call') {
    const s = parse(data);
    if (!s?.sdp) return;
    const next: Call = { id: from, n: s.n, state: 'in', offer: s.sdp };
    if (!call) { set({ call: next }); limit(RING); ring(); }
    // Позвонили друг другу одновременно: остаётся звонок того, чей id меньше.
    else if (call.id === from && call.state === 'out') { if (from < ID) { stop(); set({ call: next }); void accept(); } }
    else if (call.id === from && call.state === 'in') set({ call: next });
    else signal(from, 'bye', { n: s.n, why: 'busy' });
  }
}

function parse(data: string): Signal | null {
  try {
    const s = JSON.parse(data);
    return typeof s?.n === 'string' ? s : null;
  } catch { return null; }
}

/* ---------- Звонок: звук идёт напрямую между браузерами, через сервер проходит только договорённость ---------- */

let pc: RTCPeerConnection | null = null;
let mic: MediaStream | null = null;
let sound: HTMLAudioElement | null = null;
let deadline = 0;
let ringer = 0;

/** За это время звонок должен перейти в следующее состояние. */
function limit(ms: number) {
  clearTimeout(deadline);
  deadline = window.setTimeout(() => {
    const was = get().call?.state;
    hangUp();
    if (was !== 'in') say(was === 'out' ? 'callSilent' : 'callFail');
  }, ms);
}

function ring() {
  const sing = () => beep('ring', useStore.getState().settings);
  clearInterval(ringer);
  sing();
  ringer = window.setInterval(sing, 2200);
}

function stop() {
  clearTimeout(deadline);
  clearInterval(ringer);
  pc?.close();
  mic?.getTracks().forEach((t) => t.stop());
  if (sound) sound.srcObject = null;
  pc = mic = sound = null;
  set({ call: null });
}

export function hangUp() {
  const { call } = get();
  if (!call) return;
  stop();
  signal(call.id, 'bye', { n: call.n, ...(call.state === 'in' ? { why: 'no' } : {}) });
}

export function toggleMic() {
  const { call } = get();
  if (!call || !mic) return;
  const mute = !call.mute;
  mic.getAudioTracks().forEach((t) => { t.enabled = !mute; });
  set({ call: { ...call, mute } });
}

/** Пока ждали микрофон или сеть, звонок могли отменить. */
const current = (n: string) => get().call?.n === n;
const broken = (n: string, why: Key) => { if (current(n)) { hangUp(); say(why); } };

/** Включает микрофон и готовит соединение. null — звонка не будет, причина уже показана. */
async function prepare(n: string) {
  if (!navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection) { broken(n, 'micNone'); return null; }
  const speaker = new Audio();
  speaker.autoplay = true;
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  } catch { broken(n, 'micNo'); return null; }
  if (!current(n)) { stream.getTracks().forEach((t) => t.stop()); return null; }
  mic = stream;
  sound = speaker;
  const link = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
  pc = link;
  stream.getTracks().forEach((t) => link.addTrack(t, stream));
  link.ontrack = (e) => { speaker.srcObject = e.streams[0]; void speaker.play().catch(() => {}); };
  link.onconnectionstatechange = () => {
    if (pc !== link) return;
    const { call } = get();
    if (link.connectionState === 'connected' && call) { clearTimeout(deadline); set({ call: { ...call, state: 'live' } }); }
    if (link.connectionState === 'failed') broken(n, 'callFail');
  };
  return link;
}

/** Адреса для соединения отправляем одним письмом, поэтому ждём, пока браузер их соберёт. */
async function describe(link: RTCPeerConnection, d: RTCSessionDescriptionInit) {
  await link.setLocalDescription(d);
  if (link.iceGatheringState !== 'complete') {
    await new Promise<void>((done) => {
      setTimeout(done, 2500);
      link.addEventListener('icegatheringstatechange', () => { if (link.iceGatheringState === 'complete') done(); });
    });
  }
  return link.localDescription!.sdp;
}

export async function call(id: string) {
  if (get().call) return;
  const n = crypto.getRandomValues(new Uint32Array(1))[0].toString(36);
  set({ call: { id, n, state: 'out' } });
  const link = await prepare(n);
  if (!link) return;
  try {
    const sdp = await describe(link, await link.createOffer());
    if (!current(n)) return;
    signal(id, 'call', { n, sdp });
    limit(RING);
  } catch { broken(n, 'callFail'); }
}

export async function accept() {
  const { call } = get();
  if (call?.state !== 'in') return;
  clearInterval(ringer);
  clearTimeout(deadline);
  set({ call: { ...call, state: 'link' } });
  const link = await prepare(call.n);
  if (!link) return;
  try {
    await link.setRemoteDescription({ type: 'offer', sdp: call.offer });
    const sdp = await describe(link, await link.createAnswer());
    if (!current(call.n)) return;
    signal(call.id, 'answer', { n: call.n, sdp });
    if (get().call?.state === 'link') limit(CONNECT);
  } catch { broken(call.n, 'callFail'); }
}

async function answered(s: Signal) {
  const { call } = get();
  if (call?.state !== 'out' || !pc || !s.sdp) return;
  set({ call: { ...call, state: 'link' } });
  limit(CONNECT);
  try { await pc.setRemoteDescription({ type: 'answer', sdp: s.sdp }); } catch { broken(s.n, 'callFail'); }
}

/* ---------- Кто рядом ---------- */

let lostAt = 0;
let wasClose = false;

function lookAround() {
  const { near, call } = get();
  // Уже выбранного отпускаем чуть позже, чтобы подсказка не мигала на границе.
  let best = near && distance(near) < NEAR + 0.7 ? near : null;
  for (const id of walkers.keys()) if (distance(id) < (best ? distance(best) - 0.5 : NEAR)) best = id;
  if (best !== near) set({ near: best });
  const close = someoneClose();
  if (close && !wasClose && get().ready) soon();
  wasClose = close;
  if (!call || distance(call.id) < HEAR) lostAt = 0;
  else if (!lostAt) lostAt = Date.now();
  else if (Date.now() - lostAt > LOST) { lostAt = 0; hangUp(); say('callFar'); }
}

/** Покупатель вошёл в зал. Возвращает функцию выхода. */
export function startTalk() {
  running = true;
  const eyes = setInterval(lookAround, 250);
  if (!flying) void tick();
  return () => {
    stop();
    running = false;
    outbox = [];
    clearInterval(eyes);
    clearTimeout(timer);
    set({ ready: false, near: null });
  };
}
