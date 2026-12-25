/**
 * Go-together GROUP SCREEN (17 Dec 2026, m458). Opens right after a member joins (event page, story bubble, ?gojoin) and later from the group bubble
 * ("Joined ✓") or the group title in People. Full-screen sheet: event photo, countdown, meeting point, Kaew & Mango, the people (clear faces, one-tap
 * "Say hi" through the existing hello sheet), "bring a friend" when 0-1 others, and "Wave to everyone". One language at a time. No totals shown.
 */
import { useBackLayer } from './backStack';
import { tx } from './tx';
import { useEffect, useRef, useState } from 'react';
import { v5Client } from './v5Live';
import { goWhen } from './goWhen';
import { bkkDay } from './revamp7';
import { hash } from './luckPick';
import './goGroup.css';
import { MyPlanCard, ReadyQuestions, StillGoing, MemberChips, type Plan, type Answers, type Choices, type Phase } from './goPlan';

export interface GroupPerson { user_id: string; first_name: string; photo: string | null; verified: boolean; hi: 'none' | 'sent' | 'got';
  plan?: Plan; answers?: Answers; st?: 'yes' | 'no' | 'here' | null; here_at?: string | null; same_day?: boolean }   // m460
export interface GroupPeek { user_id: string; first_name: string; photo: string | null }
interface GroupView { joined: boolean; slug: string; peek?: GroupPeek[]; kind?: string; emoji?: string; title_en?: string; title_th?: string; tag_en?: string; tag_th?: string; venue_en?: string; venue_th?: string;
  next_at?: string; date_only?: boolean; meet_en?: string; meet_th?: string; waved_today?: boolean; people?: GroupPerson[];
  choices?: Choices; my_plan?: Plan; my_answers?: Answers; phase?: Phase }   // m460

const BG_SLUG: Record<string, string> = { 'lumpini-evening-run': 'run', 'muay-thai-dropin': 'muay', 'cafe-cowork-thonglor': 'cafe', 'floating-market-saturday': 'float' };
const BG_KIND: Record<string, string> = { concert: 'concert', trip_home: 'home', activity: 'run' };
export const goScene = (slug: string, kind?: string) => `/assets/go/bg/go-${BG_SLUG[slug] || BG_KIND[kind || ''] || 'home'}-m.webp`;
const base = () => ((import.meta as unknown as { env?: Record<string, string | undefined> }).env?.BASE_URL) || '/app/';


