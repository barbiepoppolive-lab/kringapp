/**
 * People stories (16 Dec 2026, founder). One row of round bubbles, never empty-looking:
 *   1. up to 3 Go-together GROUP bubbles first (event background, small group icon ring) -> full-screen group card: hook, countdown, faces (joiners only), "Join the group"
 *   2. members with a photo post (7 d) -> photo viewer + "Say hi"
 *   3. members with an approved Reel (14 d), the Reel poster as the bubble -> plays in the Reels player
 *   4. recently joined verified members ("New on Kring"), their card photo -> viewer + "Say hi"
 * One bubble per member. Hidden only when fewer than 3 bubbles in total. Data: m457 RPCs. No counts shown.
 */
import { useBackLayerOver } from './backStack';
import { tx } from './tx';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { initialAvatar } from './v8Data';
import { usePosters } from './V5Go';
import { goWhen } from './goWhen';
import './peopleStories.css';
import { takeTodayCard, TodayBubble, TodayCard } from './PlanToday';
import { photoSrc, type PlanDraft, type TodayList } from './planTodayLogic';
import { TODAY_BUBBLE_IMG } from './PlanToday';

export interface StoryMember { k: 'photo' | 'reel' | 'new'; author_id: string; name: string; photo: string | null; mine: boolean; n: number; last_id: string; at: string;
  id?: string; poster_path?: string; video_path?: string; body?: string | null; likes?: number; liked?: boolean; saved?: boolean }
export interface StoryFace { user_id: string; first_name: string; photo: string | null }
export interface StoryGroup { slug: string; kind: string; emoji: string; tag_en: string; tag_th: string; title_en: string; title_th: string; venue_en: string | null; venue_th: string | null;
  note_en: string | null; note_th: string | null; next_at: string; date_only?: boolean; joined: boolean; faces: StoryFace[]; peek?: StoryFace[]; photo?: string | null }
interface StoryPost { id: string; photo: string; body: string | null; at: string }
type LFn = (en: string) => string;

const lib = () => import('./v5Live');
async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const c = await (await lib()).v5Client();
  const r = await c.rpc(fn, args);
  if (r.error) throw r.error;
  return r.data as T;
}
export const MIN_STORY_BUBBLES = 3;
export const peopleStories = () => rpc<StoryMember[]>('kr8_people_stories', { p_hours: 168 }).then((r) => (Array.isArray(r) ? r.filter((x) => x && x.author_id && x.name) : []));
export const peopleStoryGroups = () => rpc<StoryGroup[]>('kr8_people_story_groups', {}).then((r) => (Array.isArray(r) ? r.filter((x) => x && x.slug) : []));
const storyPosts = (m: StoryMember) => rpc<StoryPost[]>('kr8_people_story_posts', { p_author: m.author_id, p_hours: 168, p_kind: m.k === 'new' ? 'new' : 'photo' }).then((r) => (Array.isArray(r) ? r.filter((x) => x && x.photo) : []));

// each event's own Go-together page background (site root /assets/go/bg/), by slug; kind as the fallback
const BG_SLUG: Record<string, string> = { 'lumpini-evening-run': 'run', 'muay-thai-dropin': 'muay', 'cafe-cowork-thonglor': 'cafe', 'floating-market-saturday': 'float' };
const BG_KIND: Record<string, string> = { concert: 'concert', trip_home: 'home', activity: 'run' };
const sceneOf = (g: StoryGroup) => (g.kind === 'plan' && g.photo ? photoSrc(g.photo) : `/assets/go/bg/go-${BG_SLUG[g.slug] || BG_KIND[g.kind] || (g.kind === 'plan' ? 'run' : 'home')}-m.webp`);
const gKey = (g: StoryGroup) => `g:${g.slug}`;
const mKey = (m: StoryMember) => m.author_id;
const lastOf = (m: StoryMember) => m.last_id;

