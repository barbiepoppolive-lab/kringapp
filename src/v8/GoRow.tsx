/**
 * "Going together" (16 Dec 2026, m452). GoRow: one slim row under the Feed's top tabs listing the next events people can go to together
 * (tap = the public event page /go/<slug>, where the member says "I'm going too"). GoJoinRunner: when the event page sent a visitor here
 * (?gojoin=<slug>), finish the join after sign-up and the face check, then go back to the event page. One language at a time; no counts.
 */
import { tx, dateLoc } from './tx';
import { useEffect, useState } from 'react';
import './goRow.css';
import { v5Client } from './v5Live';

type Ev = { slug: string; kind: 'concert' | 'activity'; title_th: string; title_en: string; next_at: string };
const KEY = 'kr_go_intent';
type Intent = { slug: string; lang: string; tags: string[]; women: boolean | null; home: boolean | null; ts: number };   // null = not chosen: the event's default (fix #9)
const readIntent = (): Intent | null => { try { const j = JSON.parse(localStorage.getItem(KEY) || 'null'); return j && /^[a-z0-9-]{3,61}$/.test(j.slug) && Date.now() - (j.ts || 0) < 30 * 60e3 ? j : null; } catch { return null; } };
const clearIntent = () => { try { localStorage.removeItem(KEY); } catch { /* private mode */ } };
const short = (t: string) => t.replace(/\s*\(.*\)\s*$/, '');
const day = (iso: string, th: boolean) => { try { return new Intl.DateTimeFormat((th ? 'th-TH' : dateLoc()), { timeZone: 'Asia/Bangkok', day: 'numeric', month: 'short' }).format(new Date(iso)); } catch { return ''; } };

export function GoRow({ lang }: { lang: string }) {
  const th = lang === 'th';
  const [ev, setEv] = useState<Ev[]>([]);
  useEffect(() => {
    let on = true;
    v5Client().then((c) => c.rpc('kr8_go_upcoming', { p_limit: 20 })).then((r) => { if (on && Array.isArray(r.data)) setEv(r.data as Ev[]); }).catch(() => undefined);
    return () => { on = false; };
  }, []);
  if (!ev.length) return null;
  return (
    <nav className="gorow" id="goRow" aria-label={th ? 'ไปด้วยกัน' : tx('Going together')} lang={th ? 'th' : 'en'}>
      <span className="gorow-l">{th ? 'ไปด้วยกัน' : tx('Going together')}</span>
      <div className="gorow-s">
        {ev.map((e) => (
          <a key={e.slug} className="gorow-c" href={`${th ? '' : '/en'}/go/${e.slug}`}>
            <b>{short(th ? e.title_th : tx(e.title_en))}</b><i>{day(e.next_at, th)}</i>
          </a>
        ))}
      </div>
    </nav>
  );
}