type GroupPair = Record<'kaew' | 'mango', { en: string; th: string }>;
/** every pair Kaew (warm, a bit too keen, ค่ะ/คะ) and Mango (dry, lazy, ครับ) say on this screen; one pair per group per day */
export const GROUP_LINES: Record<'fresh' | 'first' | 'back', GroupPair[]> = {
  fresh: [
    { kaew: { en: "You're in! I already like everyone here.", th: 'เข้ากลุ่มแล้ว! ชอบทุกคนในนี้เลย' }, mango: { en: "She hasn't met them yet.", th: 'ยังไม่เคยเจอใครสักคน' } },
    { kaew: { en: "You're going! I put it in my calendar.", th: 'คุณไปด้วย ลงปฏิทินไว้ให้เลยค่ะ' }, mango: { en: 'With three reminders.', th: 'แก้วตั้งเตือนไว้สามรอบ ผมสะดุ้งทุกรอบ' } },
    { kaew: { en: 'Now you have a plan!', th: 'คุณมีนัดแล้วนะคะ' }, mango: { en: "That's one more than I have this week.", th: 'อาทิตย์นี้ผมยังไม่มีสักนัด' } },
  ],
  first: [
    { kaew: { en: 'Every group starts with one person.', th: 'ทุกกลุ่มก็เริ่มจากคนเดียวทั้งนั้นค่ะ' }, mango: { en: 'The others are at home, asking, "Who else is going?"', th: 'คนอื่นอยู่บ้าน กำลังถามว่า “มีใครไปบ้าง”' } },
    { kaew: { en: "You're the first one here. Thank you!", th: 'คุณมาคนแรกเลย ขอบคุณนะคะ!' }, mango: { en: "Someone has to be first. It's never me.", th: 'ต้องมีคนแรกเสมอ แต่ไม่เคยเป็นผม' } },
  ],
  back: [
    { kaew: { en: "Everyone's here. Say something!", th: 'อยู่กันครบเลย พิมพ์อะไรหน่อยค่ะ' }, mango: { en: "A sticker counts. I've started many chats that way.", th: 'สติกเกอร์ก็นับ ผมเปิดด้วยสติกเกอร์ตลอด' } },
  ],
};
/** zh / hi / ja / ko: the pairs above are not translated yet, so these four keep the lines that are, each said by the bird it suits */
const GROUP_TX: Record<'fresh' | 'first' | 'back', Record<'kaew' | 'mango', string>> = {
  fresh: { kaew: 'You’re in the group! Say hi, the story starts now!', mango: 'Finally, a member with plans. I’m almost impressed.' },
  first: { kaew: 'Be the first! Legends always arrive early.', mango: 'An empty room? Then bring a friend. I don’t talk to myself.' },
  back: { kaew: 'A hi today, a travel buddy tomorrow!', mango: 'Your people are below. Pick one and say hi. Don’t just stare.' },
};
/** the words of the two birds, in the app language; the same all day for the same group */
export function groupSay(mood: 'fresh' | 'first' | 'back', slug: string, day: string, lang: string): Record<'kaew' | 'mango', string> {
  if (lang !== 'th' && lang !== 'en') return { kaew: tx(GROUP_TX[mood].kaew), mango: tx(GROUP_TX[mood].mango) };
  const l = GROUP_LINES[mood]; const x = l[hash(`${slug}|${day}`) % l.length];
  return lang === 'th' ? { kaew: x.kaew.th, mango: x.mango.th } : { kaew: x.kaew.en, mango: x.mango.en };
}

