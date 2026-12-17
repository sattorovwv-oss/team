import { useEffect, useRef, useState } from 'react';
import { shirtOf, useCrowd } from '../presence';
import { useStore, useT } from '../store';
import { accept, call as ringUp, hangUp, MAX_TEXT, read, toggleMic, toggleMuted, useTalk, write } from '../talk';
import { Icon, Panel } from './kit';

/** Имён у покупателей нет, узнаём их по цвету одежды. */
export const Who = ({ id }: { id: string }) => <i className="who" style={{ background: shirtOf(id) }}><Icon name="user" size={18} /></i>;

/** Подошли к человеку: написать или поговорить голосом. */
export function NearCard() {
  const { ready, near, unread, muted, call } = useTalk();
  const open = useStore((s) => s.open);
  const t = useT();
  if (!ready || !near) return null;
  return (
    <div className="near">
      <Who id={near} />
      <button onClick={() => open({ kind: 'chat', id: near })}><Icon name="chat" size={20} /> {t('write')}{!!unread[near] && <em>{unread[near]}</em>} <kbd>C</kbd></button>
      {!call && !muted.includes(near) && <button onClick={() => void ringUp(near)}><Icon name="mic" size={20} /> {t('callUp')} <kbd>V</kbd></button>}
    </div>
  );
}

/** Полоса разговора видна поверх всех окон. */
export function CallBar() {
  const call = useTalk((s) => s.call);
  const t = useT();
  const [sec, setSec] = useState(0);
  const live = call?.state === 'live';
  useEffect(() => {
    if (!live) return;
    const from = Date.now();
    const id = setInterval(() => setSec(Math.floor((Date.now() - from) / 1000)), 1000);
    return () => { clearInterval(id); setSec(0); };
  }, [live]);
  if (!call) return null;
  const asked = call.state === 'in';
  const text = asked ? t('callIn') : call.state === 'out' ? t('callOut') : live ? `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}` : t('callLink');
  const micName = t(call.mute ? 'micOn' : 'micOff');
  return (
    <div className="callbar" role="status">
      <Who id={call.id} />
      <b>{text}</b>
      {asked && <button className="is-yes" onClick={() => void accept()}><Icon name="mic" size={20} /> {t('callTake')} <kbd>V</kbd></button>}
      {live && <button aria-pressed={!!call.mute} onClick={toggleMic} aria-label={micName} title={micName}><Icon name={call.mute ? 'micOff' : 'mic'} size={20} /></button>}
      <button className="is-no" onClick={hangUp}><Icon name="x" size={18} /> {t(asked ? 'callRefuse' : 'callStop')} <kbd>{asked ? 'N' : 'V'}</kbd></button>
    </div>
  );
}

export function ChatPanel({ id }: { id: string }) {
  const { chats, muted, call, unread } = useTalk();
  const here = useCrowd().includes(id);
  const t = useT();
  const [text, setText] = useState('');
  const end = useRef<HTMLDivElement>(null);
  const lines = chats[id] ?? [];
  const blocked = muted.includes(id);
  useEffect(() => { read(id); }, [id, unread]);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [lines.length]);
  const send = (e: React.FormEvent) => { e.preventDefault(); write(id, text); setText(''); };
  return (
    <Panel side title={<span className="chat-title"><Who id={id} /> {t('chat')}</span>} foot={
      <form className="chat-form" onSubmit={send}>
        <input autoFocus value={text} maxLength={MAX_TEXT} disabled={!here || blocked} onChange={(e) => setText(e.target.value)} placeholder={t(here ? 'chatHint' : 'talkLeft')} aria-label={t('chatHint')} autoComplete="off" enterKeyHint="send" />
        <button className="btn btn-s" disabled={!here || blocked || !text.trim()} aria-label={t('send')}><Icon name="arrow" /></button>
      </form>
    }>
      <div className="chat">
        <div className="chat-tools">
          {!call && here && !blocked && <button className="btn btn-s btn-q" onClick={() => void ringUp(id)}><Icon name="mic" size={18} /> {t('callUp')}</button>}
          <button className="link" onClick={() => toggleMuted(id)}>{t(blocked ? 'unblock' : 'block')}</button>
        </div>
        {!lines.length && <p className="dim">{t('chatEmpty')}</p>}
        <div className="chat-lines" aria-live="polite">
          {lines.map((l, i) => <p key={i} className={l.mine ? 'is-mine' : ''}>{l.text}{l.lost && <small>{t('notSent')}</small>}</p>)}
        </div>
        <div ref={end} />
      </div>
    </Panel>
  );
}
