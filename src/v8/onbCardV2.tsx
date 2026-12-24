/**
 * Onboarding v2 D (switch onb_v2_signup, 5 Dec 2026, Ploy test F8–F10). A new card in two short steps:
 *   1 / 2  nickname (pre-filled from LINE, "a nickname is fine")
 *   2 / 2  one photo ("Use my LINE photo" when LINE gave one with a clear face) + ONE tick (18+ and Kring's rules and policies) → in
 * No gender, no languages, no bio, no Instagram, no face check here: those come later, one at a time, each skippable.
 * Same server calls as the old new-card screen (kr8_save_card with age_ok, the photo face check, kr8_agree_terms 'signup').
 * One language at a time (Thai in Thai mode, English otherwise).
 */
import { tx } from './tx';
import { useEffect, useRef, useState } from 'react';
import './onbCardV2.css';
import { checkProfilePhoto } from './v5Face';
import { gin, type PhotoNo } from './gettingIn';
import { useBackLayer } from './backStack';
import { cardDraft, clearCardDraft, saveCardDraft } from './cardDraft';
import { kxNotePhotoCheck } from './v5Kx';
import { v5AcceptTerms, v5CompressImage, v5ErrCode, v5LogClient, v5SaveCard, v5TakeLinePrefill, V5_TERMS_VERSION } from './v5Live';
import type { V5Card, V5Me } from './v5Live';
import { v5ErrText } from './v5Strings';
import { whoToSave } from './travellerLogic';
import { PHOTO_FACE_MSG } from './V5KxCard';
import { markSignupTab } from './V5GenderAsk';

type Tx = (en: string) => string;
type Txf = (en: string, a: string, b?: string) => string;

