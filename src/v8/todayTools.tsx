/**
 * Tools: the second tab of the Today screen. Small things a phone can do for one person in Bangkok, with nobody else needed.
 * Each tool is a tile on the board (a night picture with the tool's own motion) and opens as a full-screen page in the same look as the Today pages.
 *   driver — your hotel's address written big in Thai, to hold up to a taxi driver (free OpenStreetMap search; nothing is stored off the phone)
 *   sign   — the screen becomes a big Thai light sign you hold up to someone
 *   call   — the phone rings as "Mango" after a delay, so you can walk away
 *   price  — the usual price of everyday things and a verdict on the one you were quoted (todayPrices.tsx)
 *   wai    — the front camera as a mirror that reads your wai (todayWai.tsx)
 * Thai lines here are drafts until a Thai speaker has checked them.
 */
import { useBackLayerOver, useBackLayer } from './backStack';
import { tx } from './tx';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { PageSay, calm, lean, media, say, tap, useVoice } from './todayBoard';
import { PRICES, PriceTool, priceText } from './todayPrices';
import WaiTool from './todayWai';
import { detectLang, deviceAvailability, deviceTranslate } from './v5Translate';
import './todayTools.css';

export type ToolId = 'driver' | 'sign' | 'call' | 'price' | 'wai';
const pic = (t: ToolId) => media(`trip/tl-${t}.webp`);
const mangoFace = (): CSSProperties => ({ backgroundImage: `url("${media('parrots/twins/mango.webp')}")` });
/** Thai members get the tools that are of use to someone who already speaks Thai. */
export const toolList = (th: boolean): ToolId[] => (th ? ['sign', 'call'] : ['driver', 'sign', 'call', 'price', 'wai']);
const NAME: Record<ToolId, [string, string]> = {
  driver: ['Show the driver', 'โชว์คนขับ'], sign: ['Kring Sign', 'ป้ายไฟ'], call: ['Fake call', 'สายหลอก'], price: ['Price check', 'เช็กราคา'], wai: ['Wai mirror', 'กระจกไหว้'],
};
export const toolName = (th: boolean, t: ToolId) => (th ? NAME[t][1] : tx(NAME[t][0]));