export function GoJoinRunner(p: { live: boolean; uid: string | null; hasCard: boolean; lang: string; unverified: () => boolean; openVerify: () => void; onJoined?: (slug: string) => void }) {
  useEffect(() => {
    try {
      const s = new URLSearchParams(location.search).get('gojoin');
      if (s && /^[a-z0-9-]{3,61}$/.test(s) && !readIntent()) localStorage.setItem(KEY, JSON.stringify({ slug: s, lang: p.lang === 'th' ? 'th' : 'en', tags: [], women: null, home: null, ts: Date.now() }));
    } catch { /* ignore */ }
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!p.live || !p.uid || !p.hasCard) return undefined;
    let n = 0, asked = false, busy = false;
    const id = window.setInterval(async () => {
      if (busy) return;
      const it = readIntent();
      if (!it || ++n > 400) { window.clearInterval(id); return; }
      if (p.unverified()) { if (!asked) { asked = true; p.openVerify(); } return; }
      busy = true;
      try {
        const c = await v5Client();
        // 17 Dec fix #9: a bare ?gojoin link gets the same default as the event page (women-only ON for trip-home groups, OFF for the others)
        let women = it.women, home = it.home;
        if (women === null || women === undefined || home === null || home === undefined) {
          const e = await c.rpc('kr8_go_event', { p_slug: it.slug });
          const trip = !!(e.data && (e.data as { kind?: string }).kind === 'trip_home');
          if (women === null || women === undefined) women = trip;
          if (home === null || home === undefined) home = trip;
        }
        const r = await c.rpc('kr8_go_join', { p_slug: it.slug, p_tags: it.tags, p_women_only: !!women, p_home: !!home });
        if (!r.error) {
          clearIntent();
          // 17 Dec (m458): stay in the app and open the group screen (no dead end on the event page)
          if (p.onJoined) { try { const u = new URL(window.location.href); u.searchParams.delete('gojoin'); window.history.replaceState(null, '', u.pathname + u.search + u.hash); } catch { /* ignore */ } p.onJoined(it.slug); }
          else window.location.assign(`${it.lang === 'th' ? '' : '/en'}/go/${it.slug}?joined=1`);
        }
        else if (!/KR8_NEED_FACE/.test(r.error.message || '')) { clearIntent(); window.location.assign(`${it.lang === 'th' ? '' : '/en'}/go/${it.slug}`); }
      } catch { /* try again on the next tick */ } finally { busy = false; }
    }, 2000);
    return () => window.clearInterval(id);
  }, [p.live, p.uid, p.hasCard]);   // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

type Grp = { slug: string; emoji: string; sect_en: string; sect_th: string; tag_en: string; tag_th: string; waved_today: boolean };
type GPerson = { user_id: string; first_name: string; photo: string | null; verified: boolean };

/** People tab, just below Best Reels: one section per group the member joined ("🏠 Going home to Khon Kaen"), a swipeable row of people with Follow
 *  (same look as "Answered like you"), and a small "👋 Wave" button that sends one hello to the group (max once a day, blocks respected). Joiners only. */
export function GoGroups(p: { lang: string; onPerson: (id: string) => void; onFollow: (id: string) => Promise<boolean>; toast: (m: string) => void; onOpenGroup?: (slug: string) => void }) {
  const th = p.lang === 'th';
  const [gs, setGs] = useState<Grp[]>([]);
  useEffect(() => {
    let on = true;
    v5Client().then((c) => c.rpc('kr8_go_my_groups')).then((r) => { if (on && Array.isArray(r.data)) setGs(r.data as Grp[]); }).catch(() => undefined);
    return () => { on = false; };
  }, []);
  if (!gs.length) return null;
  return <>{gs.map((g) => <GoGroup key={g.slug} g={g} th={th} lang={p.lang} onPerson={p.onPerson} onFollow={p.onFollow} toast={p.toast} onOpenGroup={p.onOpenGroup} />)}</>;
}