export const CARD_V2 = {
  en: { steps: ['Name', 'Photo'], yours: 'Your card', nameH: 'What do your friends call you?', nameS: 'A nickname is fine. No real name or surname needed.',
    fromLine: 'From LINE · you can change it', ph: 'Your nickname', next: 'Next', photoH: 'Add 1 photo that shows your face', photoS: 'So new friends recognise you · change it any time',
    useLine: 'Use my LINE photo', usingLine: 'Using my LINE photo ✓', pick: 'Choose a photo', other: 'Choose another photo', selfie: 'Take a selfie',
    tick: ['I’m 18 or older and agree to Kring!’s ', 'rules', ' and ', 'policies'], go: 'Enter Kring! 🎉', never: 'We never post anything for you',
    needPhoto: 'Add your photo first', needTick: 'Tick the box to continue', checking: 'Checking photo…', saving: 'Saving…', back: 'Back', close: 'Close',
    lineNoFace: 'Your LINE photo doesn’t show your face clearly. Add a photo of you.' },
  th: { steps: ['ชื่อ', 'รูป'], yours: 'การ์ดของคุณ', nameH: 'เพื่อน ๆ เรียกคุณว่าอะไร?', nameS: 'ชื่อเล่นก็ได้ ไม่ต้องใช้ชื่อจริงหรือนามสกุล',
    fromLine: 'ดึงมาจาก LINE แก้ได้', ph: 'ชื่อเล่นของคุณ', next: 'ต่อไป', photoH: 'เพิ่มรูปที่เห็นหน้าคุณ 1 รูป', photoS: 'ให้เพื่อนใหม่จำคุณได้ · เปลี่ยนได้ตลอด',
    useLine: 'ใช้รูปจาก LINE', usingLine: 'ใช้รูปจาก LINE ✓', pick: 'เลือกรูป', other: 'เลือกรูปอื่น', selfie: 'ถ่ายเซลฟี่',
    tick: ['ฉันอายุ 18 ปีขึ้นไป และยอมรับ', 'กติกา', 'และ', 'นโยบาย'], go: 'เข้ากริ๊ง! 🎉', never: 'เราไม่โพสต์อะไรแทนคุณ',
    needPhoto: 'เพิ่มรูปของคุณก่อน', needTick: 'ติ๊กช่องนี้ก่อนนะ', checking: 'กำลังเช็กรูป…', saving: 'กำลังบันทึก…', back: 'ย้อนกลับ', close: 'ปิด',
    lineNoFace: 'รูปใน LINE ยังไม่เห็นหน้าชัด ลองเพิ่มรูปที่เห็นหน้าคุณนะ' },
};
export const cardV2Tx = (lang: string) => (lang === 'th' ? CARD_V2.th : tx(CARD_V2.en));
export const TERMS_URL = '/terms.html';
const BASE = ((import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL) || '/';
export const PRIVACY_URL = '/privacy.html';

export function OnbCardV2(props: { L: Tx; Lf: Txf; uiLang: string; onSaved: (me: V5Me) => void; onClose: () => void; toast: (m: string) => void; uid?: string;
  onAfter: (what: 'share' | 'reel' | 'close' | 'verify', no: number | null) => void }) {
  const { L, Lf } = props;
  const x = cardV2Tx(props.uiLang);
  const defaultLang = ({ th: 'TH', zh: 'ZH', hi: 'HI', ja: 'JA', ko: 'KO' } as Record<string, string>)[props.uiLang] || 'EN';
  const [draft] = useState(() => cardDraft(props.uid));   // typed before a close or a reload
  const [step, setStep] = useState<1 | 2>(draft?.step === 2 && draft.name.trim() ? 2 : 1);
  const [name, setName] = useState(draft?.name || '');
  const [fromLine, setFromLine] = useState(false);
  const [linePic, setLinePic] = useState<string | null>(null);   // the LINE picture, only when it shows a clear face
  const [photo, setPhoto] = useState<string | null>(draft?.photo || null);
  const [verdict, setVerdict] = useState<'ok' | 'error' | 'wait' | null>(draft?.photo ? draft.verdict : null);
  const [refused, setRefused] = useState<{ d: string; why: PhotoNo } | null>(null);   // shown dimmed, never used
  const [waitWhy, setWaitWhy] = useState<PhotoNo>(draft?.why || 'none');
  const g = gin(props.uiLang);
  const [checking, setChecking] = useState(false);
  const [photoMsg, setPhotoMsg] = useState('');
  const [ok, setOk] = useState(false);
  const [need, setNeed] = useState<'' | 'photo' | 'tick'>('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const busyRef = useRef(false);
  const savedRef = useRef(false);
  useEffect(() => { if (!savedRef.current) saveCardDraft({ uid: props.uid, step, name, photo, verdict, why: waitWhy }); }, [props.uid, step, name, photo, verdict, waitWhy]);
  // phone Back: photo step → name step → (the app's own sheet layer) closes the card. Pushed after mount, so it sits above that layer.
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  useBackLayer(mounted && step === 2, () => setStep(1));
  const t0 = useRef(Date.now());
  useEffect(() => { v5LogClient('card_open', 'new_v2'); }, []);
  useEffect(() => {
    const pre = v5TakeLinePrefill();
    if (!pre) return;
    if (pre.name) { setName((n) => n || pre.name); setFromLine(true); }
    if (pre.picture) v5CompressImage(pre.picture, 384, 110000).then(async (d) => {
      const v = await checkProfilePhoto(d, { auto: true });
      if (v === 'ok' || v === 'error') { setLinePic(d); setPhoto((p) => p || d); setVerdict((q) => q || v); }
      else setPhotoMsg(x.lineNoFace);
    }).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const errText = (e: unknown) => { const [k, a] = v5ErrText(typeof e === 'string' ? e : v5ErrCode(e)); return a !== undefined ? Lf(k, a) : L(k); };
  const pick = async (f?: File | null) => {
    if (!f) return;
    setChecking(true); setNeed('');
    try {
      const d = await v5CompressImage(f, 384, 110000);
      let wait = false, neverShows = false;
      const v = await checkProfilePhoto(d, { onWait: (never) => { wait = true; neverShows = never; } });
      if (v === 'ok' || v === 'error') { setPhoto(d); setVerdict(v); setRefused(null); setPhotoMsg(''); setNotice(''); }
      else if (wait) { setPhoto(d); setVerdict('wait'); setWaitWhy(neverShows ? 'child' : v); setRefused(null); setPhotoMsg(''); setNotice(''); v5LogClient('card_photo_no', v, 'v2 wait'); }
      else { setPhoto(null); setVerdict(null); setRefused({ d, why: v }); setPhotoMsg(''); setNotice(''); v5LogClient('card_photo_no', v, 'v2'); }
    } catch (e) { setNotice(errText(e)); } finally { setChecking(false); }
  };
  const close = () => { v5LogClient('card_close', 'new_v2', `step=${step} photo=${photo ? 1 : 0} name=${name.trim() ? 1 : 0} ok=${ok ? 1 : 0}`); props.onClose(); };
  const save = async () => {
    if (busyRef.current || checking) return;
    if (!photo) { setNeed('photo'); return; }
    if (!ok) { setNeed('tick'); return; }
    if (!name.trim()) { setStep(1); return; }
    busyRef.current = true; setBusy(true); setNotice('');
    try {
      const me = await v5SaveCard({ first_name: name.trim(), langs: [defaultLang], bio: '', area: 'Bangkok', who: whoToSave(undefined), photo, age_ok: true });
      if (verdict && verdict !== 'wait') void kxNotePhotoCheck(verdict === 'ok').catch(() => undefined);
      const at = await v5AcceptTerms('signup').catch(() => null);
      if (at && me.card) me.card = { ...me.card, terms_accepted_at: at, terms_version: V5_TERMS_VERSION } as V5Card;
      v5LogClient('card_saved', 'new_v2', `s=${Math.round((Date.now() - t0.current) / 1000)} line_photo=${photo === linePic ? 1 : 0}`);
      savedRef.current = true; clearCardDraft();
      markSignupTab();
      props.onSaved(me);
      const no = (me.card as (V5Card & { member_no?: number }) | null)?.member_no ?? null;
      props.onAfter('verify', no);
    } catch (e) {
      if (v5ErrCode(e) === 'PHOTO_FACE') { setPhoto(null); setVerdict(null); setPhotoMsg(L(PHOTO_FACE_MSG)); }
      else setNotice(errText(e));
    } finally { busyRef.current = false; setBusy(false); }
  };
  const a = (href: string, text: string, id: string) => <a href={href} id={id} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>{text}</a>;
  const initial = [...(name.trim() || '?')][0];
  return (
    <div className="kx-page ocv2" id="sh-v5card" data-v5="card" data-v2="1" lang={props.uiLang === 'th' ? 'th' : 'en'}
      style={{ backgroundImage: `linear-gradient(180deg, rgba(7,6,13,.55) 0%, rgba(7,6,13,.92) 38%, #07060d 70%), url('${BASE}media/board/skyline.jpg')` }}>
      <div className="ocv2-hd">
        {step === 2
          ? <button type="button" className="ocv2-x" aria-label={x.back} id="ocv2Back" onClick={() => setStep(1)}>‹</button>
          : <button type="button" className="ocv2-x" aria-label={x.close} onClick={close}>✕</button>}
        <span className="ocv2-logo">กริ๊ง!</span>
        <span className="ocv2-n" id="ocv2Count">{step} / 2</span>
      </div>
      <ol className="ocv2-steps" id="cardSteps" aria-label={x.steps.join(' · ')}>
        {x.steps.map((s, i) => <li key={s} className={i + 1 < step ? 'done' : i + 1 === step ? 'now' : ''}><i aria-hidden="true" /><span>{s}</span></li>)}
      </ol>
      {step === 1 ? (
        <div className="ocv2-body" id="ocv2Name">
          <div className="ocv2-card" aria-hidden="true">
            {photo ? <img src={photo} alt="" /> : <span className="ocv2-ini">{initial}</span>}
            <b>{name.trim() || x.ph}</b><small>{x.yours}</small>
          </div>
          <h1 className="ocv2-h">{x.nameH}</h1>
          <p className="ocv2-s">{x.nameS}</p>
          <input id="v5Name" className="ocv2-in" maxLength={30} autoComplete="nickname" value={name} placeholder={x.ph} aria-label={x.nameH}
            onChange={(e) => { setName(e.target.value); setFromLine(false); }} onKeyDown={(e) => { if (e.key === 'Enter' && name.trim()) setStep(2); }} />
          {fromLine && name.trim() ? <p className="ocv2-hint" id="ocv2FromLine">{x.fromLine}</p> : null}
          <div className="ocv2-cta kx-cta">
            <button type="button" className="kx-btn" id="ocv2Next" disabled={!name.trim()} onClick={() => setStep(2)}>{x.next}</button>
          </div>
        </div>
      ) : (
        <div className="ocv2-body" id="ocv2Photo">
          <h1 className="ocv2-h">{x.photoH}</h1>
          <p className="ocv2-s">{x.photoS}</p>
          <label className={`ocv2-ph${photo || refused ? ' has' : ''}${refused ? ' dim' : ''}${need === 'photo' ? ' need' : ''}`} id="kxAddPhoto" aria-label={photo ? x.other : x.pick}>
            {photo || refused ? <img src={photo || refused?.d} alt="" /> : <span className="ocv2-plus" aria-hidden="true">+</span>}
            <input type="file" accept="image/*" id="v5Photo" onChange={(e) => { void pick(e.target.files?.[0]); e.currentTarget.value = ''; }} />
          </label>
          {checking ? <p className="ocv2-msg" role="status">{x.checking}</p>
            : refused ? <p className="ocv2-msg bad" id="kxPhotoNeed" role="alert">{g.photoNo[refused.why]}</p>
              : photo && verdict === 'wait' ? <p className="ocv2-msg" id="kxPhotoWait" role="status">{waitWhy === 'none' || waitWhy === 'text' || waitWhy === 'child' ? g.photoWaitNew : g.photoWait}</p>
                : photoMsg ? <p className="ocv2-msg bad" id="kxPhotoNeed" role="alert">{photoMsg}</p> : null}
          <div className="ocv2-picks">
            {linePic ? (
              <button type="button" className={`ocv2-pk${photo === linePic ? ' on' : ''}`} id="ocv2UseLine" onClick={() => { setPhoto(linePic); setVerdict('ok'); setRefused(null); setPhotoMsg(''); setNeed(''); }}>
                <img src={linePic} alt="" />{photo === linePic ? x.usingLine : x.useLine}
              </button>
            ) : null}
            <label className="ocv2-pk" id="kxPhotoGallery">{photo || refused ? x.other : x.pick}<input type="file" accept="image/*" onChange={(e) => { void pick(e.target.files?.[0]); e.currentTarget.value = ''; }} /></label>
            <label className="ocv2-pk" id="kxPhotoSelfie">{x.selfie}<input type="file" accept="image/*" capture="user" onChange={(e) => { void pick(e.target.files?.[0]); e.currentTarget.value = ''; }} /></label>
          </div>
          <label className={`ocv2-tick${need === 'tick' ? ' need' : ''}`} id="ocv2Tick">
            <input type="checkbox" id="v5TermsOk" checked={ok} onChange={(e) => { setOk(e.target.checked); setNeed(''); }} />
            <span id="v5CardTerms">{x.tick[0]}{a(TERMS_URL, x.tick[1], 'ocv2Rules')}{x.tick[2]}{a(PRIVACY_URL, x.tick[3], 'ocv2Policies')}{props.uiLang === 'th' ? 'ของกริ๊ง!' : ''}</span>
          </label>
          {need ? <p className="ocv2-msg bad" id="ocv2Need" role="alert">{need === 'photo' ? x.needPhoto : x.needTick}</p> : null}
          {notice ? <p className="ocv2-msg bad" id="v5CardNotice" role="alert">{notice}</p> : null}
          <div className="ocv2-cta kx-cta">
            <button type="button" className={`kx-btn${!photo || !ok ? ' jf-wait' : ''}`} id="v5SaveCard" disabled={busy || checking} aria-disabled={!photo || !ok || undefined} onClick={() => void save()}>
              {busy ? x.saving : x.go}
            </button>
            <p className="ocv2-never">{x.never}</p>
          </div>
        </div>
      )}
    </div>
  );
}