const store = {
  get<T>(k: string): T | null { try { return JSON.parse(localStorage.getItem(k) || 'null') as T | null; } catch { return null; } },
  set(k: string, v: unknown) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
};
const hasThai = (s: string) => /[\u0E00-\u0E7F]/.test(s);
/** Letters that take a column of their own (Thai vowel and tone marks sit above or below and take none). */
const cols = (s: string) => Math.max(4, s.replace(/[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/g, '').length);
const buzz = (p: number | number[]) => { try { navigator.vibrate?.(p); } catch { /* no motor */ } };

/** Keeps the screen on while a sign or a waiting call is showing. */
function useAwake(on: boolean) {
  useEffect(() => {
    if (!on) return undefined;
    let lock: { release: () => Promise<void> } | null = null; let gone = false;
    const wl = (navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock;
    const take = () => { wl?.request('screen').then((l) => { if (gone) void l.release(); else lock = l; }).catch(() => undefined); };
    const back = () => { if (!document.hidden) take(); };
    take(); document.addEventListener('visibilitychange', back);
    return () => { gone = true; document.removeEventListener('visibilitychange', back); void lock?.release().catch(() => undefined); };
  }, [on]);
}

// ─────────────────────────── 1. Show the driver ───────────────────────────

export interface Place { name: string; th: string; addr: string; phone: string; lat: number; lon: number }
const PLACE_KEY = 'kr8.tool.place';
interface NomRow { lat: string; lon: string; name?: string; namedetails?: Record<string, string> | null; address?: Record<string, string> | null; extratags?: Record<string, string> | null }
const NOM = 'https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&countrycodes=th&addressdetails=1&extratags=1&namedetails=1&accept-language=th&viewbox=100.30,13.96,100.95,13.49&q=';

/** One OpenStreetMap row → what the driver needs: the name (Thai when the map has it) and the street address in Thai. */
export function toPlace(r: NomRow): Place {
  const nd = r.namedetails || {}; const a = r.address || {}; const x = r.extratags || {};
  const local = nd['name:th'] || nd.name || r.name || '';
  const latin = nd['name:en'] || (hasThai(nd.name || '') ? '' : nd.name || '') || (hasThai(r.name || '') ? '' : r.name || '');
  const addr = [[a.house_number, a.road].filter(Boolean).join(' '), a.quarter, a.suburb || a.city_district, a.city || a.province || a.state, a.postcode].filter(Boolean).join(' ');
  return { name: latin || local, th: hasThai(local) ? local : '', addr, phone: (x.phone || x['contact:phone'] || '').split(/[;,]/)[0].trim(), lat: Number(r.lat), lon: Number(r.lon) };
}
const wait = (ms: number) => new Promise<void>((r) => { window.setTimeout(r, ms); });
/** The map's search is literal, so a miss is retried without filler words, then with the first two words. One request a second at most. */
export async function findPlaces(q: string): Promise<Place[]> {
  const w = q.trim().split(/\s+/).filter(Boolean);
  const tries = [w.join(' '), w.filter((s) => !/^(at|the|hotel|hostel|bangkok|bkk|by|in)$/i.test(s)).join(' '), w.slice(0, 2).join(' ')].filter((s, i, all) => s && all.indexOf(s) === i);
  for (let i = 0; i < tries.length; i++) {
    if (i) await wait(1100);
    const res = await fetch(NOM + encodeURIComponent(tries[i]), { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error('search');
    const out = ((await res.json()) as NomRow[]).map(toPlace).filter((p) => p.addr && Number.isFinite(p.lat));
    if (out.length) return out;
  }
  return [];
}
const ASK_TH = 'รบกวนไปส่งที่';          // "Please take me to"
const METER_TH = 'รบกวนเปิดมิเตอร์ด้วย';   // "Please use the meter"
const mapsAt = (p: Place) => `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lon}`;

function DriverTool() {
  const [place, setPlace] = useState<Place | null>(() => store.get<Place>(PLACE_KEY));
  const [edit, setEdit] = useState(!place);
  const [q, setQ] = useState(''); const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<Place[] | null>(null); const [err, setErr] = useState(false);
  const [meter, setMeter] = useState(false);
  useAwake(!edit);
  const find = async (e: FormEvent) => {
    e.preventDefault(); if (busy || q.trim().length < 3) return;
    setBusy(true); setErr(false); setRows(null);
    try { setRows(await findPlaces(q)); } catch { setErr(true); } finally { setBusy(false); }
  };
  const pick = (p: Place) => { store.set(PLACE_KEY, p); setPlace(p); setEdit(false); setRows(null); setQ(''); buzz(8); };
  if (edit || !place) {
    return (
      <>
        <div className="tl-body">
          <h3>{tx("Where are you staying?")}</h3>
          <p className="tl-lead">{tx("Type the hotel or place once. It comes back in Thai, big enough for a driver to read.")}</p>
          <form className="tl-find" onSubmit={find}>
            <input id="tlPlaceQ" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tx("Hotel or place name")} autoComplete="off" enterKeyHint="search" aria-label={tx("Hotel or place name")} />
            <button type="submit" disabled={busy || q.trim().length < 3}>{busy ? tx("Looking…") : tx("Find")}</button>
          </form>
          {err ? <p className="tl-note">{tx("The search didn't answer. Check your connection and try again.")}</p> : null}
          {rows && !rows.length ? <p className="tl-note">{tx("No match. Try only the hotel's name, or the street it is on.")}</p> : null}
          {rows?.length ? (
            <ul className="tl-rows" id="tlPlaceRows">
              {rows.map((p) => (
                <li key={`${p.lat},${p.lon}`}><button type="button" onClick={() => pick(p)}><b>{p.name || p.th}</b><span lang="th">{tx(p.addr)}</span></button></li>
              ))}
            </ul>
          ) : null}
          {rows ? <p className="pr-src">{tx("Place search © OpenStreetMap contributors")}</p> : null}
        </div>
        <div className="tl-foot">
          <PageSay by="mango" name={tx("Mango")} line={rows?.length ? tx("Pick yours. I keep it on this phone, nowhere else.") : tx("Taxi drivers read Thai, not your booking email.")} />
          {place ? <div className="tl-btns one"><button type="button" className="td-go" onClick={() => setEdit(false)}>{tx("Keep")}{" "}{place.name || place.th}</button></div> : null}
        </div>
      </>
    );
  }
  const title = place.th || place.name;
  return (
    <>
      <div className="tl-body dv-sign" id="tlDriverSign">
        <small>{tx("Hold this up to the driver")}</small>
        <p className="dv-ask" lang="th">{tx(ASK_TH)}</p>
        <h3 lang={place.th ? 'th' : undefined} className={title.length > 26 ? 's' : title.length > 14 ? 'm' : ''}>{tx(title)}</h3>
        {place.th && place.name && place.name !== place.th ? <p className="dv-en">{tx(place.name)}</p> : null}
        <p className="dv-addr" lang="th">{tx(place.addr)}</p>
        {meter ? <p className="dv-meter" lang="th">{tx(METER_TH)}</p> : null}
      </div>
      <div className="tl-foot">
        <PageSay by="mango" name={tx("Mango")} line={meter ? tx("If he says no to the meter, smile and wave down the next one.") : tx("Show it before you get in, not after.")} nudge={meter ? 1 : 0} />
        <div className="tl-chips">
          <button type="button" aria-pressed={meter} onClick={() => { setMeter(!meter); buzz(8); }}>{tx("Meter, please")}</button>
          <a href={mapsAt(place)} target="_blank" rel="noopener noreferrer">{tx("Map")}</a>
          <button type="button" id="tlPlaceChange" onClick={() => setEdit(true)}>{tx("Change")}</button>
        </div>
        {place.phone ? <div className="tl-btns one"><a className="td-plan" href={`tel:${place.phone.replace(/[^\d+]/g, '')}`}>{tx("Call my hotel")}</a></div> : null}
      </div>
    </>
  );
}

// ─────────────────────────── 2. Kring Sign ───────────────────────────

interface Phrase { en: string; th: string; rom: string }
const GROUPS: { id: string; en: string; th: string; list: Phrase[] }[] = [
  { id: 'food', en: 'Food', th: 'อาหาร', list: [
    { en: 'Not spicy, please', th: 'ไม่เผ็ด', rom: 'mai phet' },
    { en: 'A little spicy', th: 'เผ็ดน้อย', rom: 'phet noi' },
    { en: 'No coriander', th: 'ไม่ใส่ผักชี', rom: 'mai sai phak chi' },
    { en: 'The bill, please', th: 'เช็กบิลด้วย', rom: 'chek bin duai' },
    { en: 'So good!', th: 'อร่อยมาก', rom: 'aroi mak' },
  ] },
  { id: 'shop', en: 'Shop', th: 'ช้อป', list: [
    { en: 'How much?', th: 'เท่าไหร่', rom: 'thao rai' },
    { en: 'Can you go lower?', th: 'ลดหน่อยได้ไหม', rom: 'lot noi dai mai' },
    { en: 'No, thank you', th: 'ไม่เป็นไร ขอบคุณ', rom: 'mai pen rai, khop khun' },
  ] },
  { id: 'ride', en: 'Ride', th: 'เดินทาง', list: [
    { en: 'Meter, please', th: 'เปิดมิเตอร์ด้วย', rom: 'poet mi-toe duai' },
    { en: 'Stop here', th: 'จอดตรงนี้', rom: 'jot trong ni' },
    { en: 'Where is the toilet?', th: 'ห้องน้ำอยู่ไหน', rom: 'hong nam yu nai' },
  ] },
  { id: 'night', en: 'Night', th: 'กลางคืน', list: [
    { en: 'Cheers!', th: 'ชนแก้ว', rom: 'chon kaeo' },
    { en: 'You are very cute', th: 'คุณน่ารักมาก', rom: 'khun narak mak' },
    { en: 'Can I have your number?', th: 'ขอเบอร์ได้ไหม', rom: 'kho boe dai mai' },
  ] },
];
export const SIGN_DEMO = GROUPS.flatMap((g) => g.list).filter((_, i) => i % 3 === 0);

/** The sign itself: the whole screen, turned sideways, lit like a shop's LED board. Short lines stand still; long ones run. */
function BigSign(p: { text: string; onClose: () => void }) {
  useBackLayerOver(true, p.onClose);
  const box = useRef<HTMLDivElement | null>(null);
  const [fit, setFit] = useState<{ fs: number; run: number } | null>(null);
  useAwake(true);
  useLayoutEffect(() => {
    const size = () => {
      const el = box.current; if (!el) return;
      const land = window.innerWidth > window.innerHeight;
      const W = land ? window.innerWidth : window.innerHeight; const H = land ? window.innerHeight : window.innerWidth;
      el.style.fontSize = '100px';
      const w100 = el.scrollWidth || 1;
      const still = Math.min(H * 0.6, (W * 0.9 * 100) / w100);
      const run = still < H * 0.3;
      const fs = run ? H * 0.5 : still;
      el.style.fontSize = '';
      setFit({ fs, run: run ? Math.max(5, ((w100 * fs) / 100 + W) / 300) : 0 });
    };
    size(); window.addEventListener('resize', size);
    return () => window.removeEventListener('resize', size);
  }, [p.text]);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); p.onClose(); } }; window.addEventListener('keydown', k, true); return () => window.removeEventListener('keydown', k, true); });
  return (
    <div className="sg-full" id="tlBigSign" role="dialog" aria-modal="true" aria-label={p.text} onClick={p.onClose}>
      <div className="sg-rot">
        <div ref={box} className={`sg-led${fit?.run ? ' run' : ''}`} lang={hasThai(p.text) ? 'th' : undefined}
          style={fit ? ({ fontSize: `${fit.fs}px`, ['--run' as string]: `${fit.run}s`, opacity: 1 } as CSSProperties) : { opacity: 0 }}>{tx(p.text)}</div>
        <i className="sg-dots" aria-hidden="true" />
        <span className="sg-hint">{tx("Tap to close")}</span>
      </div>
    </div>
  );
}