export function GoGroupScreen(p: { slug: string; fresh: boolean; lang: string; hidden: boolean; onClose: () => void; onSayHi: (x: GroupPerson, view: { tag: string; text: string; openers: string[] }) => void;
  onPerson: (id: string) => void; toast: (m: string) => void; needFace?: () => boolean; openVerify?: () => void; onChanged?: () => void }) {
  const th = p.lang === 'th';
  const [v, setV] = useState<GroupView | null>(null);
  const [err, setErr] = useState(false);
  const [waved, setWaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fresh, setFresh] = useState(p.fresh);
  const [reload, setReload] = useState(0);
  const [askLeave, setAskLeave] = useState(false);   // 17 Dec fix #7: in-app Leave with a confirm sheet (no browser dialog)
  const closeRef = useRef<HTMLButtonElement>(null);
  const askLeaveRef = useRef(false); askLeaveRef.current = askLeave;
  useBackLayer(askLeave, () => setAskLeave(false));
  // m460: her plan / ready answers / Still going (optimistic, saved through kr8_go_set_plan, kr8_go_answer, kr8_go_status)
  const [plan, setPlan] = useState<Plan>({});
  const [ans, setAns] = useState<Answers>({});
  const [stBusy, setStBusy] = useState(false);
  useEffect(() => {
    if (p.hidden) return undefined;
    let on = true; setErr(false);
    v5Client().then((c) => c.rpc('kr8_go_group_view', { p_slug: p.slug })).then((r) => {
      if (!on) return;
      if (r.error || !r.data) { setErr(true); return; }
      const d = r.data as GroupView; setV(d); setWaved(!!d.waved_today); setPlan(d.my_plan || {}); setAns(d.my_answers || {});
    }).catch(() => { if (on) setErr(true); });
    return () => { on = false; };
  }, [p.slug, p.hidden, reload]);
  useEffect(() => { setFresh(p.fresh); }, [p.slug, p.fresh]);
  useEffect(() => {
    if (p.hidden) return undefined;
    closeRef.current?.focus();
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { if (askLeaveRef.current) setAskLeave(false); else p.onClose(); } };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [p.hidden]);   // eslint-disable-line react-hooks/exhaustive-deps
  if (p.hidden) return null;

  const people = v?.people || [];
  // 17 Dec fix #1: "first" only when NOBODY else is here (one other member is somebody)
  const first = people.length === 0;
  const mood = first ? 'first' : (fresh ? 'fresh' : 'back');
  const lines = groupSay(mood, p.slug, bkkDay(), p.lang);
  const tag = v ? (th ? v.tag_th : tx(v.tag_en)) || '' : '';
  const shareUrl = `https://kringapp.com${th ? '' : '/en'}/go/${p.slug}`;
  const share = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      p.toast(th ? 'คัดลอกลิงก์แล้ว ส่งให้เพื่อนได้เลย' : tx('Link copied. Send it to a friend.'));
    } catch {
      try { if (navigator.share) await navigator.share({ url: shareUrl, title: tag }); else p.toast(shareUrl); } catch { /* cancelled */ }
    }
  };
  const wave = async () => {
    if (waved || busy) return;
    setBusy(true);
    try {
      const c = await v5Client();
      const r = await c.rpc('kr8_go_wave', { p_slug: p.slug });
      if (r.error) throw new Error(r.error.message);
      setWaved(true); p.toast(th ? 'ส่งคำทักทายถึงทุกคนแล้ว 👋' : tx('Hello sent to everyone 👋'));
    } catch { p.toast(th ? 'ลองใหม่อีกครั้งนะ' : tx('Couldn’t send. Try again.')); } finally { setBusy(false); }
  };
  // 17 Dec (founder): a natural hello, no tag punctuation ("Khon Kaen · New Year"). Home trips use the place name, others the event name.
  const hiText = (_name: string) => {
    const place = (tag.split('·')[0] || '').trim();
    const ev = ((v ? (th ? v.title_th : tx(v.title_en)) : '') || tag).replace(/\s*\([^)]*\)\s*$/, '').replace(/\s+(Bangkok|กรุงเทพฯ?)$/, '').trim();
    const thx = (t: string) => `${/^[A-Za-z0-9]/.test(t) ? ' ' : ''}${t}${/[A-Za-z0-9]$/.test(t) ? ' ' : ''}`;   // a space around English words in a Thai line
    if (v?.kind === 'trip_home' && place) return th ? `สวัสดี! เรากลับ${place}เหมือนกันเลย 😊` : tx("Hi! I’m going home to {0} too 😊", place);
    if (!ev) return th ? 'สวัสดี! เราไปด้วยเหมือนกันเลย 😊' : tx('Hi! I’m going too 😊');
    if (th) return `สวัสดี! เราจะไป${thx(ev)}เหมือนกันเลย 😊`;
    if (v?.kind === 'activity') return `Hi! I’m joining the ${ev} too 😊`;
    return `Hi! I’m going to ${/concert/i.test(ev) ? 'the ' : ''}${ev} too 😊`;
  };
  // 17 Dec: hello suggestions about THIS event (zone at a concert, bus on a trip home), one language at a time
  const openers = (name: string): string[] => {
    const hi = th ? `สวัสดี ${name}! ` : tx("Hi {0}! ", name);
    const q = v?.kind === 'trip_home'
      ? (th ? ['นั่งรถทัวร์เที่ยวไหนเหรอ?', 'เจอกันที่สถานีก่อนไหม?'] : ['Which bus are you taking?', 'Want to meet at the terminal first?'])
      : v?.kind === 'concert'
        ? (th ? ['อยู่โซนไหนเหรอ?', 'เจอกันก่อนเข้างานไหม?'] : ['Which zone are you in?', 'Want to meet before the doors open?'])
        : (th ? ['มาครั้งแรกเหมือนกันไหม?', 'เจอกันก่อนเวลาสักหน่อยไหม?'] : ['Is it your first time too?', 'Want to meet a little early?']);
    return [hiText(name), ...q.map((x) => hi + x)];
  };
  // 17 Dec fix #5: a non-member sees the group preview (blurred faces) with a working Join (women-only ON for trip-home groups, fix #9)
  const join = async () => {
    if (busy || !v) return;
    if (p.needFace && p.needFace()) { p.openVerify?.(); return; }
    setBusy(true);
    try {
      const c = await v5Client();
      const trip = v.kind === 'trip_home';
      const r = await c.rpc('kr8_go_join', { p_slug: p.slug, p_tags: [], p_women_only: trip, p_home: trip });
      if (r.error) throw new Error(r.error.message || 'x');
      setFresh(true); setReload((n) => n + 1); p.onChanged?.();
    } catch (e) {
      const m = String((e as { message?: string })?.message || '');
      if (/KR8_NEED_FACE|KR8_NEED_CARD/.test(m)) p.openVerify?.();
      else if (/KR8_WOMEN_ONLY_NA/.test(m)) p.toast(th ? 'กลุ่มนี้สำหรับผู้หญิงเท่านั้น' : tx('This group is for women only.'));
      else p.toast(th ? 'ลองใหม่อีกครั้งนะ' : tx('Couldn’t join. Try again.'));
    } finally { setBusy(false); }
  };
  const leave = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const c = await v5Client();
      const r = await c.rpc('kr8_go_leave', { p_slug: p.slug });
      if (r.error) throw new Error(r.error.message || 'x');
      setAskLeave(false); p.onChanged?.();
      p.toast(th ? 'ออกจากกลุ่มแล้ว' : tx('You left the group.'));
      p.onClose();
    } catch { p.toast(th ? 'ลองใหม่อีกครั้งนะ' : tx('Couldn’t leave. Try again.')); } finally { setBusy(false); }
  };
  const savePlan = async (next: Plan) => {
    const prev = plan; setPlan(next);
    try {
      const c = await v5Client();
      const r = await c.rpc('kr8_go_set_plan', { p_slug: p.slug, p_plan: next });
      if (r.error) throw new Error(r.error.message);
    } catch { setPlan(prev); p.toast(th ? 'บันทึกไม่ได้ ลองใหม่นะ' : tx('Couldn’t save. Try again.')); }
  };
  const answer = async (k: string, o: string) => {
    const prevA = ans; const prevP = plan;
    if (k === 'day') setPlan({ ...plan, day: o }); else setAns({ ...ans, [k]: o });
    try {
      const c = await v5Client();
      const r = await c.rpc('kr8_go_answer', { p_slug: p.slug, p_q: k, p_a: o });
      if (r.error) throw new Error(r.error.message);
    } catch { setAns(prevA); setPlan(prevP); p.toast(th ? 'บันทึกไม่ได้ ลองใหม่นะ' : tx('Couldn’t save. Try again.')); }
  };
  const setStatus = async (st: 'yes' | 'no' | 'here') => {
    if (stBusy) return;
    setStBusy(true);
    try {
      const c = await v5Client();
      const r = await c.rpc('kr8_go_status', { p_slug: p.slug, p_st: st });
      if (r.error) throw new Error(r.error.message);
      if (st === 'here') p.toast(th ? 'บอกกลุ่มแล้วว่าคุณถึงแล้ว 📍' : tx('Your group knows you’re here 📍'));
      else if (st === 'no') p.toast(th ? 'บอกกลุ่มแล้ว ไว้เจอกันครั้งหน้านะ' : tx('Your group knows. See you next time.'));
      setReload((n) => n + 1);
    } catch { p.toast(th ? 'ลองใหม่อีกครั้งนะ' : tx('Couldn’t send. Try again.')); } finally { setStBusy(false); }
  };
  const peek = (v && !v.joined && Array.isArray(v.peek)) ? v.peek : [];
  const title = v ? (th ? v.title_th : tx(v.title_en)) || '' : '';
  const meet = v ? (th ? v.meet_th : tx(v.meet_en)) || '' : '';

  return (
    <div className="gg" id="goGroupScreen" role="dialog" aria-modal="true" aria-label={title || tag || (th ? 'กลุ่มของคุณ' : tx('Your group'))} lang={th ? 'th' : 'en'}>
      <div className="gg-scroll">
        <header className="gg-hero" style={{ backgroundImage: `linear-gradient(180deg, rgba(8,7,14,.25) 0%, rgba(8,7,14,.92) 100%), url("${goScene(p.slug, v?.kind)}")` }}>
          <button type="button" className="gg-x" ref={closeRef} aria-label={th ? 'ปิด' : tx('Close')} onClick={p.onClose}>✕</button>
          {v?.joined ? (
            <>
              <div className="gg-em" aria-hidden="true">{v.emoji || '👥'}</div>
              <p className="gg-in">{fresh ? (th ? 'คุณอยู่ในกลุ่มแล้ว! 🎉' : tx('You’re in! 🎉')) : (th ? 'คุณไปด้วย ✓' : tx('You’re going ✓'))}</p>
              <h2 className="gg-t">{title}</h2>
              <p className="gg-m">{v.next_at ? goWhen(th, v.next_at, !!v.date_only) : ''}</p>
              {meet ? <p className="gg-pin"><span aria-hidden="true">📍</span> {th ? 'จุดนัดพบ: ' : tx('Meet at: ')}<b>{meet}</b></p> : null}
            </>
          ) : v && !v.joined && title ? (
            <>
              <div className="gg-em" aria-hidden="true">{v.emoji || '👥'}</div>
              <h2 className="gg-t">{title}</h2>
              <p className="gg-m">{v.next_at ? goWhen(th, v.next_at, !!v.date_only) : ''}</p>
            </>
          ) : <h2 className="gg-t">{err ? (th ? 'เปิดกลุ่มไม่ได้ ลองใหม่นะ' : tx('Couldn’t open the group. Try again.')) : ''}</h2>}
        </header>

        {v && !v.joined ? (
          <div className="gg-body">
            {peek.length ? (
              <section className="gg-peek" aria-label={th ? 'คนที่ไปด้วยกัน' : tx('Going together')}>
                <div className="gg-pf" aria-hidden="true">
                  {peek.map((f) => <span key={f.user_id} className="gg-pfa"><i style={f.photo ? { backgroundImage: `url("${f.photo}")` } : undefined}>{f.photo ? '' : (Array.from((f.first_name || '?').trim())[0] || '?').toUpperCase()}</i></span>)}
                </div>
                <p className="gg-pn">{peek.map((f) => f.first_name).join(' · ')}</p>
                <p className="gg-sm">{th ? 'เข้ากลุ่มเพื่อเห็นหน้าและทักทาย' : tx('Join the group to see their faces and say hi.')}</p>
              </section>
            ) : <p className="gg-sm">{th ? 'เข้ากลุ่มแล้วคุณจะเห็นว่าใครไปด้วย' : tx('Join the group to see who is going.')}</p>}
            <button type="button" className="gg-btn" id="ggJoin" disabled={busy} onClick={() => void join()}>{busy ? (th ? 'กำลังเข้าร่วม…' : tx('Joining…')) : (th ? 'เข้ากลุ่ม' : tx('Join the group'))}</button>
          </div>
        ) : null}

        {v?.joined ? (
          <div className="gg-body">
            <section className="gg-pars" aria-label={th ? 'แก้วและมะม่วง' : tx('Kaew and Mango')}>
              <div className="gg-par"><img src={`${base()}media/parrots/twins/kaew.webp`} alt="" width={52} height={52} /><p><b>{th ? 'แก้ว' : tx('Kaew')}</b>{lines.kaew}</p></div>
              <div className="gg-par"><img src={`${base()}media/parrots/twins/mango.webp`} alt="" width={52} height={52} /><p><b>{th ? 'มะม่วง' : tx('Mango')}</b>{lines.mango}</p></div>
            </section>

            {first ? (
              <section className="gg-first" aria-live="polite">
                <h3>{th ? 'คุณมาก่อนใคร ชวนเพื่อนมาด้วยสิ' : tx('You’re the first. Bring a friend.')}</h3>
                <button type="button" className="gg-btn" id="ggShare" onClick={() => void share()}>{th ? '🔗 คัดลอกลิงก์ชวนเพื่อน' : tx('🔗 Copy the link for a friend')}</button>
                <p className="gg-sm">{th ? 'เราจะแจ้งเตือนเมื่อมีคนเข้ากลุ่ม' : tx('We’ll ping you when someone joins.')}</p>
              </section>
            ) : null}

            {v.phase ? <StillGoing th={th} phase={v.phase} busy={stBusy} onStatus={(st) => void setStatus(st)} people={people} /> : null}
            {v.choices ? <ReadyQuestions th={th} kind={v.kind} ev={v.next_at} tag={tag} qs={v.choices.qs || []} ans={ans} plan={plan} onAnswer={(k, o) => void answer(k, o)} /> : null}
            {v.choices ? <MyPlanCard th={th} kind={v.kind} ev={v.next_at} choices={v.choices.plan || {}} plan={plan} onSave={(n) => void savePlan(n)} /> : null}

            {people.length ? (
              <section className="gg-list" aria-label={th ? 'คนที่ไปด้วยกัน' : tx('Going together')}>
                <h3>{th ? 'คนที่ไปด้วยกัน' : tx('Going together')}</h3>
                <ul>
                  {people.map((x) => {
                    const ch = (Array.from((x.first_name || '?').trim())[0] || '?').toUpperCase();
                    return (
                      <li key={x.user_id}>
                        <button type="button" className="gg-who" onClick={() => p.onPerson(x.user_id)}>
                          {x.photo ? <img src={x.photo} alt="" loading="lazy" decoding="async" /> : <span className="gg-ini" aria-hidden="true">{ch}</span>}
                          <span className="gg-nm"><b>{x.first_name}{x.verified ? <i aria-label={tx("verified")}> ✓</i> : null}</b>
                            <MemberChips x={x} mine={plan} myAns={ans} th={th} kind={v.kind} ev={v.next_at} /></span>
                        </button>
                        <button type="button" className={`gg-hi${x.hi === 'none' ? '' : ' done'}`} data-hi={x.hi} onClick={() => p.onSayHi(x, { tag, text: hiText(x.first_name), openers: openers(x.first_name) })}>
                          {x.hi === 'none' ? (th ? 'ทักทาย' : tx('Say hi')) : x.hi === 'sent' ? (th ? 'ทักแล้ว ✓' : tx('Hi sent ✓')) : (th ? 'ตอบกลับ' : tx('Reply'))}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ) : null}

            {people.length ? (
              <button type="button" className="gg-btn gg-wave" id="ggWave" disabled={waved || busy} onClick={() => void wave()}>
                {waved ? (th ? '👋 ทักทุกคนแล้ว' : tx('👋 Waved to everyone')) : (th ? '👋 ทักทายทุกคน' : tx('👋 Wave to everyone'))}
              </button>
            ) : null}

            <button type="button" className="gg-leave" id="ggLeave" onClick={() => setAskLeave(true)}>{th ? 'ออกจากกลุ่ม' : tx('Leave group')}</button>
          </div>
        ) : null}
      </div>
      {askLeave ? (
        <div className="gg-cf" role="dialog" aria-modal="true" aria-labelledby="ggCfT" onClick={(e) => { if (e.target === e.currentTarget) setAskLeave(false); }}>
          <div className="gg-cf-in">
            <h3 id="ggCfT">{th ? 'ออกจากกลุ่มนี้ใช่ไหม?' : tx('Leave this group?')}</h3>
            <p>{th ? 'คุณจะไม่เห็นคนในกลุ่มนี้ และจะไม่ได้รับการแจ้งเตือนของกลุ่มอีก' : tx('You won’t see the people here or get this group’s updates any more.')}</p>
            <button type="button" className="gg-btn" id="ggStay" onClick={() => setAskLeave(false)}>{th ? 'อยู่ในกลุ่มต่อ' : tx('Stay in the group')}</button>
            <button type="button" className="gg-cf-yes" id="ggLeaveYes" disabled={busy} onClick={() => void leave()}>{th ? 'ออกจากกลุ่ม' : tx('Leave the group')}</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
