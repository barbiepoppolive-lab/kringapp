import { rv7Tx } from './rv7Strings';
/**
 * Revamp 7 Dec (founder, 6 Dec): "Who visited your profile" in Me, behind the revamp_7dec switch.
 * A 44 px round gradient button bottom-right (above the tabs) with an eye and a pink count of NEW visitors; hidden with 0 visitors in
 * 7 days. Tap → a sheet that grows from the button: "Visited you this week" (photo, name, "2 visits", Say hi through the app's own
 * hello flow and face gate). Viewers without a face check show as "Someone new" with no photo. Opening the sheet marks them seen.
 * Every call answers null when its RPC is missing (before the migration) → the button simply never shows.
 */
import { useBackLayer } from './backStack';
import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { isMissingRpc } from './revamp7';
import { v5Client } from './v5Live';

/** RPC names (API.md, profile visitors) */
export const PV_RPC = { record: 'kr8_profile_view', list: 'kr8_profile_visitors', seen: 'kr8_profile_visitors_seen' } as const;

export interface PVisitor { id: string | null; name: string; photo: string | null; verified: boolean; visits: number; last_at: string | null; isNew: boolean }
export interface PVisitors { total: number; fresh: number; items: PVisitor[] }

async function rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T | null> {
  try {
    const c = await v5Client();
    const r = await c.rpc(fn, args);
    if (r.error) return null;
    const d = r.data as T;
    if (d && typeof d === 'object' && (d as { on?: unknown }).on === false) return null;
    return d ?? null;
  } catch (e) { void isMissingRpc(e); return null; }
}

/** server answer (any reasonable shape) → visitors; unverified viewers lose name and photo */
export function normVisitors(raw: unknown): PVisitors | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const list = (Array.isArray(raw) ? raw : Array.isArray(o.items) ? o.items : Array.isArray(o.visitors) ? o.visitors : []) as Record<string, unknown>[];
  const items: PVisitor[] = list.map((v) => {
    const verified = v.verified !== false && (v.user_id ?? v.id) != null;   // API v4: unverified viewers come with user_id null
    return {
      id: verified ? String(v.user_id ?? v.id ?? '') || null : null,
      name: verified ? String(v.name ?? v.first_name ?? '') : '',
      photo: verified ? ((v.photo as string) || null) : null,
      verified,
      visits: Math.max(1, Number(v.times ?? v.visits ?? v.views ?? 1) || 1),
      last_at: (v.last_at as string) || (v.at as string) || null,
      isNew: v.new === true || v.is_new === true || v.unseen === true,
    };
  });
  const fresh = typeof o.new_count === 'number' ? o.new_count : typeof o.new === 'number' ? o.new : items.filter((x) => x.isNew).length;
  const total = typeof o.total === 'number' ? o.total : items.length;
  return { total, fresh: Math.max(0, fresh), items };
}

/** once per profile open (never for your own card; the app checks that before calling) */
export const recordProfileView = (user: string) => { void rpc(PV_RPC.record, { p_viewed: user }); };


/** round 6 (founder): a little round character peeking up over the tab bar, big eyes, a blink and a wiggle every ~6 s (still under reduced motion) */
const Peeker = () => (
  <svg className="pv7-pk" viewBox="0 0 52 52" aria-hidden="true">
    <defs>
      <linearGradient id="pv7g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#8f8eff" /><stop offset="1" stopColor="#ff6fb5" /></linearGradient>
      <radialGradient id="pv7s" cx=".35" cy=".25" r=".6"><stop offset="0" stopColor="#fff" stopOpacity=".55" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
    </defs>
    <g className="pv7-head">
      <circle cx="26" cy="30" r="21" fill="url(#pv7g)" />
      <circle cx="26" cy="30" r="21" fill="url(#pv7s)" />
      <path d="M17 11.5c2-3 5-3.5 7-1.5M30 9.5c1.6-2.6 4.6-3 6.4-1" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" opacity=".9" />
      <g className="pv7-eyes">
        <ellipse cx="18.5" cy="27" rx="6.2" ry="7" fill="#fff" /><ellipse cx="33.5" cy="27" rx="6.2" ry="7" fill="#fff" />
        <circle cx="19.6" cy="25.4" r="3.3" fill="#141428" /><circle cx="34.6" cy="25.4" r="3.3" fill="#141428" />
        <circle cx="20.8" cy="24" r="1.1" fill="#fff" /><circle cx="35.8" cy="24" r="1.1" fill="#fff" />
      </g>
      <ellipse cx="11.5" cy="35" rx="3" ry="1.8" fill="#ff9fd0" opacity=".75" /><ellipse cx="40.5" cy="35" rx="3" ry="1.8" fill="#ff9fd0" opacity=".75" />
    </g>
    <g className="pv7-hands" fill="#fff"><ellipse cx="12" cy="47.5" rx="5" ry="3.2" /><ellipse cx="40" cy="47.5" rx="5" ry="3.2" /></g>
  </svg>
);