/**
 * A typed line into Thai (or into English for a Thai member), at no cost: the phone's own language pack when it has one,
 * otherwise the free MyMemory service. Machine translation, so the page says so and keeps the typed line beside it.
 */
export async function signTranslate(text: string, target: 'th' | 'en', fetchFn: typeof fetch = fetch): Promise<string | null> {
  const source = detectLang(text) ?? 'en';
  if (source === target) return null;
  try {
    const a = await deviceAvailability(source, target);
    // only a pack that is already on the phone: a sign is not worth a language download, and a slow pack must not hold the sign up
    if (a === 'available') { const out = await Promise.race([deviceTranslate(text, source, target), new Promise<null>((r) => { window.setTimeout(() => r(null), 3500); })]); if (out) return out; }
  } catch { /* fall through to the web service */ }
  try {
    const from = /[^\u0000-\u024F]/.test(text) ? source : 'autodetect';
    const res = await fetchFn(`https://api.mymemory.translated.net/get?langpair=${from}%7C${target}&q=${encodeURIComponent(text)}`);
    if (!res.ok) return null;
    const j = (await res.json()) as { responseStatus?: number | string; responseData?: { translatedText?: string } };
    const out = (j.responseData?.translatedText || '').trim();
    return Number(j.responseStatus) === 200 && out && !/^MYMEMORY WARNING/i.test(out) ? out : null;
  } catch { return null; }
}

