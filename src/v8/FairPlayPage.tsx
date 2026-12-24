import { useEffect, useSyncExternalStore } from 'react';
import { useBackLayerOver } from './backStack';
import { closeFairPlay, fairPlayOpen, fairPlayText, openFairPlay, subscribeFairPlay, wantsFairPlay } from './fairPlay';
import './fairplay.css';

/** Fair play rules page (8 Dec 2026). One language at a time. Opens from How to win ("Read all rules ›"), the help desk link /app/?page=fairplay, and the help bot. */
export function FairPlayPage(props: { lang: string; onClose: () => void; onAsk?: () => void }) {
  useBackLayerOver(true, props.onClose);
  const t = fairPlayText(props.lang);
  return (
    <div className="fp-page" id="fairPlayPage" role="dialog" aria-modal="true" aria-label={t.title} lang={props.lang === 'th' ? 'th' : 'en'}>
      <div className="fp-top">
        <button type="button" className="fp-bk" aria-label={t.back} onClick={props.onClose}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg></button>
        <h1>{t.title}</h1>
      </div>
      <p className="fp-sub">{t.sub}</p>
      <ol className="fp-list" id="fpRules">
        {t.rules.map((r, i) => (<li key={r.h}><i>{i + 1}</i><div><h2>{r.h}</h2><p>{r.p}</p></div></li>))}
      </ol>
      <section className="fp-ask" id="fpAsk"><h2>{t.ask.h}</h2><p>{t.ask.p}</p>
        {props.onAsk ? <button type="button" onClick={props.onAsk}>{t.ask.btn}</button> : null}</section>
    </div>
  );
}

/** mounted once in the app: shows the page when opened, and opens by itself for /app/?page=fairplay */
export function FairPlayHost(props: { lang: string; onAsk?: () => void }) {
  const on = useSyncExternalStore(subscribeFairPlay, fairPlayOpen, () => false);
  useEffect(() => { if (wantsFairPlay(window.location.search)) openFairPlay(); }, []);
  if (!on) return null;
  return <FairPlayPage lang={props.lang} onClose={closeFairPlay} onAsk={props.onAsk ? () => { closeFairPlay(); props.onAsk?.(); } : undefined} />;
}