export function V7Visitors(props: { lang: string; uid: string; onHi: (v: PVisitor) => void; onPerson: (id: string) => void }) {
  const r = rv7Tx(props.lang);   // round 6: six languages
  const t = { btn: r('pvBtn'), h: r('pvH'), visits: (n: number) => (n === 1 ? r('pvVisit1') : r('pvVisits', n)), hi: r('pvHi'), someone: r('pvSomeone'), note: r('pvNote'), close: r('close') };
  const [d, setD] = useState<PVisitors | null>(null);
  const [open, setOpen] = useState(false);
  useBackLayer(open, () => setOpen(false));
  const [wantOpen, setWantOpen] = useState(() => { try { return new URLSearchParams(location.search).get('open') === 'visitors'; } catch { return false; } });
  const load = useCallback(() => { void rpc<unknown>(PV_RPC.list).then((r) => setD(normVisitors(r))); }, []);
  useEffect(() => { load(); const f = () => { if (document.visibilityState === 'visible') load(); }; document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f); }, [load, props.uid]);
  const show = () => {
    if (!d) return;
    setOpen(true);
    if (d.fresh > 0) { void rpc(PV_RPC.seen); setD({ ...d, fresh: 0, items: d.items.map((x) => ({ ...x, isNew: false })) }); }
  };
  // push "3 people checked out your card" opens /app/?tab=me&open=visitors
  useEffect(() => { if (wantOpen && d && d.items.length) { setWantOpen(false); show(); } });   // eslint-disable-line react-hooks/exhaustive-deps
  const btnOn = !!d && d.items.length > 0;
  // Me keeps its text clear of the button and gets room at the end while the button shows (revamp7.css html.pv7-on)
  useEffect(() => { try { document.documentElement.classList.toggle('pv7-on', btnOn); } catch { /* ignore */ } return () => { try { document.documentElement.classList.remove('pv7-on'); } catch { /* ignore */ } }; }, [btnOn]);
  if (!d || d.items.length === 0) return null;
  return (
    <>
      <button type="button" className="pv7-btn" id="meVisitors" aria-label={`${t.btn}${d.fresh ? ` (${d.fresh})` : ''}`} onClick={show}>
        <span className="pv7-clip"><Peeker /></span>{d.fresh > 0 ? <span className="pv7-n">{d.fresh > 9 ? '9+' : d.fresh}</span> : null}
      </button>
      {open ? createPortal(
        <div className="pv7-layer" lang={props.lang}>
          <div className="pv7-shade" onClick={() => setOpen(false)} />
          <div className="pv7-sheet rv7-grow" id="meVisitorsSheet" role="dialog" aria-label={t.h}>
            <h3>{t.h}</h3>
            <div className="pv7-list">
              {d.items.map((v, i) => (
                <div className="pv7-row" key={(v.id || 'x') + i} data-verified={v.verified ? '1' : '0'}>
                  <button type="button" className="pv7-who" disabled={!v.id} onClick={() => { if (v.id) { setOpen(false); props.onPerson(v.id); } }}>
                    <span className={`pv7-av${v.photo ? '' : ' none'}`} style={v.photo ? { backgroundImage: `url('${v.photo}')` } : undefined}>{v.photo ? '' : v.verified ? (v.name || '?').charAt(0).toUpperCase() : '?'}</span>
                    <span className="pv7-nm"><b>{v.verified ? v.name : t.someone}</b><small>{t.visits(v.visits)}</small></span>
                  </button>
                  {v.verified && v.id ? <button type="button" className="pv7-hi" onClick={() => { setOpen(false); props.onHi(v); }}>{t.hi}</button> : null}
                </div>
              ))}
            </div>
            <p className="pv7-note">{t.note}</p>
            <button type="button" className="pv7-x" id="meVisitorsClose" onClick={() => setOpen(false)}>{t.close}</button>
          </div>
        </div>, document.body) : null}
    </>
  );
}