function SignTool({ th }: { th: boolean }) {
  const [g, setG] = useState(0); const [i, setI] = useState(0);
  const [own, setOwn] = useState(''); const [full, setFull] = useState(false);
  const voice = useVoice('th');
  const [tr, setTr] = useState<{ of: string; out: string } | null>(null);
  const [busy, setBusy] = useState(false); const [miss, setMiss] = useState(false);
  const ph = GROUPS[g].list[Math.min(i, GROUPS[g].list.length - 1)];
  const mine = own.trim();
  const turned = tr && tr.of === mine ? tr.out : '';
  const text = turned || mine || (th ? ph.en : ph.th);
  const into = th ? 'en' : 'th';
  const canTurn = !!mine && !turned && (detectLang(mine) ?? 'en') !== into;
  const turn = async () => {
    if (busy || !mine) return;
    setBusy(true); setMiss(false);
    const out = await signTranslate(mine, into);
    setBusy(false);
    if (out) { setTr({ of: mine, out }); buzz(8); } else setMiss(true);
  };
  return (
    <>
      <div className="tl-body sg">
        <button type="button" className="sg-prev" id="tlSignPrev" onClick={() => { setFull(true); buzz(8); }} aria-label={th ? 'เปิดป้ายเต็มจอ' : tx('Open the sign full screen')}>
          <span className="sg-led" key={text} lang={hasThai(text) ? 'th' : undefined} style={{ ['--n' as string]: cols(text) } as CSSProperties}>{tx(text)}</span><i className="sg-dots" aria-hidden="true" />
        </button>
        {turned ? (
          <p className="sg-mean"><b>{tx(mine)}</b><span>{th ? 'แปลด้วยเครื่อง ใช้ประโยคสั้น ๆ จะแม่นกว่า' : tx('Machine translation. Short, simple lines come out best.')}</span>
            <button type="button" className="sg-hear" onClick={() => setTr(null)}>{th ? 'ใช้ตามที่พิมพ์' : tx('Show as typed')}</button></p>
        ) : mine ? <p className="sg-mean">{miss ? (th ? 'ตอนนี้แปลไม่ได้ ป้ายจะขึ้นตามที่พิมพ์' : tx('Could not translate just now. The sign shows it as typed.')) : th ? 'ข้อความของคุณ ขึ้นป้ายตามที่พิมพ์' : tx('Your own words, shown as typed.')}</p> : (
          <p className="sg-mean"><b>{th ? ph.th : tx(ph.en)}</b>{th ? null : <span>{tx("say “")}{tx(ph.rom)}”</span>}
            {!th && voice ? <button type="button" className="sg-hear" onClick={() => say(ph.th, 'th-TH')} aria-label={tx("Hear it in Thai")}>{tx("Hear it")}</button> : null}</p>
        )}
        <div className="tl-chips sg-groups" role="tablist">
          {GROUPS.map((x, n) => <button key={x.id} type="button" role="tab" aria-selected={n === g && !mine} onClick={() => { setG(n); setI(0); setOwn(''); setTr(null); }}>{th ? x.th : tx(x.en)}</button>)}
        </div>
        <ul className="sg-list" id="tlSignList">
          {GROUPS[g].list.map((x, n) => (
            <li key={x.th}><button type="button" aria-pressed={n === i && !mine} onClick={() => { setI(n); setOwn(''); buzz(6); }}>{th ? x.th : tx(x.en)}</button></li>
          ))}
        </ul>
        <form className="tl-find sg-write" onSubmit={(e) => { e.preventDefault(); if (canTurn) void turn(); }}>
          <input className="sg-own" id="tlSignOwn" value={own} onChange={(e) => { setOwn(e.target.value.slice(0, 80)); setMiss(false); }} enterKeyHint="done"
            placeholder={th ? 'หรือพิมพ์เอง ภาษาไหนก็ได้' : tx('Or type it in your language')} aria-label={th ? 'พิมพ์ข้อความเอง' : tx('Write your own sign, in any language')} />
          {canTurn ? <button type="submit" id="tlSignTurn" disabled={busy}>{busy ? '…' : th ? 'แปลเป็นอังกฤษ' : tx('In Thai')}</button> : null}
        </form>
      </div>
      <div className="tl-foot">
        <PageSay by="kaew" name={th ? 'แก้ว' : tx('Kaew')} lit line={th ? 'หมุนมือถือเป็นแนวนอน แล้วชูเลย' : tx('Turn the phone sideways and hold it up. Pointing works too, but this is classier.')} />
        <div className="tl-btns one"><button type="button" className="td-plan" id="tlSignGo" onClick={() => { setFull(true); buzz(8); }}>{th ? 'ขึ้นป้ายเต็มจอ' : tx('Light it up')}</button></div>
      </div>
      {full ? <BigSign text={text} onClose={() => setFull(false)} /> : null}
    </>
  );
}

