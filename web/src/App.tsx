import { Component, type ReactNode, useEffect } from 'react';
import type { Settings } from './api/types';
import { LANG_NAMES, LANGS } from './i18n';
import { updateMusic } from './sound';
import { nextLang, useStore, useT } from './store';
import { accept, call, hangUp, useTalk } from './talk';
import Store3D, { act, undo } from './three/Store3D';
import { AccountPanel, AuthPanel } from './ui/Account';
import { Hud, LangSwitch, Start, Toasts } from './ui/Hud';
import { ErrorBox, Icon, Panel } from './ui/kit';
import { CartPanel, MapPanel, ProductPanel, SearchPanel } from './ui/Shop';
import { CallBar, ChatPanel } from './ui/Talk';
import { CheckoutPanel, OrderPanel, ReceiptPanel, ScalePanel } from './ui/Till';

/** Нет WebGL — магазин остаётся рабочим через поиск и корзину. */
class NoWebgl extends Component<{ text: string; children: ReactNode }, { bad: boolean }> {
  state = { bad: false };
  static getDerivedStateFromError() { return { bad: true }; }
  componentDidCatch(e: unknown) { console.error(e); }
  render() { return this.state.bad ? <div className="nogl"><p>{this.props.text}</p></div> : this.props.children; }
}

