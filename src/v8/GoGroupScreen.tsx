/**
 * Go-together GROUP SCREEN (17 Dec 2026, m458). Opens right after a member joins (event page, story bubble, ?gojoin) and later from the group bubble
 * ("Joined ✓") or the group title in People. Full-screen sheet: event photo, countdown, meeting point, Kaew & Mango, the people (clear faces, one-tap
 * "Say hi" through the existing hello sheet), "bring a friend" when 0-1 others, and "Wave to everyone". One language at a time. No totals shown.
 */
import { useEffect, useRef, useState } from 'react';
import { v5Client } from './v5Live';
import './goGroup.css';

export interface GroupPerson { user_id: string; first_name: string; photo: string | null; verified: boolean; hi: 'none' | 'sent' | 'got' }
interface GroupView { joined: boolean; slug: string; kind?: string; emoji?: string; title_en?: string; title_th?: string; tag_en?: string; tag_th?: string; venue_en?: string; venue_th?: string;
  next_at?: string; date_only?: boolean; meet_en?: string; meet_th?: string; waved_today?: boolean; people?: GroupPerson[] }

const BG_SLUG: Record<string, string> = { 'lumpini-evening-run': 'run', 'muay-thai-dropin': 'muay', 'cafe-cowork-thonglor': 'cafe', 'floating-market-saturday': 'float' };
const BG_KIND: Record<string, string> = { concert: 'concert', trip_home: 'home', activity: 'run' };
export const goScene = (slug: string, kind?: string) => `/assets/go/bg/go-${BG_SLUG[slug] || BG_KIND[kind || ''] || 'home'}-m.webp`;
const base = () => ((import.meta as unknown as { env?: Record<string, string | undefined> }).env?.BASE_URL) || '/app/';