// ─────────────────────────── 3. Fake call from Mango ───────────────────────────

type Why = 'seller' | 'date' | 'any';
const WHY: { id: Why; en: string; th: string; say: [string[], string[]]; after: [string, string] }[] = [
  { id: 'seller', en: 'Pushy seller', th: 'คนขายตื๊อ',
    say: [['Hello?', 'Now? I am still at the market.', 'OK, OK. I am coming.'], ['ฮัลโหล', 'ตอนนี้เลยเหรอ ยังอยู่ตลาดอยู่เลย', 'โอเค ๆ เดี๋ยวรีบไป']],
    after: ['Saved you from a wooden frog you would never use.', 'รอดจากกบไม้ที่ซื้อไปก็ไม่ได้ใช้แล้วนะ'] },
  { id: 'date', en: 'Bad date', th: 'เดตไม่เวิร์ก',
    say: [['Hello?', 'Wait, what happened?', 'Do not touch anything. I am on my way.'], ['ฮัลโหล', 'เดี๋ยว เกิดอะไรขึ้น', 'อย่าเพิ่งแตะอะไรนะ กำลังไป']],
    after: ['Bad date? I have seen worse. I have been on worse.', 'เดตพังเหรอ เคยเจอหนักกว่านี้อีก'] },
  { id: 'any', en: 'Anything else', th: 'เรื่องอื่น',
    say: [['Hello?', 'You need me right now?', 'Fine. Ten minutes.'], ['ฮัลโหล', 'ต้องไปตอนนี้เลยเหรอ', 'ได้ ๆ สิบนาทีถึง']],
    after: ['You are welcome. I also do weddings.', 'ไม่เป็นไร งานแต่งก็รับนะ'] },
];
const DELAYS: [number, string, string][] = [[0, 'Now', 'ตอนนี้'], [10, '10 sec', '10 วิ'], [60, '1 min', '1 นาที'], [300, '5 min', '5 นาที']];
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/**
 * One sound file made on the phone: `delay` seconds of near-silence, then the ringtone. A sound that is playing carries on with the
 * screen locked and the phone in a pocket, which a timer on a web page does not, so the wait is part of the sound itself.
 */