function GoGroup(p: { g: Grp; th: boolean; lang: string; onPerson: (id: string) => void; onFollow: (id: string) => Promise<boolean>; toast: (m: string) => void; onOpenGroup?: (slug: string) => void }) {
  const { g, th } = p;
  const [rows, setRows] = useState<GPerson[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [fol, setFol] = useState<Record<string, 'busy' | 'on'>>({});
  const [waved, setWaved] = useState(!!g.waved_today);
  useEffect(() => {
    let on = true;
    v5Client().then((c) => c.rpc('kr8_go_group_people', { p_slug: g.slug, p_limit: 12 })).then((r) => { if (on && Array.isArray(r.data)) setRows(r.data as GPerson[]); if (on) setLoaded(true); }).catch(() => undefined);
    return () => { on = false; };
  }, [g.slug]);
  const wave = async () => {
    if (waved) return;
    setWaved(true);
    try {
      const c = await v5Client();
      const r = await c.rpc('kr8_go_wave', { p_slug: g.slug });
      if (r.error) throw new Error(r.error.message);
      p.toast(th ? 'ส่งคำทักทายถึงกลุ่มแล้ว 👋' : tx('Hello sent to the group 👋'));
    } catch { setWaved(false); p.toast(th ? 'ลองใหม่อีกครั้งนะ' : tx('Couldn’t send. Try again.')); }
  };
  const follow = async (id: string) => {
    if (fol[id]) return;
    setFol((f) => ({ ...f, [id]: 'busy' }));
    const on = await p.onFollow(id).catch(() => false);
    setFol((f) => { const o = { ...f }; if (on) o[id] = 'on'; else delete o[id]; return o; });
  };
  // 16 Dec (founder): a group with 0-1 other people is not shown (near-empty row)
  if (!loaded) return null;
  // 17 Dec (m458): with 0-1 others there is no row, but a slim chip still opens the group screen (first-joiner state)
  if (rows.length < 2) return p.onOpenGroup ? <button type="button" className="gog-chip" id={`gog-${g.slug}`} lang={th ? 'th' : 'en'} onClick={() => p.onOpenGroup?.(g.slug)}>{g.emoji} {th ? g.sect_th : tx(g.sect_en)} <span aria-hidden="true">›</span></button> : null;
  return (
    <section className="al al-people gog" id={`gog-${g.slug}`} aria-label={th ? g.sect_th : tx(g.sect_en)} lang={th ? 'th' : 'en'}>
      <div className="gog-h">
        {p.onOpenGroup ? <h4 className="al-h"><button type="button" className="gog-t" onClick={() => p.onOpenGroup?.(g.slug)}>{g.emoji} {th ? g.sect_th : tx(g.sect_en)} <span aria-hidden="true">›</span></button></h4> : <h4 className="al-h">{g.emoji} {th ? g.sect_th : tx(g.sect_en)}</h4>}
        <button type="button" className="gog-wave" disabled={waved} onClick={() => void wave()}>{waved ? (th ? '👋 ทักแล้ว' : tx('👋 Waved')) : (th ? '👋 ทัก' : tx('👋 Wave'))}</button>
      </div>
      {rows.length ? (
        <div className="al-row">
          {rows.map((r) => {
            const st = fol[r.user_id];
            const ch = (Array.from((r.first_name || '?').trim())[0] || '?').toUpperCase();
            return (
              <div className="al-p" key={r.user_id}>
                <button type="button" className="al-who" onClick={() => p.onPerson(r.user_id)}>
                  {r.photo ? <img className="al-av" src={r.photo} alt="" loading="lazy" decoding="async" /> : <span className="al-av al-ini" aria-hidden="true">{ch}</span>}
                  <span className="al-nm"><b>{r.first_name}</b>{r.verified ? <i className="al-ok" aria-label={tx("verified")}>✓</i> : null}</span>
                </button>
                <button type="button" className={`al-fol${st === 'on' ? ' on' : ''}`} disabled={!!st} aria-pressed={st === 'on'} onClick={() => void follow(r.user_id)}>
                  {st === 'on' ? (th ? 'ติดตามแล้ว' : tx('Following')) : (th ? 'ติดตาม' : tx('Follow'))}
                </button>
              </div>
            );
          })}
        </div>
      ) : <p className="gog-e">{th ? 'คุณเป็นคนแรกในกลุ่ม คนอื่นจะมาทีหลัง' : tx('You’re first in. Others will show up here.')}</p>}
    </section>
  );
}

/** One small tag per member card ("🏠 Khon Kaen · New Year"), only for groups both people joined. Returns {user_id: label}. */
export function useGoTags(ids: string[], lang: string, on: boolean): Record<string, string> {
  const [m, setM] = useState<Record<string, { e: string; en: string; th: string }>>({});
  const key = on ? ids.filter((i) => /^[0-9a-f-]{36}$/.test(i)).slice(0, 60).join(',') : '';
  useEffect(() => {
    if (!key) return undefined;
    let off = false;
    v5Client().then((c) => c.rpc('kr8_go_group_tags', { p_uids: key.split(',') })).then((r) => { if (!off && r.data && typeof r.data === 'object') setM(r.data as typeof m); }).catch(() => undefined);
    return () => { off = true; };
  }, [key]);
  const out: Record<string, string> = {};
  for (const k of Object.keys(m)) out[k] = `${m[k].e} ${lang === 'th' ? m[k].th : tx(m[k].en)}`;
  return out;
}