function SettingsPanel() {
  const { settings: s, setSettings, open, user } = useStore();
  const t = useT();
  const range = (k: 'volume' | 'mouseSensitivity', min: number, max: number, step: number) => (
    <label className="range"><span>{t(k === 'volume' ? 'volume' : 'sens')}<b>{s[k]} %</b></span>
      <input type="range" min={min} max={max} step={step} value={s[k]} style={{ '--p': `${((s[k] - min) / (max - min)) * 100}%` } as React.CSSProperties} onChange={(e) => setSettings({ [k]: Number(e.target.value) })} /></label>
  );
  const toggle = (k: 'music' | 'invertY' | 'cameraShake', name: string) => (
    <label className="toggle"><span>{name}</span><input type="checkbox" role="switch" checked={s[k]} onChange={(e) => setSettings({ [k]: e.target.checked })} /></label>
  );
  const keys: [ReactNode, string][] = [
    [<><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></>, t('walk')], [<kbd>Shift</kbd>, t('faster')], [<span className="mouse" />, t('look')],
    [<><kbd>E</kbd> {t('or')} {t('leftClick')}</>, t('take')], [<><kbd>R</kbd> {t('or')} {t('rightClick')}</>, t('putBackLong')], [<kbd>E</kbd>, t('tillScale')], [<kbd>Q</kbd>, t('aboutItem')],
    [<kbd>T</kbd>, t('trolley')], [<><kbd>B</kbd> {t('or')} <kbd>Tab</kbd></>, t('cart')], [<><kbd>F</kbd> {t('or')} <kbd>/</kbd></>, t('search')], [<kbd>M</kbd>, t('map')],
    [<kbd>X</kbd>, t('stopRoute')], [<kbd>C</kbd>, t('writeNear')], [<kbd>V</kbd>, t('callNear')], [<kbd>P</kbd>, t('account')], [<kbd>H</kbd>, t('helpSettings')], [<kbd>L</kbd>, t('changeLang')], [<kbd>Esc</kbd>, t('freeCursor')],
  ];
  return (
    <Panel title={t('settings')} wide={980} foot={<div className="set-foot"><small>{t('intro')}</small><button className="btn" onClick={() => open(null)}>{t('keepShopping')} <Icon name="arrow" /></button></div>}>
      <div className="settings">
        <div className="pad">
          <h3>{t('language')}</h3><div className="seg is-dark">{LANGS.map((l) => <button key={l} aria-pressed={l === s.language} onClick={() => setSettings({ language: l })}>{LANG_NAMES[l]}</button>)}</div>
          <h3>{t('sound')}</h3>{range('volume', 0, 100, 5)}{toggle('music', t('music'))}
          <h3>{t('lookWalk')}</h3>{range('mouseSensitivity', 10, 300, 10)}{toggle('invertY', t('invert'))}{toggle('cameraShake', t('shake'))}
          <h3>{t('quality')}</h3><div className="seg">{(['low', 'medium', 'high'] as Settings['graphicsQuality'][]).map((q) => <button key={q} aria-pressed={q === s.graphicsQuality} onClick={() => setSettings({ graphicsQuality: q })}>{t(q)}</button>)}</div>
          <p className="dim">{user ? t('settingsSync') : t('settingsLocal')}</p>
        </div>
        <div className="pad keys"><h3>{t('controls')}</h3><dl>{keys.map(([k, v], i) => <div key={i}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></div>
      </div>
    </Panel>
  );
}

function CurrentPanel() {
  const p = useStore((s) => s.panel);
  switch (p?.kind) {
    case 'search': return <SearchPanel start={p.filter} />;
    case 'cart': return <CartPanel />;
    case 'map': return <MapPanel />;
    case 'settings': return <SettingsPanel />;
    case 'chat': return <ChatPanel key={p.id} id={p.id} />;
    case 'scale': return <ScalePanel productId={p.productId} />;
    case 'checkout': return <CheckoutPanel />;
    case 'receipt': return <ReceiptPanel receipt={p.receipt} />;
    case 'product': return <ProductPanel key={p.id} id={p.id} />;
    case 'order': return <OrderPanel />;
    case 'auth': return <AuthPanel then={p.then} />;
    case 'account': return <AccountPanel tab={p.tab} />;
    default: return null;
  }
}

function useHotkeys() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const s = useStore.getState();
      const typing = (e.target as HTMLElement).closest?.('input:not([type=range]):not([type=checkbox]):not([type=radio]),textarea,select');
      if (e.code === 'Escape' && s.panel) { e.preventDefault(); return s.open(null); }
      if (typing || e.ctrlKey || e.metaKey || e.altKey || e.repeat || s.status !== 'ready') return;
      // Пока открыта касса или чек, другие окна не открываем: закрыть их можно только явно.
      if (s.panel?.kind === 'checkout' || s.panel?.kind === 'receipt') return;
      if (e.code === 'KeyL') return s.setSettings({ language: nextLang(s.lang) });
      if (!s.entered) return;
      const flip = (kind: 'cart' | 'search' | 'map' | 'settings') => { e.preventDefault(); s.open(s.panel?.kind === kind ? null : { kind }); };
      switch (e.code) {
        case 'KeyB': return flip('cart');
        case 'Tab': if (!s.panel) flip('cart'); return;
        case 'KeyF': case 'Slash': return flip('search');
        case 'KeyM': return flip('map');
        case 'KeyH': return flip('settings');
        case 'KeyP': return s.open(s.panel ? null : s.user ? { kind: 'account', tab: 'orders' } : { kind: 'auth' });
      }
      if (s.panel) return;
      const talk = useTalk.getState();
      switch (e.code) {
        case 'KeyC': if (talk.ready && talk.near) { e.preventDefault(); s.open({ kind: 'chat', id: talk.near }); } return;
        case 'KeyV':
          if (talk.call) return talk.call.state === 'in' ? void accept() : hangUp();
          if (talk.ready && talk.near && !talk.muted.includes(talk.near)) void call(talk.near);
          return;
        case 'KeyN': if (talk.call?.state === 'in') hangUp(); return;
        case 'KeyE': return act();
        case 'KeyG': return s.drink();
        case 'KeyR': return undo();
        case 'KeyQ': if (s.focus?.kind === 'product') s.open({ kind: 'product', id: s.focus.id }); return;
        case 'KeyX': return useStore.setState({ route: null });
        case 'KeyT': return s.carry === 'cart' ? useStore.setState({ trolley: !s.trolley }) : undefined;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

export default function App() {
  const { status, loadError, load, entered, settings, lang, panel } = useStore();
  const t = useT();
  useHotkeys();
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  // Во время разговора музыка молчит.
  const talking = useTalk((s) => !!s.call && s.call.state !== 'in');
  useEffect(() => updateMusic(settings, entered && !talking), [settings, entered, talking]);
  // Остатки общие с админкой: подтягиваем свежие раз в минуту и при возврате на вкладку.
  useEffect(() => {
    const sync = () => { const s = useStore.getState(); if (!document.hidden && s.status === 'ready') void s.refreshProducts(); };
    const id = setInterval(sync, 60000);
    document.addEventListener('visibilitychange', sync);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', sync); };
  }, []);

  if (status !== 'ready') {
    return (
      <div className="boot">
        <LangSwitch /><p className="sign-top">Супермаркети</p><h1>Тоҷикистон <em>3D</em></h1>
        {status === 'error' ? <ErrorBox error={loadError} retry={() => void load()} /> : <><div className="spin" /><p>{t('loading')}</p></>}
      </div>
    );
  }
  return (
    <>
      <NoWebgl text={t('noWebgl')}><div className={`world${entered ? '' : ' is-dim'}`}><Store3D /></div></NoWebgl>
      {entered ? <Hud /> : !panel && <Start />}
      <CurrentPanel />
      <CallBar />
      <Toasts />
    </>
  );
}