export function ringFile(delay: number, ring = 40): Blob {
  const sr = 8000; const n = Math.floor((delay + ring) * sr); const from = Math.floor(delay * sr);
  const buf = new ArrayBuffer(44 + n * 2); const v = new DataView(buf);
  const txt = (o: number, t: string) => { for (let k = 0; k < t.length; k++) v.setUint8(o + k, t.charCodeAt(k)); };
  txt(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); txt(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); txt(36, 'data'); v.setUint32(40, n * 2, true);
  const notes = [1318.5, 1046.5, 1318.5, 1568, 1318.5, 1046.5];
  for (let k = 0; k < n; k++) {
    let out = ((k * 7919) % 5) - 2;                     // too faint to hear; keeps the phone treating it as sound that is playing
    if (k >= from) {
      const t = (k - from) / sr; const bar = t % 2.1; const note = Math.floor(bar / 0.15);
      if (note < notes.length) {
        const u = bar - note * 0.15; const env = Math.min(1, u / 0.008) * Math.exp(-u * 9); const f = notes[note];
        out = (Math.sin(2 * Math.PI * f * t) * 0.62 + Math.sin(4 * Math.PI * f * t) * 0.16) * env * 30000;
      }
    }
    v.setInt16(44 + k * 2, out, true);
  }
  return new Blob([buf], { type: 'audio/wav' });
}
/** The card the lock screen shows while the sound plays: plain "Kring" during the wait, "Mango, Incoming call" once it rings. */
function lockScreen(ringing: boolean, onStop: (() => void) | null) {
  try {
    if (!('mediaSession' in navigator) || typeof MediaMetadata === 'undefined') return;
    const ms = navigator.mediaSession;
    ms.metadata = onStop ? new MediaMetadata(ringing ? { title: 'Mango', artist: 'Incoming call', artwork: [{ src: media('parrots/twins/mango.webp'), sizes: '512x512', type: 'image/webp' }] } : { title: 'Kring', artist: '' }) : null;
    ms.setActionHandler('pause', onStop); ms.setActionHandler('stop', onStop);
  } catch { /* no lock-screen card on this phone */ }
}

