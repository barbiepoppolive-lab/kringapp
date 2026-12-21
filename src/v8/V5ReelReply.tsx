/**
 * "Reply to this Reel" sheet (founder 3 Dec, variant C): the Reel card, 4 one-tap stickers, an optional one-line message.
 * One tap on a sticker sends it (with the line, if one was typed); the arrow sends the line with 👋. Every rule is the server's
 * (m285 kr8_reel_hello → kr8_send_hello): one hello per person, 15 new chats a Bangkok day, closed until they reply, blocks.
 */
import { tx } from './tx';
import { useEffect, useRef, useState } from 'react';
import './reelReply.css';
import { rrShortName, rrTx, stickerLabel, STICKERS, type StickerCode } from './reelReply';

export interface ReelReplyTarget { postId: string; name: string; photo: string | null; poster: string | null; caption: string; place: string | null }
export interface ReelReplyInfo { left: number; limit: number; repliesOn: boolean }

const IcSend = () => <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 12h13M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>;
const IcClose = () => <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>;

/** the small Reel card (thumbnail + two lines + the poster's face), used by the sheet and by the poster's review card */
export function RrReelCard(props: { poster: string | null; title: string; sub: string; photo?: string | null; id?: string }) {
  return (
    <div className="rr-card" id={props.id}>
      <span className="rr-thumb" style={props.poster ? { backgroundImage: `url('${props.poster}')` } : undefined}><i aria-hidden="true" /></span>
      <span className="rr-ct"><b>{props.title}</b>{props.sub ? <small>{props.sub}</small> : null}</span>
      {props.photo !== undefined ? <span className="rr-face" style={props.photo ? { backgroundImage: `url('${props.photo}')` } : undefined} aria-hidden="true" /> : null}
    </div>
  );
}

export function ReelReplySheet(props: {
  lang: string; target: ReelReplyTarget; info: ReelReplyInfo | null;
  onClose: () => void;
  /** resolves null when sent, or the line to show under the input */
  onSend: (code: StickerCode, line: string) => Promise<string | null>;
  /** replies off: say hi from the profile instead */
  onProfileHi?: () => void;
}) {
  const { lang, info } = props;
  const target = { ...props.target, name: rrShortName(props.target.name) };
  const T = rrTx(lang);
  const [line, setLine] = useState('');
  const [busy, setBusy] = useState<StickerCode | null>(null);
  const [err, setErr] = useState('');
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') props.onClose(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [props.onClose]);   // eslint-disable-line react-hooks/exhaustive-deps
  const limited = !!info && info.left <= 0;
  const off = !!info && !info.repliesOn;
  const locked = !info || limited || off || busy !== null;
  const send = async (code: StickerCode) => {
    if (locked) return;
    setBusy(code); setErr('');
    const e = await props.onSend(code, line.trim()).catch(() => (lang === 'th' ? 'ส่งไม่สำเร็จ ลองใหม่อีกครั้งนะ' : tx('Couldn’t send. Try again.')));
    setBusy(null);
    if (e) setErr(e);
  };
  const sub = [target.caption, target.place].filter(Boolean).join(' · ');
  const [r1, r2] = T.rule(info ? info.left : 15);
  return (
    <div className="rr-wrap" role="presentation" onClick={(e) => { if (e.target === e.currentTarget) props.onClose(); }}>
      <div className="rr-sheet" id="rrSheet" role="dialog" aria-modal="true" aria-label={T.title} lang={lang === 'th' ? 'th' : 'en'}>
        <span className="rr-grab" aria-hidden="true" />
        <div className="rr-hd">
          <h3>{T.title}</h3>
          <button type="button" className="rr-x" id="rrClose" aria-label={T.close} onClick={props.onClose}><IcClose /></button>
        </div>
        <RrReelCard poster={target.poster} title={T.replyingTo(target.name)} sub={sub} photo={target.photo} id="rrReel" />
        {off ? (
          <div className="rr-note off" id="rrOff">
            <span className="ic" aria-hidden="true">🔕</span>
            <span className="tx"><b>{T.offT(target.name)}</b><small>{T.offS}</small></span>
            {props.onProfileHi ? <button type="button" className="rr-alt" id="rrProfileHi" onClick={props.onProfileHi}>{T.offHi}</button> : null}
          </div>
        ) : limited ? (
          <div className="rr-note" id="rrLimit">
            <span className="ic" aria-hidden="true">⏳</span>
            <span className="tx"><b>{T.limT(info?.limit || 15)}</b><small>{T.limS}</small></span>
          </div>
        ) : <p className="rr-sub">{T.sub}</p>}
        <div className={`rr-stk${locked && busy === null ? ' dim' : ''}`} id="rrStickers" role="group" aria-label={T.title}>
          {STICKERS.map((s) => (
            <button type="button" key={s.code} className={`rr-st${busy === s.code ? ' busy' : ''}`} data-sticker={s.code} disabled={locked}
              aria-busy={busy === s.code} onClick={() => void send(s.code)}>
              <span className="e" aria-hidden="true">{s.emoji}</span><span className="l">{stickerLabel(lang, s.code)}</span>
            </button>
          ))}
        </div>
        {limited || off ? null : (
          <>
            <div className="rr-in">
              <input ref={input} id="rrLine" type="text" maxLength={140} value={line} placeholder={T.add} aria-label={T.add} autoComplete="off" enterKeyHint="send"
                disabled={!info || busy !== null} onChange={(e) => { setLine(e.target.value); if (err) setErr(''); }}
                onKeyDown={(e) => { if (e.key === 'Enter' && line.trim()) void send('hi'); }} />
              <button type="button" className="rr-go" id="rrSend" aria-label={T.send} disabled={locked || !line.trim()} onClick={() => void send('hi')}><IcSend /></button>
            </div>
            {err ? <p className="rr-err" id="rrErr" role="alert">{err}</p> : null}
            <p className="rr-rule" id="rrRule">{r1}<b>{r2}</b></p>
          </>
        )}
      </div>
    </div>
  );
}