function countdown(th: boolean, iso: string): string {
  const d = Math.ceil((new Date(iso).getTime() - Date.now()) / 86400_000);
  if (d <= 0) return th ? 'วันนี้' : 'Today';
  if (d === 1) return th ? 'พรุ่งนี้' : 'Tomorrow';
  return th ? `อีก ${d} วัน` : `In ${d} days`;
}
const dayStr = (iso: string, th: boolean) => { try { return new Intl.DateTimeFormat(th ? 'th-TH' : 'en-GB', { timeZone: 'Asia/Bangkok', weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(iso)); } catch { return ''; } };

/** every line Kaew (sarcastic diva, ค่ะ/คะ) and Mango (dramatic, ครับ) say on this screen */
export const GROUP_LINES = {
  fresh: { kaew: { en: 'Finally, a member with plans. I’m almost impressed.', th: 'ในที่สุดก็มีแผนกับเขาแล้วนะคะ ชักจะประทับใจแล้วค่ะ' }, mango: { en: 'You’re in the group! Say hi, the story starts now!', th: 'เข้ากลุ่มแล้วครับ! ทักทายเลย เรื่องราวเริ่มตรงนี้ครับ' } },
  first: { kaew: { en: 'An empty room? Then bring a friend. I don’t talk to myself.', th: 'ห้องว่างเหรอคะ งั้นชวนเพื่อนมาสิคะ ไม่พูดคนเดียวนะคะ' }, mango: { en: 'Be the first! Legends always arrive early.', th: 'เป็นคนแรกเลยครับ! ตำนานมาก่อนเวลาเสมอครับ' } },
  back: { kaew: { en: 'Your people are below. Pick one and say hi. Don’t just stare.', th: 'คนของคุณอยู่ข้างล่างนะคะ เลือกสักคนแล้วทักไปเลยค่ะ อย่าแค่มองเฉยๆ' }, mango: { en: 'A hi today, a travel buddy tomorrow!', th: 'ทักวันนี้ ได้เพื่อนเดินทางพรุ่งนี้ครับ!' } },
};

export function GoGroupScreen(p: { slug: string; fresh: boolean; lang: string; hidden: boolean; onClose: () => void; onSayHi: (x: GroupPerson, view: { tag: string; text: string }) => void;
  onPerson: (id: string) => void; toast: (m: string) => void }) {
  const th = p.lang === 'th';
  const [v, setV] = useState<GroupView | null>(null);
  const [err, setErr] = useState(false);
  const [waved, setWaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (p.hidden) return undefined;
    let on = true; setErr(false);
    v5Client().then((c) => c.rpc('kr8_go_group_view', { p_slug: p.slug })).then((r) => {
      if (!on) return;
      if (r.error || !r.data) { setErr(true); return; }
      const d = r.data as GroupView; setV(d); setWaved(!!d.waved_today);
    }).catch(() => { if (on) setErr(true); });
    return () => { on = false; };
  }, [p.slug, p.hidden]);
  useEffect(() => {
    if (p.hidden) return undefined;
    closeRef.current?.focus();
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') p.onClose(); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [p.hidden]);   // eslint-disable-line react-hooks/exhaustive-deps
  if (p.hidden) return null;

  const people = v?.people || [];
  const first = people.length <= 1;
  const mood = p.fresh ? (first ? 'first' : 'fresh') : (first ? 'first' : 'back');
  const lines = GROUP_LINES[mood];
  const tag = v ? (th ? v.tag_th : v.tag_en) || '' : '';
  const shareUrl = `https://kringapp.com${th ? '' : '/en'}/go/${p.slug}`;
  const share = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      p.toast(th ? 'คัดลอกลิงก์แล้ว ส่งให้เพื่อนได้เลย' : 'Link copied. Send it to a friend.');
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
      setWaved(true); p.toast(th ? 'ส่งคำทักทายถึงทุกคนแล้ว 👋' : 'Hello sent to everyone 👋');
    } catch { p.toast(th ? 'ลองใหม่อีกครั้งนะ' : 'Couldn’t send. Try again.'); } finally { setBusy(false); }
  };
  // 17 Dec (founder): a natural hello, no tag punctuation ("Khon Kaen · New Year"). Home trips use the place name, others the event name.
  const hiText = (_name: string) => {
    const place = (tag.split('·')[0] || '').trim();
    const ev = ((v ? (th ? v.title_th : v.title_en) : '') || tag).replace(/\s*\([^)]*\)\s*$/, '').replace(/\s+(Bangkok|กรุงเทพฯ?)$/, '').trim();
    const thx = (t: string) => `${/^[A-Za-z0-9]/.test(t) ? ' ' : ''}${t}${/[A-Za-z0-9]$/.test(t) ? ' ' : ''}`;   // a space around English words in a Thai line
    if (v?.kind === 'trip_home' && place) return th ? `สวัสดี! เรากลับ${place}เหมือนกันเลย 😊` : `Hi! I’m going home to ${place} too 😊`;
    if (!ev) return th ? 'สวัสดี! เราไปด้วยเหมือนกันเลย 😊' : 'Hi! I’m going too 😊';
    if (th) return `สวัสดี! เราจะไป${thx(ev)}เหมือนกันเลย 😊`;
    if (v?.kind === 'activity') return `Hi! I’m joining the ${ev} too 😊`;
    return `Hi! I’m going to ${/concert/i.test(ev) ? 'the ' : ''}${ev} too 😊`;
  };
  const title = v ? (th ? v.title_th : v.title_en) || '' : '';
  const meet = v ? (th ? v.meet_th : v.meet_en) || '' : '';

  return (
    <div className="gg" id="goGroupScreen" role="dialog" aria-modal="true" aria-label={title || tag || (th ? 'กลุ่มของคุณ' : 'Your group')} lang={th ? 'th' : 'en'}>
      <div className="gg-scroll">
        <header className="gg-hero" style={{ backgroundImage: `linear-gradient(180deg, rgba(8,7,14,.25) 0%, rgba(8,7,14,.92) 100%), url("${goScene(p.slug, v?.kind)}")` }}>
          <button type="button" className="gg-x" ref={closeRef} aria-label={th ? 'ปิด' : 'Close'} onClick={p.onClose}>✕</button>
          {v?.joined ? (
            <>
              <div className="gg-em" aria-hidden="true">{v.emoji || '👥'}</div>
              <p className="gg-in">{p.fresh ? (th ? 'คุณอยู่ในกลุ่มแล้ว! 🎉' : 'You’re in! 🎉') : (th ? 'คุณไปด้วย ✓' : 'You’re going ✓')}</p>
              <h2 className="gg-t">{title}</h2>
              <p className="gg-m">{v.next_at ? `${countdown(th, v.next_at)} · ${dayStr(v.next_at, th)}` : ''}</p>
              {meet ? <p className="gg-pin"><span aria-hidden="true">📍</span> {th ? 'จุดนัดพบ: ' : 'Meet at: '}<b>{meet}</b></p> : null}
            </>
          ) : <h2 className="gg-t">{err ? (th ? 'เปิดกลุ่มไม่ได้ ลองใหม่นะ' : 'Couldn’t open the group. Try again.') : v ? (th ? 'เข้ากลุ่มก่อนนะ' : 'Join the group first') : ''}</h2>}
        </header>

        {v?.joined ? (
          <div className="gg-body">
            <section className="gg-pars" aria-label={th ? 'แก้วและมะม่วง' : 'Kaew and Mango'}>
              <div className="gg-par"><img src={`${base()}media/parrots/twins/kaew.webp`} alt="" width={52} height={52} /><p><b>{th ? 'แก้ว' : 'Kaew'}</b>{th ? lines.kaew.th : lines.kaew.en}</p></div>
              <div className="gg-par"><img src={`${base()}media/parrots/twins/mango.webp`} alt="" width={52} height={52} /><p><b>{th ? 'มะม่วง' : 'Mango'}</b>{th ? lines.mango.th : lines.mango.en}</p></div>
            </section>

            {first ? (
              <section className="gg-first" aria-live="polite">
                <h3>{th ? 'คุณมาก่อนใคร ชวนเพื่อนมาด้วยสิ' : 'You’re the first. Bring a friend.'}</h3>
                <button type="button" className="gg-btn" id="ggShare" onClick={() => void share()}>{th ? '🔗 คัดลอกลิงก์ชวนเพื่อน' : '🔗 Copy the link for a friend'}</button>
                <p className="gg-sm">{th ? 'เราจะแจ้งเตือนเมื่อมีคนเข้ากลุ่ม' : 'We’ll ping you when someone joins.'}</p>
              </section>
            ) : null}

            {people.length ? (
              <section className="gg-list" aria-label={th ? 'คนที่ไปด้วยกัน' : 'Going together'}>
                <h3>{th ? 'คนที่ไปด้วยกัน' : 'Going together'}</h3>
                <ul>
                  {people.map((x) => {
                    const ch = (Array.from((x.first_name || '?').trim())[0] || '?').toUpperCase();
                    return (
                      <li key={x.user_id}>
                        <button type="button" className="gg-who" onClick={() => p.onPerson(x.user_id)}>
                          {x.photo ? <img src={x.photo} alt="" loading="lazy" decoding="async" /> : <span className="gg-ini" aria-hidden="true">{ch}</span>}
                          <b>{x.first_name}{x.verified ? <i aria-label="verified"> ✓</i> : null}</b>
                        </button>
                        <button type="button" className={`gg-hi${x.hi === 'none' ? '' : ' done'}`} data-hi={x.hi} onClick={() => p.onSayHi(x, { tag, text: hiText(x.first_name) })}>
                          {x.hi === 'none' ? (th ? 'ทักทาย' : 'Say hi') : x.hi === 'sent' ? (th ? 'ทักแล้ว ✓' : 'Hi sent ✓') : (th ? 'ตอบกลับ' : 'Reply')}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ) : null}

            {people.length ? (
              <button type="button" className="gg-btn gg-wave" id="ggWave" disabled={waved || busy} onClick={() => void wave()}>
                {waved ? (th ? '👋 ทักทุกคนแล้ว' : '👋 Waved to everyone') : (th ? '👋 ทักทายทุกคน' : '👋 Wave to everyone')}
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