const SEEN_KEY = 'kr8_pstory_seen';
function readSeen(): Record<string, string> { try { return JSON.parse(localStorage.getItem(SEEN_KEY) || '{}') || {}; } catch { return {}; } }
function markSeen(key: string, val: string) {
  try { const s = readSeen(); s[key] = val; const k = Object.keys(s); if (k.length > 200) delete s[k[0]]; localStorage.setItem(SEEN_KEY, JSON.stringify(s)); } catch { /* private mode: ring stays */ }
}

type Slide = { t: 'g'; g: StoryGroup } | { t: 'm'; m: StoryMember };

export function PeopleStoriesRow(p: { L: LFn; lang: string; items: StoryMember[]; groups: StoryGroup[]; onSayHi: (m: StoryMember) => void; onReel: (m: StoryMember) => void; onOpenGroup?: (slug: string, fresh: boolean) => void;
  onGroupChanged: () => void; needFace: () => boolean; openVerify: () => void;
  /** m461 (17 Dec): "Today near you" first bubble (Kaew, ☀️) -> 3 picks + "Got your own plan tonight?" */
  today?: TodayList | null; onMakePlan?: (d: PlanDraft | null) => void; toast?: (t: string) => void;
  /** 23 Dec: a signed-out guest: Today shows on its own, even with no picks */ guest?: boolean }) {
  const th = p.lang === 'th';
  const [seen, setSeen] = useState<Record<string, string>>(readSeen);
  const [open, setOpen] = useState<number | null>(null);
  const [todayOpen, setTodayOpen] = useState(false); const [todayStart, setTodayStart] = useState<'today' | 'tools'>('today');
  const posters = usePosters(p.items.filter((x) => x.k === 'reel' && x.poster_path).map((x) => x.poster_path as string));
  const hasToday = !!(p.today && (p.today.picks.length || p.guest) && p.onMakePlan);
  useEffect(() => {
    if (!hasToday) return undefined;
    const on = () => { const w = takeTodayCard(); if (w) { setTodayStart(w); setTodayOpen(true); } };
    on(); window.addEventListener('kr8:today', on); return () => window.removeEventListener('kr8:today', on);
  }, [hasToday]);
  const todayCard = todayOpen && hasToday ? (
        <TodayCard th={th} start={todayStart} data={p.today!} onClose={() => setTodayOpen(false)} onMakePlan={(d) => { setTodayOpen(false); p.onMakePlan?.(d); }}
          onOpenGroup={(s, f) => { setTodayOpen(false); p.onOpenGroup?.(s, f); }} needFace={p.needFace} openVerify={p.openVerify} onChanged={p.onGroupChanged}
          toast={(t) => p.toast?.(t)} />
      ) : null;
  if (!(p.guest && hasToday) && p.items.length + p.groups.length + (hasToday ? 1 : 0) < MIN_STORY_BUBBLES) return todayCard;   // the Soi street's signs open it even while the row is hidden
  const isSeenM = (m: StoryMember) => seen[mKey(m)] === lastOf(m);
  const bubbles: Slide[] = [...p.groups.map((g) => ({ t: 'g', g }) as Slide),
    ...p.items.map((m) => ({ t: 'm', m }) as Slide)];
  // viewer plays groups, photo and new-member slides in the bubble order; a Reel bubble opens the Reels player instead
  const viewable = bubbles.filter((s) => s.t === 'g' || (s as { m: StoryMember }).m.k !== 'reel');
  const tap = (s: Slide) => {
    // 17 Dec (founder): a joined group's bubble opens the group screen straight away (not-joined: the story card with blurred faces + Join)
    if (s.t === 'g' && s.g.joined && p.onOpenGroup) { markSeen(gKey(s.g), s.g.next_at); setSeen(readSeen()); p.onOpenGroup(s.g.slug, false); return; }
    if (s.t === 'm' && s.m.k === 'reel') { markSeen(mKey(s.m), lastOf(s.m)); setSeen(readSeen()); p.onReel(s.m); return; }
    setOpen(viewable.indexOf(s));
  };
  return (
    <>
      <div className="pst" id="pplStories" role="group" aria-label={p.L('Stories')}>
        {hasToday ? <TodayBubble th={th} seen={seen['today'] === p.today!.day} onOpen={() => { markSeen('today', p.today!.day); setSeen(readSeen()); setTodayStart('today'); setTodayOpen(true); }} /> : null}
        {bubbles.map((s) => s.t === 'g' ? (
          <button type="button" key={gKey(s.g)} className={`pst-b grp${seen[gKey(s.g)] === s.g.next_at ? ' seen' : ''}`} data-slug={s.g.slug} aria-label={th ? s.g.tag_th : tx(s.g.tag_en)} onClick={() => tap(s)}>
            <span className="pst-ring"><span className="pst-img" style={{ backgroundImage: `url("${sceneOf(s.g)}")` }} /><span className="pst-gi" aria-hidden="true">{s.g.emoji || '👥'}</span></span>
            <span className="pst-n">{s.g.joined ? (th ? 'ไปด้วย ✓' : tx('Joined ✓')) : (th ? s.g.tag_th : tx(s.g.tag_en))}</span>
          </button>
        ) : (
          <button type="button" key={mKey(s.m)} className={tx("pst-b{0}", isSeenM(s.m) ? ' seen' : '')} data-id={s.m.author_id} data-k={s.m.k} aria-label={s.m.mine ? p.L('You') : s.m.name} onClick={() => tap(s)}>
            <span className="pst-ring"><span className="pst-img" style={{ backgroundImage: `url("${(s.m.k === 'reel' && posters[s.m.poster_path || '']) || s.m.photo || initialAvatar(s.m.name)}")` }} /></span>
            <span className="pst-n">{s.m.mine ? p.L('You') : s.m.name}</span>
          </button>
        ))}
      </div>
      {todayCard}
      {open !== null && open >= 0 ? (
        <StoryViewer L={p.L} th={th} slides={viewable} start={open} onOpenGroup={p.onOpenGroup ? (s, f) => { setOpen(null); setSeen(readSeen()); p.onOpenGroup?.(s, f); } : undefined} needFace={p.needFace} openVerify={p.openVerify} onGroupChanged={p.onGroupChanged}
          onClose={() => { setOpen(null); setSeen(readSeen()); }}
          onSayHi={(m) => { setOpen(null); setSeen(readSeen()); p.onSayHi(m); }} />
      ) : null}
    </>
  );
}