function CallTool({ th }: { th: boolean }) {
  const [why, setWhy] = useState(0); const [delayIx, setDelay] = useState(1);
  const [stage, setStage] = useState<'idle' | 'wait' | 'ring' | 'talk' | 'done'>('idle');
  const [left, setLeft] = useState(0); const [sec, setSec] = useState(0);
  useBackLayer(stage !== 'idle', () => leave('idle'));
  const ring = useRef<{ a: HTMLAudioElement; url: string; delay: number } | null>(null);
  const w = WHY[why]; const L = th ? 1 : 0;
  useAwake(stage === 'ring' || stage === 'talk');
  const hush = () => { const r = ring.current; ring.current = null; if (r) { r.a.pause(); URL.revokeObjectURL(r.url); } lockScreen(false, null); buzz(0); };
  const leave = (to: 'idle' | 'talk') => { hush(); setStage(to); };
  useEffect(() => hush, []);
  // the sound is the clock: where it has got to says how long is left, and that holds with the screen locked
  useEffect(() => {
    const r = ring.current;
    if (!r || (stage !== 'wait' && stage !== 'ring')) return undefined;
    const sync = () => {
      const togo = Math.ceil(r.delay - r.a.currentTime);
      if (togo > 0) setLeft(togo); else if (stage === 'wait') { lockScreen(true, () => leave('idle')); setStage('ring'); }
    };
    const over = () => leave('idle');
    sync(); r.a.addEventListener('timeupdate', sync); r.a.addEventListener('ended', over); document.addEventListener('visibilitychange', sync);
    return () => { r.a.removeEventListener('timeupdate', sync); r.a.removeEventListener('ended', over); document.removeEventListener('visibilitychange', sync); };
  }, [stage]);
  useEffect(() => {
    if (stage !== 'ring') return undefined;
    const shake = () => { if (!document.hidden) buzz([500, 180, 500]); };
    shake(); const t = window.setInterval(shake, 2100);
    return () => window.clearInterval(t);
  }, [stage]);
  useEffect(() => {
    if (stage !== 'talk') return undefined;
    setSec(0); const t = window.setInterval(() => setSec((x) => x + 1), 1000);
    return () => window.clearInterval(t);
  }, [stage]);
  const arm = () => {
    hush();
    const delay = DELAYS[delayIx][0]; const url = URL.createObjectURL(ringFile(delay)); const a = new Audio(url);
    ring.current = { a, url, delay }; lockScreen(false, () => leave('idle'));
    void a.play().catch(() => undefined);
    setLeft(delay); setStage('wait'); buzz(8);
  };
  const lines = w.say[L]; const shown = Math.min(lines.length, 1 + Math.floor(sec / 3));

  if (stage === 'wait') {
    return (
      <div className="cl-dark" id="tlCallWait" role="dialog" aria-modal="true" onClick={() => leave('idle')}>
        <p><b>{mmss(left)}</b>{th ? 'ล็อกจอหรือเก็บมือถือได้เลย แตะเพื่อยกเลิก' : tx('Lock the phone or put it away. Tap here to cancel.')}</p>
      </div>
    );
  }
  if (stage === 'ring' || stage === 'talk') {
    const talk = stage === 'talk';
    return (
      <div className={`cl-call${talk ? ' talk' : ''}`} id="tlCallScreen" role="dialog" aria-modal="true" style={{ ['--cl-bg' as string]: `url("${pic('call')}")` }}>
        <div className="cl-who">
          <span className="cl-av" style={mangoFace()} aria-hidden="true" />
          <h3>{tx("Mango")}</h3>
          <p>{talk ? mmss(sec) : th ? 'สายเรียกเข้า' : tx('Incoming call')}</p>
        </div>
        {talk ? (
          <div className="cl-say" aria-live="polite">
            <small>{th ? 'พูดตามนี้' : tx('Say this out loud')}</small>
            {lines.slice(0, shown).map((s, n) => <p key={s} className={n === shown - 1 ? 'now' : ''}>“{tx(s)}”</p>)}
          </div>
        ) : null}
        <div className="cl-keys">
          {talk ? (
            <button type="button" className="cl-k cl-end" id="tlCallEnd" onClick={() => setStage('done')} aria-label={th ? 'วางสาย' : tx('End call')}><i />{th ? 'วางสาย' : tx('End')}</button>
          ) : (
            <>
              <button type="button" className="cl-k cl-end" onClick={() => leave('idle')} aria-label={th ? 'ปฏิเสธ' : tx('Decline')}><i />{th ? 'ปฏิเสธ' : tx('Decline')}</button>
              <button type="button" className="cl-k cl-ans" id="tlCallYes" onClick={() => leave('talk')} aria-label={th ? 'รับสาย' : tx('Answer')}><i />{th ? 'รับสาย' : tx('Answer')}</button>
            </>
          )}
        </div>
      </div>
    );
  }
  return (
    <>
      <div className="tl-body cl">
        <h3>{stage === 'done' ? (th ? 'รอดแล้ว' : tx('You are out.')) : th ? 'อยากหนีจากตรงนี้ไหม' : tx('Need a way out?')}</h3>
        <p className="tl-lead">{stage === 'done' ? (th ? 'เดินออกมาได้เลย ไม่ต้องหันกลับไป' : tx('Keep walking. Do not look back.')) : th ? 'มะม่วงโทรหาคุณ คุณขอโทษแล้วเดินออกมา' : tx('Mango rings your phone. You say sorry and walk away.')}</p>
        <small className="cl-lab">{th ? 'หนีจากอะไร' : tx('What from?')}</small>
        <div className="tl-chips" role="radiogroup">
          {WHY.map((x, n) => <button key={x.id} type="button" role="radio" aria-checked={n === why} onClick={() => { setWhy(n); setStage('idle'); }}>{th ? x.th : tx(x.en)}</button>)}
        </div>
        <small className="cl-lab">{th ? 'ให้ดังเมื่อไหร่' : tx('Ring me in')}</small>
        <div className="tl-chips" role="radiogroup">
          {DELAYS.map((d, n) => <button key={d[0]} type="button" role="radio" aria-checked={n === delayIx} onClick={() => setDelay(n)}>{th ? d[2] : tx(d[1])}</button>)}
        </div>
        <p className="pr-src">{th ? 'ดังผ่านเสียงมีเดีย อย่าลืมเปิดเสียงไว้นะ' : tx('It rings on your media volume, so turn that up.')}</p>
      </div>
      <div className="tl-foot">
        <PageSay by="mango" name={th ? 'มะม่วง' : tx('Mango')} poses={['m_look', 'm_roll', 'm_shrug']} nudge={stage === 'done' ? 1 : 0}
          line={stage === 'done' ? w.after[L] : th ? 'ล็อกจอแล้วเก็บใส่กระเป๋าได้เลย ถึงเวลาเดี๋ยวผมโทรเอง' : tx('Lock it and pocket it. I ring out loud when it is time.')} />
        <div className="tl-btns one"><button type="button" className="td-plan" id="tlCallGo" onClick={arm}>{th ? 'ให้มะม่วงโทรมา' : stage === 'done' ? tx("Ring me again") : tx("Ring me")}</button></div>
      </div>
    </>
  );
}

// ─────────────────────────── the page a tool opens as ───────────────────────────

export function ToolView(p: { th: boolean; tool: ToolId }) {
  return (
    <div className={`td-scroll tl-page tl-p-${p.tool}`} id="pplTool" data-tool={p.tool}>
      <i className="tl-ph" style={{ backgroundImage: `url("${pic(p.tool)}")` }} aria-hidden="true" /><i className="tl-scrim" aria-hidden="true" />
      {p.tool === 'driver' ? <DriverTool /> : p.tool === 'sign' ? <SignTool th={p.th} /> : p.tool === 'call' ? <CallTool th={p.th} /> : p.tool === 'price' ? <PriceTool /> : <WaiTool />}
    </div>
  );
}

