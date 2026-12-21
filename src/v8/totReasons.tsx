/**
 * 24 Nov: two things the database already had (m204 + m205) but the This-or-That card never showed.
 *
 * (1) One-tap reasons. After the vote, the three preset reasons for the side the member picked — one tap, never typing
 *     (typing is what killed the roast card). Then today's top reason with that person's name, photo and its upvotes,
 *     and one tap to agree. Tapping a different chip just replaces your own reason, until someone upvotes it.
 * (2) The guess streak. A small flame row with the last settled days as dots.
 *
 * Both sit UNDER the pair (passed to TotHero as `after`, outside `.toth-hero`), so they stay on screen when the hero
 * folds into its slim strip 2 s after the vote. One language at a time: every line reads `th` or `en`, never both.
 */
import { tx as tx8 } from './tx';
import { useEffect, useRef, useState } from 'react';
import { PenIcon } from './totSides';
import { fmt, REASON_MAX, type ReasonPreset, type TaskTx, type VoteReason, type VoteStreak } from './v5Tasks';

const DOTS = 7;

export function TotReasons(p: {
  th: boolean; tx: TaskTx; presets: ReasonPreset[]; mineKey: string | null; mineOwn: boolean; top: VoteReason | null;
  mine: VoteReason | null;
  busy: string | null; upBusy: boolean; onPick: (k: string) => void; onUp: (id: string) => void;
  onText: (t: string) => Promise<string | null>;
  /** 13 Dec: the side columns (TotSides) already show the reasons with their Agree button → only the Why? chips here */
  rowsOff?: boolean;
}) {
  const { tx, top } = p;
  // the top reason, then the member's own underneath when someone else holds the top spot
  const rows = p.rowsOff ? [] : [top, p.mine && p.mine.id !== top?.id ? p.mine : null].filter((r): r is VoteReason => !!r);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const box = useRef<HTMLInputElement | null>(null);
  useEffect(() => { if (open) box.current?.focus(); }, [open]);
  // trimmed, because the server trims too — a box of spaces must not look sendable
  const body = text.trim();
  const send = async () => {
    if (sending || body.length < 2) return;
    setSending(true); setErr(null);
    const e = await p.onText(body);
    setSending(false);
    if (e) { setErr(e); return; }
    setText(''); setOpen(false);
  };
  // no presets written for today's pair and nothing said yet → show nothing at all rather than an empty heading
  if (!p.presets.length && (!top || p.rowsOff)) return null;
  return (
    <div className="toth-rsn">
      {p.presets.length ? (
        <>
          {/* 4 Dec (founder): one swipeable line, not three stacked pills. Small muted "Why?" first, then the reasons as small
              chips (long ones end in "…", the picked one shows in full), then a compact ✏️ chip that opens the own-words box. */}
          <div className="tor-row">
            <span className="tor-lab">{p.th ? 'ทำไม?' : tx8('Why?')}</span>
            <div className="tor-chips" role="group" aria-label={tx.whyQ}>
              {p.presets.map((r) => {
                const on = p.mineKey === r.k;
                const label = p.th ? r.th : tx8(r.en);
                return (
                  <button type="button" key={r.k} className={`tor-chip${on ? ' on' : ''}`} aria-pressed={on} title={label}
                    disabled={!!p.busy} onClick={(e) => { (e.currentTarget as HTMLElement).scrollIntoView?.({ block: 'nearest', inline: 'nearest', behavior: 'smooth' }); p.onPick(r.k); }}>
                    <span className="tor-ct">{label}</span>{on ? <i aria-hidden="true">✓</i> : null}
                  </button>
                );
              })}
              {/* 24 Nov (founder): own words too. Last chip, after the presets — one tap is still the easy path. */}
              <button type="button" className={`tor-chip own${p.mineOwn ? ' on' : ''}`} aria-pressed={open || p.mineOwn} aria-label={tx.ownWords} title={tx.ownWords}
                aria-expanded={open} disabled={!!p.busy} onClick={() => { setErr(null); setOpen((o) => !o); }}>
                <PenIcon />{p.mineOwn ? <i aria-hidden="true">✓</i> : null}
              </button>
            </div>
          </div>
          {open ? (
            <div className="tor-own">
              <input ref={box} type="text" className="tor-in" value={text} maxLength={REASON_MAX}
                placeholder={tx.ownPh} aria-label={tx.ownWords} enterKeyHint="send" disabled={sending}
                onChange={(e) => { setText(e.target.value); if (err) setErr(null); }}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void send(); } }} />
              <button type="button" className="tor-send" disabled={sending || body.length < 2} onClick={() => void send()}>{tx.ownSend}</button>
            </div>
          ) : null}
          {open && err ? <span className="tor-err">{err}</span> : null}
        </>
      ) : null}
      {/* 24 Nov audit: only reasons[0] used to render, so the member's own words vanished the moment anyone overtook
          them — while the chip still showed a ✓. Their own line always shows, under the top one when both exist. */}
      {rows.map((r) => (
        <div className="tor-top" key={r.id}>
          <span className="tor-av" style={r.photo ? { backgroundImage: `url('${r.photo}')` } : undefined} aria-hidden="true">
            {r.photo ? '' : (r.name || '?').slice(0, 1).toUpperCase()}
          </span>
          <span className="tor-tx">
            <small>{r.mine ? tx.myReason : (r.name || tx.topReason)}</small>
            <b>{p.th ? r.th : tx8(r.en)}</b>
          </span>
          {r.mine ? (
            // you cannot agree with yourself (the server refuses it) — the count still shows
            <span className="tor-ups">▲ {r.ups}</span>
          ) : (
            // the word matters: a bare "▲ 12" looked identical to the count above and nobody knew it could be tapped
            <button type="button" className={`tor-up${r.upvoted ? ' on' : ''}`} aria-label={tx.agree}
              disabled={r.upvoted || p.upBusy} onClick={() => p.onUp(r.id)}>▲ {r.ups}<em>{tx.agree}</em></button>
          )}
        </div>
      ))}
    </div>
  );
}