/** ?today=1 | ?today=tools, read once when the app loads (before anything rewrites the address) */
let todayLink: 'today' | 'tools' | null = (() => { try { const v = new URLSearchParams(location.search).get('today') || (/^\/app\/(today|tools)\/?$/.exec(location.pathname) || [])[1]; return v === 'tools' ? 'tools' : v ? 'today' : null; } catch { return null; } })();
const dropTodayParam = () => { try { const u = new URL(location.href); u.searchParams.delete('today'); history.replaceState(history.state, '', u.pathname + u.search + u.hash); } catch { /* ignore */ } };

/**
 * 18 Dec (founder: "I don't see that group feature"): the same Today (parrot) bubble + up to 3 Go-together group bubbles also lead the
 * Feed's "New in Bangkok" story row, so the feature shows where a member lands (Feed), not only on People. Same taps as on People:
 * Today -> Today card; joined group -> group screen; other group -> the group story card with Join. Pop-ups go to the app root
 * (the Feed row is its own stacking layer).
 */
export function FeedStoryLead(p: { L: LFn; lang: string; groups: StoryGroup[]; onOpenGroup?: (slug: string, fresh: boolean) => void;
  onGroupChanged: () => void; needFace: () => boolean; openVerify: () => void; today?: TodayList | null; onMakePlan?: (d: PlanDraft | null) => void; toast?: (t: string) => void;
  /** 23 Dec: a signed-out guest: Today shows on its own, even with no picks */ guest?: boolean }) {
  const th = p.lang === 'th';
  const [seen, setSeen] = useState<Record<string, string>>(readSeen);
  const [open, setOpen] = useState<number | null>(null);
  const [todayOpen, setTodayOpen] = useState(false);
  const hasToday = !!(p.today && (p.today.picks.length || p.guest) && p.onMakePlan);
  // 23 Dec: kringapp.com/app/today and /app/tools land on /app/?today=1 | ?today=tools; the page opens once, as soon as today's list is here
  const [start] = useState<'today' | 'tools' | null>(() => todayLink);
  useEffect(() => { if (!hasToday || !todayLink || p.guest) return; todayLink = null;   /* a guest's /app/today page is opened by the app itself */ dropTodayParam(); setTodayOpen(true); }, [hasToday]);
  const groups = p.groups.slice(0, 3);
  if (!hasToday && !groups.length) return null;
  const slides: Slide[] = groups.map((g) => ({ t: 'g', g }) as Slide);
  const host = (typeof document !== 'undefined' && document.querySelector('.v8-app-root')) || null;
  const port = (el: JSX.Element) => (host ? createPortal(el, host) : el);
  const tapG = (g: StoryGroup, i: number) => {
    if (g.joined && p.onOpenGroup) { markSeen(gKey(g), g.next_at); setSeen(readSeen()); p.onOpenGroup(g.slug, false); return; }
    setOpen(i);
  };
  return (
    <>
      {hasToday ? (
        <button type="button" role="listitem" className={`nf-t fst-today${seen['today'] === p.today!.day ? ' seen' : ''}`} id="feedTodayBubble"
          aria-label={th ? 'วันนี้ใกล้คุณ' : tx('Today near you')} onClick={() => { markSeen('today', p.today!.day); setSeen(readSeen()); setTodayOpen(true); }}>
          <span className="nf-ring fst-ring"><span className="nf-img" style={{ backgroundImage: `url("${TODAY_BUBBLE_IMG()}")` }} /><span className="pst-gi" aria-hidden="true">☀️</span></span>
          <span className="nf-n">{th ? 'วันนี้' : tx('Today')}</span>
        </button>
      ) : null}
      {groups.map((g, i) => (
        <button type="button" role="listitem" key={gKey(g)} className={`nf-t fst-grp${seen[gKey(g)] === g.next_at ? ' seen' : ''}`} data-slug={g.slug}
          aria-label={th ? g.tag_th : tx(g.tag_en)} onClick={() => tapG(g, i)}>
          <span className="nf-ring fst-ring"><span className="nf-img" style={{ backgroundImage: `url("${sceneOf(g)}")` }} /><span className="pst-gi" aria-hidden="true">{g.emoji || '👥'}</span></span>
          <span className="nf-n">{g.joined ? (th ? 'ไปด้วย ✓' : tx('Joined ✓')) : (th ? g.tag_th : tx(g.tag_en))}</span>
        </button>
      ))}
      {todayOpen && hasToday ? port(
        <TodayCard th={th} start={start || undefined} data={p.today!} onClose={() => setTodayOpen(false)} onMakePlan={(d) => { setTodayOpen(false); p.onMakePlan?.(d); }}
          onOpenGroup={(s, f) => { setTodayOpen(false); p.onOpenGroup?.(s, f); }} needFace={p.needFace} openVerify={p.openVerify} onChanged={p.onGroupChanged}
          toast={(t) => p.toast?.(t)} />,
      ) : null}
      {open !== null && open >= 0 && slides[open] ? port(
        <StoryViewer L={p.L} th={th} slides={slides} start={open} onOpenGroup={p.onOpenGroup ? (s, f) => { setOpen(null); setSeen(readSeen()); p.onOpenGroup?.(s, f); } : undefined}
          needFace={p.needFace} openVerify={p.openVerify} onGroupChanged={p.onGroupChanged}
          onClose={() => { setOpen(null); setSeen(readSeen()); }} onSayHi={() => { setOpen(null); }} />,
      ) : null}
    </>
  );
}