// ─────────────────────────── the board: one tile per tool ───────────────────────────

/** Cycles through a short list on a timer; stays on the first item for people who asked for less motion. */
function useCycle(n: number, ms: number): number {
  const [k, setK] = useState(0);
  useEffect(() => {
    if (calm() || n < 2) return undefined;
    const t = window.setInterval(() => { if (!document.hidden) setK((x) => (x + 1) % n); }, ms);
    return () => window.clearInterval(t);
  }, [n, ms]);
  return k;
}
const PRICE_DEMO = ['Fresh coconut', 'Foot massage, 1 hour', 'Tuk-tuk, 1 to 2 km', 'Pad thai, street stall'].map((nm) => PRICES.find((x) => x.name === nm)).filter((x): x is (typeof PRICES)[number] => !!x);

function Face({ t, th }: { t: ToolId; th: boolean }) {
  const k = useCycle(t === 'sign' ? SIGN_DEMO.length : t === 'price' ? PRICE_DEMO.length : 1, t === 'sign' ? 4200 : 2600);
  const place = t === 'driver' ? store.get<Place>(PLACE_KEY) : null;
  const cap = <span className="tb-cap"><i className={`tb-live${t === 'call' || t === 'sign' ? ' pink' : ''}`} />{toolName(th, t)}</span>;
  const ph = <i className="tl-ph" style={{ backgroundImage: `url("${pic(t)}")` }} aria-hidden="true" />;
  if (t === 'driver') {
    return (<>{ph}<i className="tl-sweep" aria-hidden="true" /><i className="tl-shade" aria-hidden="true" />{cap}
      <div className="tl-txt"><b className="dv-mini" lang="th"><span>{place ? `${ASK_TH} ${place.th || place.name}` : `${ASK_TH}โรงแรม…`}</span></b>
        <h3>{place ? tx("Ready to show") : tx("Your hotel, in Thai")}</h3><p>{tx("Big enough to read from the driver's seat.")}</p></div></>);
  }
  if (t === 'sign') {
    const s = SIGN_DEMO[k];
    return (<>{ph}<i className="tl-shade" aria-hidden="true" />{cap}
      <div className="sg-strip" aria-hidden="true"><span className="sg-led" key={k} lang={th ? undefined : 'th'}>{th ? s.en : s.th}</span><i className="sg-dots" /></div>
      <div className="tl-txt"><h3>{th ? 'ชูป้ายแทนคำพูด' : tx('Hold up a Thai sign')}</h3><p key={k} className="tl-swap">{th ? s.th : tx(s.en)}</p></div></>);
  }
  if (t === 'call') {
    return (<>{ph}<i className="tl-shade" aria-hidden="true" />{cap}
      <div className="cl-mini" aria-hidden="true"><i /><i /><span style={mangoFace()} /></div>
      <div className="tl-txt"><h3>{th ? 'มะม่วงโทรมาช่วย' : tx('Mango is calling')}</h3><p>{th ? 'แตะเดียว หนีได้เลย' : tx('A way out in one tap.')}</p></div></>);
  }
  if (t === 'price') {
    const it = PRICE_DEMO[k];
    return (<>{ph}<i className="tl-shade" aria-hidden="true" />{cap}
      <div className="pr-tag" aria-hidden="true"><span key={k}>{priceText(it)}</span></div>
      <div className="tl-txt"><h3>{tx("Is that a fair price?")}</h3><p key={k} className="tl-swap">{tx(it.name).split(/[,，、]/)[0]}</p></div></>);
  }
  return (<>{ph}<i className="tl-shade" aria-hidden="true" />{cap}
    <div className="wa-mark" aria-hidden="true"><i /><i /><i /><b /></div>
    <div className="tl-txt"><h3>{tx("Get the wai right")}</h3><p>{tx("How high, how deep, for whom.")}</p></div></>);
}

export function ToolsBoard(p: { th: boolean; onOpen: (t: ToolId) => void }) {
  const list = toolList(p.th);
  return (
    <div className={`td-scroll tb tl n${list.length}`} id="pplToolsBoard">
      {list.map((t, n) => {
        return <div key={t} className={`tb-t tl-t tl-${t}${n === 0 || list.length < 3 ? ' tb-w' : ''}`} id={`tl_${t}`} {...tap(() => p.onOpen(t))} {...lean}><Face t={t} th={p.th} /></div>;
      })}
    </div>
  );
}
