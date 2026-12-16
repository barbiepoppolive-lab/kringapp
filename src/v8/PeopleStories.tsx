/**
 * People stories (16 Dec 2026, founder): round avatars of members with a fresh approved PHOTO post (48 h), newest first, ring on unseen.
 * Tap = full-screen viewer of that member's photos, first name + "Say hi" (the ordinary hello flow). Tap right / swipe left = next, tap left = back.
 * Hidden with fewer than 3 members. Data: kr8_people_stories / kr8_people_story_posts (m456). No counts shown.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { initialAvatar } from './v8Data';
import './peopleStories.css';

export interface StoryMember { author_id: string; name: string; photo: string | null; mine: boolean; n: number; last_id: string; at: string }
interface StoryPost { id: string; photo: string; body: string | null; at: string }
type LFn = (en: string) => string;

const lib = () => import('./v5Live');
async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const c = await (await lib()).v5Client();
  const r = await c.rpc(fn, args);
  if (r.error) throw r.error;
  return r.data as T;
}
export const MIN_STORY_MEMBERS = 3;
export const peopleStories = () => rpc<StoryMember[]>('kr8_people_stories', { p_hours: 48 }).then((r) => (Array.isArray(r) ? r.filter((x) => x && x.author_id && x.name) : []));
const storyPosts = (id: string) => rpc<StoryPost[]>('kr8_people_story_posts', { p_author: id, p_hours: 48 }).then((r) => (Array.isArray(r) ? r.filter((x) => x && x.photo) : []));

const SEEN_KEY = 'kr8_pstory_seen';
function readSeen(): Record<string, string> { try { return JSON.parse(localStorage.getItem(SEEN_KEY) || '{}') || {}; } catch { return {}; } }
function markSeen(m: StoryMember) {
  try { const s = readSeen(); s[m.author_id] = m.last_id; const k = Object.keys(s); if (k.length > 200) delete s[k[0]]; localStorage.setItem(SEEN_KEY, JSON.stringify(s)); } catch { /* private mode: ring stays */ }
}

export function PeopleStoriesRow(p: { L: LFn; items: StoryMember[]; onSayHi: (m: StoryMember, photo: string | null) => void }) {
  const [seen, setSeen] = useState<Record<string, string>>(readSeen);
  const [open, setOpen] = useState<number | null>(null);
  if (p.items.length < MIN_STORY_MEMBERS) return null;
  const order = p.items.map((m, i) => ({ m, i })).sort((a, b) => Number(seen[a.m.author_id] === a.m.last_id) - Number(seen[b.m.author_id] === b.m.last_id) || a.i - b.i).map((x) => x.m);
  return (
    <>
      <div className="pst" id="pplStories" role="group" aria-label={p.L("Stories")}>
        {order.map((m, i) => (
          <button type="button" key={m.author_id} className={`pst-b${seen[m.author_id] === m.last_id ? ' seen' : ''}`} data-id={m.author_id}
            aria-label={`${m.mine ? p.L('You') : m.name}`} onClick={() => setOpen(i)}>
            <span className="pst-ring"><span className="pst-img" style={{ backgroundImage: `url("${m.photo || initialAvatar(m.name)}")` }} /></span>
            <span className="pst-n">{m.mine ? p.L('You') : m.name}</span>
          </button>
        ))}
      </div>
      {open !== null ? (
        <StoryViewer L={p.L} items={order} start={open} onClose={() => { setOpen(null); setSeen(readSeen()); }}
          onSayHi={(m, ph) => { setOpen(null); setSeen(readSeen()); p.onSayHi(m, ph); }} />
      ) : null}
    </>
  );
}

function StoryViewer(p: { L: LFn; items: StoryMember[]; start: number; onClose: () => void; onSayHi: (m: StoryMember, photo: string | null) => void }) {
  const [mi, setMi] = useState(p.start);
  const [pi, setPi] = useState(0);
  const [cache, setCache] = useState<Record<string, StoryPost[] | 'err'>>({});
  const asked = useRef<Set<string>>(new Set());
  const touch = useRef<{ x: number; y: number } | null>(null);
  const m = p.items[mi];
  const ensure = useCallback((x?: StoryMember) => {
    if (!x || asked.current.has(x.author_id)) return;
    asked.current.add(x.author_id);
    storyPosts(x.author_id).then((r) => setCache((c) => ({ ...c, [x.author_id]: r }))).catch(() => setCache((c) => ({ ...c, [x.author_id]: 'err' })));
  }, []);
  useEffect(() => { ensure(p.items[mi]); ensure(p.items[mi + 1]); }, [mi, p.items, ensure]);
  const posts = cache[m.author_id];
  const list = Array.isArray(posts) ? posts : [];
  useEffect(() => { if (m) markSeen(m); }, [m]);
  const nextMember = useCallback(() => { if (mi + 1 >= p.items.length) p.onClose(); else { setMi(mi + 1); setPi(0); } }, [mi, p]);
  const prevMember = () => { if (mi > 0) { setMi(mi - 1); setPi(0); } else setPi(0); };
  const next = () => { if (pi + 1 < list.length) setPi(pi + 1); else nextMember(); };
  const prev = () => { if (pi > 0) setPi(pi - 1); else prevMember(); };
  useEffect(() => { if (posts === 'err' || (Array.isArray(posts) && !posts.length)) { const t = setTimeout(nextMember, 600); return () => clearTimeout(t); } return undefined; }, [posts, nextMember]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') p.onClose(); else if (e.key === 'ArrowRight') next(); else if (e.key === 'ArrowLeft') prev(); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  });
  const cur = list[pi];
  return (
    <div className="pst-v" id="pplStoryViewer" role="dialog" aria-modal="true" aria-label={m.name}
      onTouchStart={(e) => { const t = e.touches[0]; touch.current = { x: t.clientX, y: t.clientY }; }}
      onTouchEnd={(e) => { const s = touch.current; touch.current = null; if (!s) return; const t = e.changedTouches[0]; const dx = t.clientX - s.x; const dy = t.clientY - s.y;
        if (dy > 90 && Math.abs(dy) > Math.abs(dx)) p.onClose(); else if (dx < -50) nextMember(); else if (dx > 50) prevMember(); }}>
      <div className="pst-bars" aria-hidden="true">{(list.length ? list : [null]).map((_, i) => <i key={i} className={i < pi ? 'done' : i === pi ? 'on' : ''} />)}</div>
      <div className="pst-top">
        <span className="pst-av" style={{ backgroundImage: `url("${m.photo || initialAvatar(m.name)}")` }} />
        <b>{m.mine ? p.L('You') : m.name}</b>
        <button type="button" className="pst-x" aria-label={p.L('Close')} onClick={p.onClose}>✕</button>
      </div>
      <div className="pst-stage">{cur ? <img src={cur.photo} alt="" draggable={false} /> : <span className="pst-load" aria-hidden="true" />}</div>
      <button type="button" className="pst-tap l" aria-label={p.L('Back')} onClick={prev} />
      <button type="button" className="pst-tap r" aria-label={p.L('Next')} onClick={next} />
      {cur?.body ? <p className="pst-cap">{cur.body}</p> : null}
      {!m.mine ? <button type="button" className="pst-hi" id="pplStoryHi" onClick={() => p.onSayHi(m, null)}>{p.L('Say hi')}</button> : null}
    </div>
  );
}