function StoryViewer(p: { L: LFn; th: boolean; slides: Slide[]; start: number; onOpenGroup?: (slug: string, fresh: boolean) => void; needFace: () => boolean; openVerify: () => void; onGroupChanged: () => void; onClose: () => void; onSayHi: (m: StoryMember) => void }) {
  useBackLayerOver(true, p.onClose);
  const [si, setSi] = useState(p.start);
  const [pi, setPi] = useState(0);
  const [cache, setCache] = useState<Record<string, StoryPost[] | 'err'>>({});
  const [joined, setJoined] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const asked = useRef<Set<string>>(new Set());
  const touch = useRef<{ x: number; y: number } | null>(null);
  const s = p.slides[si];
  const ensure = useCallback((x?: Slide) => {
    if (!x || x.t !== 'm' || asked.current.has(x.m.author_id)) return;
    asked.current.add(x.m.author_id);
    storyPosts(x.m).then((r) => setCache((c) => ({ ...c, [x.m.author_id]: r }))).catch(() => setCache((c) => ({ ...c, [x.m.author_id]: 'err' })));
  }, []);
  useEffect(() => { ensure(p.slides[si]); ensure(p.slides[si + 1]); }, [si, p.slides, ensure]);
  useEffect(() => { if (s.t === 'g') markSeen(gKey(s.g), s.g.next_at); else markSeen(mKey(s.m), lastOf(s.m)); }, [s]);
  const posts = s.t === 'm' ? cache[s.m.author_id] : undefined;
  const list = Array.isArray(posts) ? posts : [];
  const nextSlide = useCallback(() => { if (si + 1 >= p.slides.length) p.onClose(); else { setSi(si + 1); setPi(0); } }, [si, p]);
  const prevSlide = () => { if (si > 0) { setSi(si - 1); setPi(0); } else setPi(0); };
  const next = () => { if (s.t === 'm' && pi + 1 < list.length) setPi(pi + 1); else nextSlide(); };
  const prev = () => { if (pi > 0) setPi(pi - 1); else prevSlide(); };
  useEffect(() => { if (s.t === 'm' && (posts === 'err' || (Array.isArray(posts) && !posts.length))) { const t = setTimeout(nextSlide, 600); return () => clearTimeout(t); } return undefined; }, [posts, s, nextSlide]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') p.onClose(); else if (e.key === 'ArrowRight') next(); else if (e.key === 'ArrowLeft') prev(); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  });
  const join = async (g: StoryGroup) => {
    if (busy) return;
    if (p.needFace()) { p.onClose(); p.openVerify(); return; }
    setBusy(true);
    try {
      // 17 Dec fix #9: same default as the event page: women-only ON for trip-home groups, OFF for the others
      await rpc('kr8_go_join', { p_slug: g.slug, p_tags: [], p_women_only: g.kind === 'trip_home', p_home: g.kind === 'trip_home' });
      setJoined((j) => ({ ...j, [g.slug]: true })); p.onGroupChanged();
      if (p.onOpenGroup) p.onOpenGroup(g.slug, true);
    } catch (e) { if (/KR8_NEED_FACE/.test(String((e as { message?: string })?.message || ''))) { p.onClose(); p.openVerify(); } } finally { setBusy(false); }
  };
  const total = s.t === 'm' ? Math.max(list.length, 1) : 1;
  const name = s.t === 'g' ? (p.th ? s.g.tag_th : tx(s.g.tag_en)) : s.m.mine ? p.L('You') : s.m.name;
  const cur = s.t === 'm' ? list[pi] : undefined;
  return (
    <div className="pst-v" id="pplStoryViewer" role="dialog" aria-modal="true" aria-label={name}
      onTouchStart={(e) => { const t = e.touches[0]; touch.current = { x: t.clientX, y: t.clientY }; }}
      onTouchEnd={(e) => { const st = touch.current; touch.current = null; if (!st) return; const t = e.changedTouches[0]; const dx = t.clientX - st.x; const dy = t.clientY - st.y;
        if (dy > 90 && Math.abs(dy) > Math.abs(dx)) p.onClose(); else if (dx < -50) nextSlide(); else if (dx > 50) prevSlide(); }}>
      <div className="pst-bars" aria-hidden="true">{Array.from({ length: total }, (_, i) => <i key={i} className={i < pi ? 'done' : i === pi ? 'on' : ''} />)}</div>
      <div className="pst-top">
        {s.t === 'g' ? <span className="pst-av gi" aria-hidden="true">{s.g.emoji || '👥'}</span>
          : <span className="pst-av" style={{ backgroundImage: `url("${s.m.photo || initialAvatar(s.m.name)}")` }} />}
        <b>{name}{s.t === 'm' && s.m.k === 'new' ? <small>{p.th ? 'มาใหม่ที่ กริ๊ง!' : tx('New on Kring')}</small> : null}</b>
        <button type="button" className="pst-x" aria-label={p.L('Close')} onClick={p.onClose}>✕</button>
      </div>
      {s.t === 'g' ? (() => {
        const g = s.g; const isIn = g.joined || joined[g.slug];
        return (
          <div className="pst-g" id="pplGroupCard" style={{ backgroundImage: `linear-gradient(180deg, rgba(8,7,14,.15) 0%, rgba(8,7,14,.85) 100%), url("${sceneOf(g)}")` }}>
            <div className="pst-gem" aria-hidden="true">{g.emoji || '👥'}</div>
            <h2>{p.th ? g.title_th : tx(g.title_en)}</h2>
            <p className="pst-gm">{goWhen(p.th, g.next_at, !!g.date_only)}{(p.th ? g.venue_th : tx(g.venue_en)) ? ` · ${p.th ? g.venue_th : tx(g.venue_en)}` : ''}</p>
            {(p.th ? g.note_th : tx(g.note_en)) ? <p className="pst-gn">{p.th ? g.note_th : tx(g.note_en)}</p> : null}
            {isIn && g.faces.length ? (
              <div className="pst-gf" aria-label={p.th ? 'คนที่ไปด้วยกัน' : tx('Going together')}>
                {g.faces.map((f) => <span key={f.user_id} className="pst-gfa" title={f.first_name} style={{ backgroundImage: `url("${f.photo || initialAvatar(f.first_name)}")` }} />)}
              </div>
            ) : !isIn && g.peek && g.peek.length ? (
              <>
                <div className="pst-gf blur" aria-hidden="true">
                  {g.peek.map((f) => <span key={f.user_id} className="pst-gfa" style={{ backgroundImage: `url("${f.photo || initialAvatar(f.first_name)}")` }} />)}
                </div>
                <p className="pst-gn">{g.peek.map((f) => f.first_name).join(' · ')}</p>
                <p className="pst-gn dim">{p.th ? 'เข้ากลุ่มเพื่อเห็นหน้า' : tx('Join the group to see their faces')}</p>
              </>
            ) : !isIn ? <p className="pst-gn">{p.th ? 'เข้ากลุ่มเพื่อดูว่าใครไปด้วย' : tx('Join the group to see who is going')}</p> : null}
          </div>
        );
      })() : <div className="pst-stage">{cur ? <img src={cur.photo} alt="" draggable={false} /> : <span className="pst-load" aria-hidden="true" />}</div>}
      <button type="button" className="pst-tap l" aria-label={p.L('Back')} onClick={prev} />
      <button type="button" className="pst-tap r" aria-label={p.L('Next')} onClick={next} />
      {s.t === 'm' && cur?.body ? <p className="pst-cap">{cur.body}</p> : null}
      {s.t === 'm' && !s.m.mine ? <button type="button" className="pst-hi" id="pplStoryHi" onClick={() => p.onSayHi(s.m)}>{p.L('Say hi')}</button> : null}
      {s.t === 'g' ? (() => { const isIn = s.g.joined || joined[s.g.slug]; return (
        <button type="button" className={`pst-hi${isIn ? ' in' : ''}`} id="pplGroupJoin" disabled={(isIn && !p.onOpenGroup) || busy} aria-live="polite" onClick={() => { if (isIn) p.onOpenGroup?.(s.g.slug, false); else void join(s.g); }}>
          {isIn ? (p.th ? 'เข้ากลุ่มแล้ว ✓ ›' : tx('Joined ✓ ›')) : (p.th ? 'เข้ากลุ่ม' : tx('Join the group'))}</button>); })() : null}
    </div>
  );
}