/** a member's own guessed days needed before the "right N of M days" line shows */
export const OWN_MIN = 3;
export function TotStreak({ tx, s }: { tx: TaskTx; s: VoteStreak }) {
  // first-ever vote: no finished day has been counted yet, so there is no run and no week to draw
  if (!s || s.days <= 0) return <div className="tor-stk"><span className="tor-fire" aria-hidden="true">🔥</span><span className="tor-sl">{tx.streakNew}</span></div>;
  // 8 Dec (audit: "guessed right 0 of 18 days" on a first day): s.days / s.hits count every day since the question began, not the member's own.
  // Her own days are the ones in the week strip she voted on; below 3 of them the failure line stays hidden and the week strip with it.
  const mineDays = (s.last || []).filter((d) => d.mine);
  const ownDays = mineDays.length, ownHits = mineDays.filter((d) => d.hit).length;
  if (s.current < 1 && ownDays < OWN_MIN) return <div className="tor-stk"><span className="tor-fire" aria-hidden="true">🔥</span><span className="tor-sl">{tx.streakNew}</span></div>;
  const line = s.current >= 2 ? fmt(tx.streakRun, s.current)
    : s.current === 1 ? tx.streakOne
    : fmt(tx.streakSome, ownHits, ownDays);
  const days = [...(s.last || [])].reverse();                      // server sends newest first; read left → right
  const pad = Math.max(0, DOTS - days.length);                     // fewer than 7 counted days is normal early on
  return (
    <div className="tor-stk">
      <span className="tor-fire" aria-hidden="true">🔥</span>
      <span className="tor-sl">{line}</span>
      <span className="tor-dots" aria-hidden="true">
        {Array.from({ length: pad }, (_, i) => <i key={`p${i}`} />)}
        {days.map((d, i) => <i key={d.day || i} className={d.hit ? 'hit' : d.mine ? 'miss' : ''} />)}
      </span>
    </div>
  );
}
