import { tx } from './tx';
/**
 * Feature 1 · "Live mint" (approved variant 1A): the N2 neon card builds live while the member types,
 * Instagram / TikTok link sheet, "Card minted!" end screen. N2 = full photo in a glowing neon frame, small name.
 * Also the card used on Me and on other people's profiles (with IG / TikTok pills).
 */
import { useBackLayerOver } from './backStack';
import React, { useEffect, useRef, useState } from 'react';
import './kx.css';
import './go.css';
import { checkProfilePhoto } from './v5Face';
import { gin, type PhotoNo } from './gettingIn';
import { GenderChip, GenderRow, genderPayload, isGender, type Gender } from './V5Gender';
import { OpenToRow, cleanOpenTo, type OpenToKey } from './V5OpenTo';
import { kxNotePhotoCheck, kxSetGender } from './v5Kx';
import { LEVEL_KEY, levelFor, memberNo, parseHandle, socialUrl, type Social } from './kxLogic';
import { kxSetTiktok } from './v5Kx';
import { v5AcceptTerms, v5CompressImage, v5ErrCode, v5LogClient, v5MyTraveller, v5SaveCard, v5SetIgHandle, v5SetOpenTo, v5SetSocialsShown, v5TakeLinePrefill, V5_AREAS, V5_LANGS, V5_TERMS_VERSION } from './v5Live';
import type { V5Card, V5Me } from './v5Live';
import { v5ErrText } from './v5Strings';
import { CardConsentText } from './V5Sheets';
import { TravellerPage, TravellerRow } from './V5Traveller';
import { bcbpFirstName, whoToSave, type TravellerState2 } from './travellerLogic';
import { onbV2 } from './onbV2';
import { peekTravellerProof } from './V5Traveller';
import { BIO_MAX, BIO_MSG, bioProblem } from './bioRules';
import { JoinSteps, FunLine, cardLine, funTx } from './onbFun';

type Tx = (en: string) => string;
type Txf = (en: string, a: string, b?: string) => string;

export const RingGlyph = ({ white, size }: { white?: boolean; size?: number }) => (
  <i className={`kx-rg${white ? ' wh' : ''}`} style={size ? { width: size * 1.25, height: size * 0.8 } : undefined} aria-hidden="true" />
);
export const SocialIcon = ({ kind, size }: { kind: Social; size?: number }) => (
  <i className={kind === 'ig' ? 'kx-ig' : 'kx-tt'} style={size ? { width: size, height: size } : undefined} aria-hidden="true" />
);

const TH_RE = /[\u0E00-\u0E7F]/;
/** 17 Nov (founder): the card badge stays English ("FOUNDING LOCAL"); in Thai mode it adds "· รุ่นแรก" (= first generation). Other languages: English only. */
const foundingThai = (L: Tx) => TH_RE.test(L('New'));
export function foundingBadge(L: Tx, no: number): string {
  return `★ Founding Local${foundingThai(L) ? ' · รุ่นแรก' : ''} #${String(no).padStart(2, '0')}`;
}
/** "LV 1 LOCAL" in the member's language */
export function levelLabel(L: Tx, n: number): string {
  return `LV ${n} ${L(LEVEL_KEY[Math.min(5, Math.max(1, n)) - 1]).toLocaleUpperCase()}`;
}

/** "LV1 Local · 1,000 more Rings → Explorer" / "LV1 โลคอล · อีก 1,000 ริง → นักสำรวจ" */
export function progLine(L: Tx, Lf: (en: string, a: string, b?: string) => string, lv: { n: number; key: string; nextKey: string | null; toNext: number }): string {
  // 4 Dec (visual audit bug 30): "LV1 Newcomer" and "→ Explorer" never split across lines
  const head = `LV${lv.n}\u00a0${L(lv.key)}`;
  return lv.nextKey ? `${head} · ${Lf('{0} more Rings → {1}', lv.toNext.toLocaleString('en-US'), L(lv.nextKey)).replace(' → ', '\u00a0→\u00a0')}` : `${head} · ${L('Top level')}`;
}

/** IG / TikTok pills. Tapping opens instagram.com/<h> or tiktok.com/@<h>; on a phone the OS hands it to the app. */
export function SocialPills(props: { ig?: string | null; tt?: string | null; compact?: boolean; slot?: React.ReactNode; onLinkMissing?: (k: Social) => void }) {
  const pill = (k: Social, h: string) => (
    <a key={k} className="kx-pill" data-social={k} href={socialUrl(k, h)} target="_blank" rel="noopener noreferrer nofollow" onClick={(e) => e.stopPropagation()}>
      <SocialIcon kind={k} /><span>@{h}</span>
    </a>
  );
  if (!props.ig && !props.tt && !props.slot) return null;
  return (
    <div className={`kx-links${props.compact ? ' compact' : ''}`}>
      {props.ig ? pill('ig', props.ig) : null}
      {props.tt ? pill('tt', props.tt) : null}
      {props.slot}
    </div>
  );
}

export interface NeonCardProps {
  /** shown only when the member switched "Show on my card" on */
  gender?: string | null;
  L: Tx; photo: string | null; name: string; level: number; no: number | null; ig?: string | null; tt?: string | null;
  size?: 'mint' | 'me' | 'hero'; tilt?: boolean; compact?: boolean; pts?: [string, string] | null; slot?: React.ReactNode; children?: React.ReactNode; id?: string; sub?: string;
  /** Founding Local number (first 50 members with an approved Reel): a permanent mark on the card. */
  founding?: number | null;
  /** I (15 Nov): level progress as ONE continuous bar + one line ("LV1 Local · 1,000 more Rings → Explorer"). Segments looked like a photo carousel. */
  prog?: { pct: number; line: string } | null;
}
const smoothOk = (): boolean => { try { return !window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return true; } };

/** The locked N2 card: photo full-bleed, neon pink frame, LV badge + #number on top, small name, 5-step bar, social pills. */
export function NeonCard(p: NeonCardProps) {
  return (
    <div className={`kx-n2 ${p.size || 'me'}${p.tilt ? ' tilt' : ''}`} id={p.id} style={p.photo ? { backgroundImage: `url('${p.photo}')` } : undefined} data-level={p.level}>
      {!p.photo ? <span className="kx-n2-ph" aria-hidden="true">{(p.name || '?').trim().charAt(0).toUpperCase() || '?'}</span> : null}
      <div className="kx-n2-top"><span className={`kx-lv${TH_RE.test(levelLabel(p.L, p.level)) ? ' thai' : ''}`}>⚡ {levelLabel(p.L, p.level)}</span>{p.no ? <span className="kx-id">{memberNo(p.no)}</span> : null}</div>
      <div className="kx-n2-b">
        {p.founding ? <div className={`kx-fl${foundingThai(p.L) ? ' thai' : ''}`} data-founding={p.founding}>{foundingBadge(p.L, p.founding)}</div> : null}
        <div className="kx-nm">{p.name || ' '}</div>
        {p.sub ? <div className="kx-sub">{p.sub}</div> : null}
        {p.gender ? <div className="kx-grow"><GenderChip L={p.L} gender={p.gender} /></div> : null}
        {p.prog ? (
          <div className="kx-prog" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p.prog.pct)} aria-label={p.prog.line}>
            <div className={`kx-prog-l${TH_RE.test(p.prog.line) ? ' thai' : ''}`}><RingGlyph /><span>{p.prog.line}</span></div>
            <div className="kx-prog-t"><i style={{ width: `${Math.max(3, Math.min(100, p.prog.pct))}%` }} /></div>
          </div>
        ) : (
          <div className="kx-prog" aria-hidden="true"><div className="kx-prog-t"><i style={{ width: `${Math.min(100, Math.max(1, p.level) * 20)}%` }} /></div></div>
        )}
        <SocialPills ig={p.ig} tt={p.tt} slot={p.slot} compact={p.compact} />
      </div>
      {p.children}
    </div>
  );
}

/** Small bottom sheet: one @username field, "or paste your profile link", error state. */
export function LinkSheet(props: { L: Tx; kind: Social; value: string | null; busy?: boolean; onSave: (h: string | null) => Promise<string | null | void>; onClose: () => void }) {
  useBackLayerOver(true, props.onClose);
  const { L } = props;
  const [v, setV] = useState(props.value || '');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const inRef = useRef<HTMLInputElement>(null);
  useEffect(() => { const t = setTimeout(() => inRef.current?.focus(), 80); return () => clearTimeout(t); }, []);
  const name = props.kind === 'ig' ? 'Instagram' : 'TikTok';
  const save = async (raw: string) => {
    const r = parseHandle(props.kind, raw);
    if (!r.ok) {
      setErr(r.error === 'WRONG_SITE' ? (props.kind === 'ig' ? L('That’s a TikTok link. Paste your Instagram link here.') : L('That’s an Instagram link. Paste your TikTok link here.'))
        : L('Use letters, numbers, . and _ only'));
      return;
    }
    setBusy(true);
    try { await props.onSave(r.handle); } catch (e) { const [k] = v5ErrText(v5ErrCode(e)); setErr(v5ErrCode(e) === 'BAD_HANDLE' ? L('Use letters, numbers, . and _ only') : L(k)); }
    finally { setBusy(false); }
  };
  const paste = async () => {
    try {
      const t = await navigator.clipboard.readText();
      if (t) { setV(t.trim()); setErr(''); const r = parseHandle(props.kind, t); if (r.ok && r.handle) setV(r.handle); }
    } catch { inRef.current?.focus(); }
  };
  const shown = v.replace(/^@/, '');
  return (
    <>
      <div className="kx-dim" onClick={props.onClose} />
      <div className="kx-lsheet" id={`kxLink-${props.kind}`} role="dialog" aria-label={name}>
        <div className="kx-grab" />
        <h2><SocialIcon kind={props.kind} size={34} />{props.kind === 'ig' ? L('Link Instagram') : L('Link TikTok')}</h2>
        <label className={`kx-fld${err ? ' bad' : ''}`}>
          <em>@</em>
          <input ref={inRef} id={`kxHandle-${props.kind}`} value={shown} autoCapitalize="none" autoCorrect="off" spellCheck={false} inputMode="url" maxLength={120}
            aria-invalid={!!err} placeholder={L('username')} onChange={(e) => { setV(e.target.value); setErr(''); }}
            onKeyDown={(e) => { if (e.key === 'Enter') void save(v); }} />
          <button type="button" className="kx-paste" onClick={() => void paste()}>{L('Paste')}</button>
        </label>
        {err ? <p className="kx-err" role="alert" id="kxHandleErr">{err}</p> : <p className="kx-hint">{L('or paste your profile link')}</p>}
        <button type="button" className="kx-btn" id={`kxLinkSave-${props.kind}`} disabled={busy || props.busy} onClick={() => void save(v)}>
          {busy ? '…' : props.kind === 'ig' ? L('Link Instagram') : L('Link TikTok')}
        </button>
        {props.value ? <button type="button" className="kx-unlink" onClick={() => void save('')}>{L('Unlink')}</button> : null}
      </div>
    </>
  );
}

const Confetti = () => (
  <div className="kx-confetti" aria-hidden="true">
    {[['6%', '18%', 'cy', 30], ['90%', '14%', 'pk', -40], ['93%', '50%', 'gd', 70], ['4%', '60%', 'pu', -20], ['82%', '73%', 'cy', 15], ['18%', '74%', 'pk', 50]].map(([l, t, c, r], i) => (
      <i key={i} className={`c-${c}`} style={{ left: l as string, top: t as string, transform: `rotate(${r}deg)` }} />
    ))}
    {[['6%', '36%', 18], ['91%', '30%', 24], ['87%', '67%', 13], ['14%', '11%', 12]].map(([l, t, s], i) => (
      <b key={i} style={{ left: l as string, top: t as string, fontSize: s as number }}>✦</b>
    ))}
  </div>
);

/**
 * Make / edit your card. New members: photo + first name + IG/TikTok + 18+ → "Mint my card" → "Card minted!".
 * Editing: same live card, plus the optional fields, "Save my card".
 */
/** 20 Nov (founder): a card photo must show one clear face — no objects, scenery, screenshots or group photos, never "used anyway" */
export const PHOTO_FACE_MSG = 'Use a clear photo of your face 🙂';

export function V5MintSheet(props: {
  L: Tx; Lf: Txf; card: (V5Card & { tiktok_handle?: string | null; member_no?: number | null; gender?: string | null; show_gender?: boolean | null }) | null; uiLang: string;
  onSaved: (me: V5Me) => void; onClose: () => void; toast: (m: string) => void; onAfter: (what: 'share' | 'reel' | 'close' | 'verify', no: number | null) => void;
  /** 16 Nov: the saved photo shows no clear face, so a new one is required before saving */
  photoFix?: boolean;
  /** 0138: open the traveller page at once (a ding: /app/?tab=me&open=traveller) */
  openTraveller?: boolean;
  /** 0138: tests / harness only — replaces the server read of the traveller state */
  loadTraveller?: () => Promise<TravellerState2 | null>;
  /** onboarding v2: a new member has someone to say hi to right after the card (inviter / this week's host) */
  greet?: boolean;
  /** screenshot harness only (funnel-harness.html): open on the "Card minted!" screen */
  harnessMinted?: { no: number | null; name?: string; photo?: string | null };
  /** 0183 batch: interests on the edit screen (chips + "Edit" opens the interests sheet on top) */
  interests?: string[];
  interestLabel?: (k: string) => string;
  onInterests?: () => void;
  /** the member's level (LV chip on the edit screen) */
  level?: number;
}) {
  const { L, Lf, card } = props;
  const isNew = !card;
  const defaultLang = ({ th: 'TH', zh: 'ZH', hi: 'HI', ja: 'JA', ko: 'KO' } as Record<string, string>)[props.uiLang] || 'EN';
  const ob = onbV2(props.uiLang);
  /** onboarding v2: a boarding pass / TDAC read before sign-in waits on this phone; the pass also pre-fills the first name */
  const [travProof] = useState(() => (isNew ? peekTravellerProof() : null));
  const [name, setName] = useState(props.harnessMinted?.name || card?.first_name || (travProof?.kind === 'bcbp' ? bcbpFirstName(travProof.raw) : ''));
  const [langs, setLangs] = useState<string[]>(card?.langs?.length ? card.langs : [defaultLang]);
  const [bio, setBio] = useState(card?.bio || '');
  const [bioErr, setBioErr] = useState('');
  const onBio = (v: string) => { setBio(v); if (bioErr) { const bp = bioProblem(v); setBioErr(bp ? L(BIO_MSG[bp]) : ''); } };
  // 0090: while "show on my card" is off the handles live in *_hidden; the owner still sees and edits them
  const [ig, setIg] = useState<string | null>(card?.ig_handle || card?.ig_handle_hidden || null);
  const [tt, setTt] = useState<string | null>(card?.tiktok_handle || card?.tiktok_handle_hidden || null);
  const socialsWas = card?.show_socials !== false;
  const [showSocials, setShowSocials] = useState<boolean>(socialsWas);
  const [area, setArea] = useState(card?.area || 'Bangkok');
  // optional, never pre-filled: a new card starts with nothing chosen and "show" off
  const [gender, setGender] = useState<Gender | null>(isGender(card?.gender) ? card.gender : null);
  const [showGender, setShowGender] = useState<boolean>(isGender(card?.gender) && card?.show_gender === true);
  // m256 (People tab Variant B): what I'm open to, edited here on an existing card
  const openWas = cleanOpenTo(card?.open_to);
  const [openTo, setOpenTo] = useState<OpenToKey[]>(openWas);
  // 0138 (19 Nov, founder): members can no longer pick "traveller" themselves; the card keeps what it is and the traveller
  // tag is asked for with a passport photo (TravellerPage). The server guard keeps who as it was anyway.
  const who = whoToSave(card?.who);
  const [trav, setTrav] = useState<TravellerState2 | null>(null);
  const [travOpen, setTravOpen] = useState(!isNew && !!props.openTraveller);
  useEffect(() => {
    if (isNew) return;
    let on = true;
    void (props.loadTraveller || v5MyTraveller)().then((s) => { if (on) setTrav(s); }).catch(() => undefined);
    return () => { on = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isNew]);
  const [photo, setPhoto] = useState<string | null>(props.harnessMinted?.photo || null);
  /** did the face check run on `photo`? 'error' = it could not (old phone, model failed to load); 'review' = fix4 2nd refused
   *  photo, accepted anyway. Both are saved as unchecked, so the admin looks at them by eye. */
  const [photoVerdict, setPhotoVerdict] = useState<'ok' | 'error' | 'review' | 'wait' | null>(null);
  /** m477: the refused photo (shown dimmed, never saved) and why; `waitWhy` = why the waiting one was refused */
  const [refused, setRefused] = useState<{ d: string; why: PhotoNo } | null>(null);
  const [waitWhy, setWaitWhy] = useState<PhotoNo>('none');
  const g = gin(props.uiLang);
  /** fix4: refused photos on this card so far (2 strikes: the 2nd one is accepted and marked for review) */
  const photoFails = useRef(0);
  const [photoNote, setPhotoNote] = useState('');
  const [checking, setChecking] = useState(false);
  const [photoMsg, setPhotoMsg] = useState(props.photoFix ? 'Kring is for real people. Add a photo where your face is clearly visible.' : '');
  const [ageOk, setAgeOk] = useState(false);
  /** 0079: explicit agreement to the Terms (incl. promotion use) on a new card, like other apps */
  const [termsOk, setTermsOk] = useState(false);
  const [more, setMore] = useState(!isNew);
  const [genderMiss, setGenderMiss] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [link, setLink] = useState<Social | null>(null);
  const [minted, setMinted] = useState<{ no: number | null } | null>(props.harnessMinted ? { no: props.harnessMinted.no } : null);
  const busyRef = useRef(false);
  /** 18 Nov (makecard-1): the card screen had no events, so nobody could see where new members stop. Activity only (not errors). */
  useEffect(() => { if (isNew) v5LogClient('card_open', 'new'); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);
  const closeNew = () => {
    if (isNew) v5LogClient('card_close', 'new', `photo=${photo ? 1 : 0} name=${name.trim() ? 1 : 0} ok=${ageOk && termsOk ? 1 : 0} ig=${ig || tt ? 1 : 0}`);
    props.onClose();
  };
  useEffect(() => {
    if (card) return;
    // visitor Me (5 Dec): the first name typed on the signed-out Me card waits on this phone; used once, never over a typed name
    try { const vm = (localStorage.getItem('kr8_vm_name') || '').trim().slice(0, 30); localStorage.removeItem('kr8_vm_name'); if (vm) setName((n) => n || vm); } catch { /* private */ }
    const pre = v5TakeLinePrefill();
    if (!pre) return;
    if (pre.name) setName((n) => n || pre.name);
    if (pre.picture) v5CompressImage(pre.picture, 384, 110000).then(async (d) => {
      // the LINE picture is used only when it shows a clear face (many are helmets, pets or scenery)
      const v = await checkProfilePhoto(d, { auto: true });
      if (v === 'ok' || v === 'error') { setPhoto((p) => p || d); setPhotoVerdict((x) => x || v); }
      else setPhotoMsg('Your LINE photo doesn’t show your face clearly. Add a photo of you.');
    }).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const errText = (e: unknown) => { const [k, a] = v5ErrText(typeof e === 'string' ? e : v5ErrCode(e)); return a !== undefined ? Lf(k, a) : L(k); };
  const shownPhoto = photo || refused?.d || card?.photo_wait || card?.photo || '';
  const redo = !!card?.photo_redo && !photo && !refused;   // m477: the waiting photo was not published
  const waitLine = photo && photoVerdict === 'wait' ? (waitWhy === 'none' || waitWhy === 'text' || waitWhy === 'child' ? g.photoWaitNew : g.photoWait) : '';
  const needPhoto = isNew && !photo;   // 4 Dec (founder): photo first, then Create card
  const [photoNudge, setPhotoNudge] = useState(0);
  const nudgePhoto = () => {
    setPhotoNudge((n) => n + 1);
    const el = document.getElementById('kxAddPhoto') || document.querySelector('.kx-mint-card');
    el?.scrollIntoView?.({ block: 'center', behavior: smoothOk() ? 'smooth' : 'auto' });
    el?.classList.remove('jf-nudge'); void (el as HTMLElement | null)?.offsetWidth; el?.classList.add('jf-nudge');
  };
  const pick = async (f?: File | null) => {
    if (!f) return;
    setChecking(true);
    try {
      const d = await v5CompressImage(f, 384, 110000);
      let wait = false, neverShows = false;
      const v = await checkProfilePhoto(d, { onWait: (never) => { wait = true; neverShows = never; } });
      // 'error' = the server could not answer (outage): accepted, the server checks it again later
      if (v === 'ok' || v === 'error') { setPhoto(d); setPhotoVerdict(v); setRefused(null); setPhotoMsg(''); setPhotoNote(''); setNotice(''); }
      else if (wait) {   // m477: the 2nd refused photo is taken, hidden until the face check
        setPhoto(d); setPhotoVerdict('wait'); setWaitWhy(neverShows ? 'child' : v); setRefused(null); setPhotoMsg(''); setPhotoNote(''); setNotice('');
        v5LogClient('card_photo_no', v, `wait${isNew ? '' : ' edit'}`);
      } else {
        photoFails.current++;
        setPhoto(''); setPhotoVerdict(null); setRefused({ d, why: v }); setPhotoMsg(''); setPhotoNote('');
        v5LogClient('card_photo_no', v, `try${photoFails.current}${isNew ? '' : ' edit'}`);
      }
    } catch (e) { setNotice(errText(e)); } finally { setChecking(false); }
  };
  const toggleLang = (l: string) => setLangs((prev) => (prev.includes(l) ? prev.filter((x) => x !== l) : prev.length >= 6 ? prev : [...prev, l]));
  // For an existing card the handle is saved at once; for a new card it is saved right after the card is minted.
  const saveHandle = async (kind: Social, h: string | null) => {
    if (!isNew) {
      const saved = kind === 'ig' ? await v5SetIgHandle(h || '') : await kxSetTiktok(h || '');
      if (kind === 'ig') setIg(saved || null); else setTt(saved || null);
      props.toast(saved ? Lf('{0} linked', kind === 'ig' ? 'Instagram' : 'TikTok') : L('Unlinked'));
    } else if (kind === 'ig') setIg(h); else setTt(h);
    setLink(null);
  };
  const save = async () => {
    if (busyRef.current) return;
    if (checking) return;
    if ((isNew || props.photoFix) && !photo) { setPhotoMsg(photoMsg || 'Add a photo where your face is clearly visible.'); return setNotice(''); }
    if (!name.trim()) return setNotice(L('Add your first name.'));
    // 0183: no phone numbers, links or LINE IDs in the bio (the server checks the same)
    { const bp = bioProblem(bio); if (bp) { setMore(true); setBioErr(L(BIO_MSG[bp])); setTimeout(() => document.getElementById('v5Bio')?.focus(), 30); return setNotice(''); } }
    if (!langs.length) return setNotice(L('Pick at least one language.'));
    // makecard-1: one tick on a new card covers both (18+ and Terms); both are still sent / recorded separately below
    // 26 Nov (founder): "I am" is required on a new card
    // 4 Dec (visual audit bug 10): the message sits under the "I am" buttons (GenderRow), which scroll into view; nothing at the bottom
    if (isNew && !gender) { setGenderMiss(true); setTimeout(() => document.getElementById('kxGender')?.scrollIntoView({ block: 'center', behavior: smoothOk() ? 'smooth' : 'auto' }), 30); return setNotice(''); }
    if (isNew && (!ageOk || !termsOk)) return setNotice(L('Please confirm you’re 18+ and agree to the Terms.'));
    busyRef.current = true;
    setBusy(true);
    try {
      const me = await v5SaveCard({ first_name: name.trim(), langs, bio: bio.trim(), area, who, photo, age_ok: ageOk });
      // audit P1-1: tell the server whether the face check really ran on this photo (never blocks the save)
      if (photo && photoVerdict && photoVerdict !== 'wait') void kxNotePhotoCheck(photoVerdict === 'ok').catch(() => undefined);
      // 0079: only the new-card checkbox counts as agreeing here; existing members agree in the "We updated our Terms" dialog
      if (isNew && termsOk) {
        const at = await v5AcceptTerms('signup').catch(() => null);
        if (at && me.card) me.card = { ...me.card, terms_accepted_at: at, terms_version: V5_TERMS_VERSION };
      }
      // gender is its own small call so the card is saved even if this one fails; only sent when something changed
      const gp = genderPayload(gender, showGender);
      if (gp.gender !== (isGender(card?.gender) ? card.gender : null) || gp.show !== (card?.show_gender === true)) {
        try { const r = await kxSetGender(gp.gender, gp.show); if (me.card) me.card = { ...me.card, gender: r.gender, show_gender: r.show_gender } as V5Card; }
        catch { props.toast(L('Card saved. We couldn’t save “I am” this time, try again from Edit profile.')); }
      } else if (me.card) me.card = { ...me.card, gender: gp.gender, show_gender: gp.show } as V5Card;
      if (isNew) {
        let linkErr = '';
        if (ig) { try { const h = await v5SetIgHandle(ig); if (me.card) me.card = { ...me.card, ig_handle: h }; } catch (e) { linkErr = errText(e); setIg(null); } }
        if (tt) { try { const h = await kxSetTiktok(tt); if (me.card) me.card = { ...me.card, tiktok_handle: h } as V5Card; } catch (e) { linkErr = errText(e); setTt(null); } }
        if (linkErr) props.toast(linkErr);
        if (!showSocials && (ig || tt)) { try { const r = await v5SetSocialsShown(false); if (me.card) me.card = { ...me.card, ...r } as V5Card; } catch { /* stays shown; the switch is in Edit profile */ } }
        props.onSaved(me);
        // 17 Nov (founder): the 3-second face check comes right after the card photo, while the member is still here
        const no = (me.card as (V5Card & { member_no?: number }) | null)?.member_no ?? null;
        if (photo && (me.card?.photo || me.card?.photo_wait)) { props.toast(L('Card saved · กริ๊ง!')); props.onAfter('verify', no); }
        else setMinted({ no });
      } else {
        if (showSocials !== socialsWas) {
          try { const r = await v5SetSocialsShown(showSocials); if (me.card) me.card = { ...me.card, ...r } as V5Card; }
          catch (e) { props.toast(errText(e)); }
        }
        if (openTo.join() !== openWas.join()) {
          try { const r = await v5SetOpenTo(openTo); if (me.card) me.card = { ...me.card, open_to: cleanOpenTo(r) } as V5Card; }
          catch (e) { props.toast(errText(e)); }
        } else if (me.card) me.card = { ...me.card, open_to: openWas } as V5Card;
        props.toast(L('Card saved · กริ๊ง!'));
        props.onSaved(me);
        // a new card photo on a member without the ✓: check the face against it now
        props.onAfter(photo && !card?.verified ? 'verify' : 'close', card?.member_no ?? null);
      }
    } catch (e) {
      // 20 Nov: the server refuses a photo that was never face-checked (or failed): ask for a new one, not a dead end
      if (v5ErrCode(e) === 'PHOTO_FACE') { setPhoto(''); setPhotoVerdict(null); setPhotoMsg(PHOTO_FACE_MSG); setNotice(''); }
      else if (v5ErrCode(e) === 'BAD_BIO') { setMore(true); setBioErr(L('Keep it short, with no phone numbers, links or LINE IDs.')); setNotice(''); }
      else setNotice(errText(e));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  if (minted) {
    const lv = levelFor(0);
    return (
      <div className="kx-page kx-minted" id="kxMinted">
        <div className="kx-halo" /><div className="kx-burst" /><Confetti />
        <button type="button" className="kx-x" aria-label={L('Close')} onClick={() => props.onAfter('close', minted.no)}>✕</button>
        <h1 className="kx-mt-h">{L('Card minted!')}</h1>
        <div className="kx-mt-card">
          <NeonCard L={L} photo={shownPhoto || null} name={name.trim()} level={1} no={minted.no} ig={ig} tt={tt} size="hero" tilt
            prog={{ pct: lv.pct, line: progLine(L, Lf, lv) }} />
        </div>
        {/* 4 Dec (visual audit bug 7): never a raw "#—": with no member number yet the line is left out */}
        {minted.no ? <p className="kx-mt-st">{who === 'local' ? L('You’re a Bangkok local') : L('You’re on Kring')} <b>{memberNo(minted.no)}</b></p> : null}
        <div className="kx-mt-acts">
          <button type="button" className="kx-btn" id="kxFirstReel" onClick={() => props.onAfter('reel', minted.no)}>{L('Post my first Reel')}</button>
          <button type="button" className="kx-btn ghost" id="kxShareCard" onClick={() => props.onAfter('share', minted.no)}>{L('Share my card')}</button>
          <p className="kx-mt-tip">{L('A clip you already have works')}</p>
        </div>
      </div>
    );
  }

  const lv = 1;
  const card0 = card;   // the new-card screen below still reads it (TS narrows `card` after the edit branch)
  if (!isNew) {
    // 0183 batch (founder): "Your Kring card" edit screen. No neon frame: the photo full-bleed on top (soft fade into the page),
    // the name over the photo's bottom with quiet LV / member-number chips, then plain borderless fields.
    const lvN = props.level ?? lv;
    const tags = (props.interests || []).slice(0, 8);
    const err = (m: string) => <p className="kx-err">{m}</p>;
    return (
      <div className="kx-page kx-mint kx-edit" id="sh-v5card" data-v5="card">
        <div className={`kx-cover${shownPhoto ? '' : ' empty'}${refused ? ' dim' : ''}`} id="kxCover" style={shownPhoto ? { backgroundImage: `url('${shownPhoto}')` } : undefined}>
          {!shownPhoto ? <span className="kx-cover-ph" aria-hidden="true">{(name || '?').trim().charAt(0).toUpperCase() || '?'}</span> : null}
          <div className="kx-cover-top">
            <button type="button" className="kx-gl" aria-label={L('Close')} onClick={closeNew}>✕</button>
            <h1>{L('Your Kring card')}</h1>
            <label className="kx-gl" aria-label={shownPhoto ? L('Change photo') : L('Add photo')}>
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>
              <input type="file" accept="image/*" id="v5Photo" onChange={(e) => { void pick(e.target.files?.[0]); e.currentTarget.value = ''; }} />
            </label>
          </div>
          <div className="kx-cover-b">
            <div className="kx-cover-nm">{name.trim() || L('Your first name')}</div>
            <div className="kx-cover-chips"><span className={TH_RE.test(levelLabel(L, lvN)) ? 'thai' : ''}>⚡ {levelLabel(L, lvN)}</span>{card?.member_no ? <span>{memberNo(card.member_no)}</span> : null}</div>
          </div>
        </div>
        {(checking || photoMsg || refused || redo) ? (
          <div className="kx-photo-need" id="kxPhotoNeed" role="status" aria-live="polite">
            <p>{checking ? L('Checking photo…') : refused ? g.photoNo[refused.why] : redo ? g.photoRedo : L(photoMsg)}</p>
            {!checking ? (
              <div className="kx-photo-btns">
                <label className="kx-btn" id="kxPhotoSelfie">{L('Take a selfie now')}<input type="file" accept="image/*" capture="user" onChange={(e) => { void pick(e.target.files?.[0]); e.currentTarget.value = ''; }} /></label>
                <label className="kx-btn ghost" id="kxPhotoGallery">{L('Choose another photo')}<input type="file" accept="image/*" onChange={(e) => { void pick(e.target.files?.[0]); e.currentTarget.value = ''; }} /></label>
              </div>
            ) : null}
          </div>
        ) : null}
        {!checking && !photoMsg && photoNote ? <p className="kx-photo-line" id="kxPhotoReview" role="status" aria-live="polite">{L(photoNote)}</p> : null}
        {!checking && waitLine ? <p className="kx-photo-line" id="kxPhotoWait" role="status">{waitLine}</p> : null}
        <div className="kx-eform">
          <label className="kx-ef">
            <small>{L('First name')}</small>
            <input id="v5Name" maxLength={30} autoComplete="given-name" value={name} onChange={(e) => setName(e.target.value)} placeholder={L('Your first name')} aria-label={L('First name')} />
          </label>
          <label className={`kx-ef${bioErr ? ' bad' : ''}`}>
            <small>{L('Bio')}<i>{bio.trim().length}/{BIO_MAX}</i></small>
            <input id="v5Bio" maxLength={BIO_MAX} value={bio} onChange={(e) => onBio(e.target.value)} placeholder={L('One short line about you')} aria-label={L('Bio')} aria-invalid={!!bioErr} />
          </label>
          {bioErr ? <p className="kx-err kx-ef-err" id="v5BioErr" role="alert">{bioErr}</p> : null}
          {(['ig', 'tt'] as Social[]).map((k) => {
            const h = k === 'ig' ? ig : tt;
            return (
              <button type="button" key={k} className={`kx-ef kx-ef-row${h ? ' on' : ''}`} id={k === 'ig' ? 'kxIgRow' : 'kxTtRow'} onClick={() => setLink(k)}>
                <small>{k === 'ig' ? tx("Instagram") : tx("TikTok")}</small>
                <span className="v"><SocialIcon kind={k} size={20} />{h ? <em>@{h}</em> : <em className="ph">{L('Link')}</em>}</span><b aria-hidden="true">›</b>
              </button>
            );
          })}
          {ig || tt ? (
            <label className="kx-gshow kx-sshow kx-ef-sw" id="kxSocialsShow">
              <input type="checkbox" id="kxSocialsShowBox" checked={showSocials} disabled={busy} onChange={(e) => setShowSocials(e.target.checked)} />
              <i aria-hidden="true" /><span>{L('Show my Instagram & TikTok on my card')}</span>
            </label>
          ) : null}
          {(ig || tt) && !showSocials ? <p className="kx-gnote" id="kxSocialsNote">{L('Off: only you can see them.')}</p> : null}
          {props.onInterests ? (
            <button type="button" className="kx-ef kx-ef-row" id="kxInterestsRow" onClick={props.onInterests}>
              <small>{L('Interests')}</small>
              <span className="v tags">{tags.length ? tags.map((k) => <i key={k}>{props.interestLabel ? props.interestLabel(k) : k}</i>) : <em className="ph">{L('Add interests')}</em>}</span><b aria-hidden="true">›</b>
            </button>
          ) : null}
          <div className="kx-ef">
            <small>{L('Languages you speak')}</small>
            <div className="kx-chips kx-ef-chips" role="group">
              {V5_LANGS.map((l) => (
                <button key={l} type="button" data-lang={l} aria-pressed={langs.includes(l)} className={langs.includes(l) ? 'on' : ''} onClick={() => toggleLang(l)}>{l}</button>
              ))}
            </div>
          </div>
          <label className="kx-ef">
            <small>{L('Your area')}</small>
            <select id="v5Area" value={area} onChange={(e) => setArea(e.target.value)}>
              {V5_AREAS.map((a) => <option key={a} value={a}>{a === 'Bangkok' ? L('All Bangkok') : L(a)}</option>)}
            </select>
          </label>
          <div className="kx-ef kx-ef-plain"><GenderRow L={L} value={gender} show={showGender} disabled={busy} onChange={(g, sh) => { setGender(g); setShowGender(sh); }} /></div>
          <div className="kx-ef kx-ef-plain" id="kxOpenTo"><OpenToRow L={L} value={openTo} onChange={setOpenTo} disabled={busy} label={L('Open to')} /></div>
          <div className="kx-ef kx-ef-plain"><TravellerRow L={L} lang={props.uiLang} state={trav} cardWho={card?.who} onOpen={() => setTravOpen(true)} /></div>
          {notice && err(notice)}
        </div>
        <div className="kx-cta">
          <button type="button" className="kx-btn" id="v5SaveCard" disabled={busy || checking} aria-busy={checking || busy} onClick={() => void save()}>
            {busy ? L('Saving…') : checking ? L('Checking photo…') : L('Save my card')}
          </button>
        </div>
        {link && <LinkSheet L={L} kind={link} value={link === 'ig' ? ig : tt} onSave={(h) => saveHandle(link, h)} onClose={() => setLink(null)} />}
        {travOpen ? <TravellerPage L={L} lang={props.uiLang} cardName={name} state={trav} cardWho={card?.who} onClose={() => setTravOpen(false)} onSent={(s) => setTrav(s)} /> : null}
      </div>
    );
  }
  return (
    <div className={`kx-page kx-mint${isNew ? ' ob-new' : ''}`} id="sh-v5card" data-v5="card">
      <div className="kx-hd">
        <button type="button" className="kx-x" aria-label={L('Close')} onClick={closeNew}>✕</button>
        <h1>{isNew ? L('Make your card') : L('Your Kring card')}</h1>
        <span className="kx-st" />
      </div>
      {isNew ? <div className="jf-mint"><JoinSteps lang={props.uiLang === 'th' ? 'th' : 'en'} at={1} id="cardSteps" /></div> : null}
      <div className={`kx-mint-card${refused ? ' dim' : ''}`}>
        <NeonCard L={L} photo={shownPhoto || null} name={name.trim()} level={lv} no={card0?.member_no ?? null} ig={ig} tt={tt} size="mint"
          slot={!ig || !tt ? (
            <button type="button" className="kx-slot" onClick={() => setLink(!ig ? 'ig' : 'tt')}>{Lf('+ Add {0}', !ig ? 'Instagram' : 'TikTok')}</button>
          ) : null} />
        {/* 16 Nov (founder): an empty card shows a big + with "Add photo" right on the card */}
        {!shownPhoto && !checking ? (
          <label className={`kx-addph${isNew && name.trim() ? ' jf-pulse' : ''}`} id="kxAddPhoto">
            <span className="pl" aria-hidden="true">+</span>
            <b>{L('Add photo')}</b>
            <input type="file" accept="image/*" onChange={(e) => { void pick(e.target.files?.[0]); e.currentTarget.value = ''; }} />
          </label>
        ) : null}
        {/* makecard-1: "Take a photo" moved from the box under the card onto the card itself (a plain link, no box) */}
        {isNew && !shownPhoto && !checking ? (
          <label className="kx-addcam" id="kxPhotoCamera">{L('or take a photo')}
            <input type="file" accept="image/*" capture="user" onChange={(e) => { void pick(e.target.files?.[0]); e.currentTarget.value = ''; }} />
          </label>
        ) : null}
        <label className="kx-cam" aria-label={shownPhoto ? L('Change photo') : L('Add photo')}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#07060d" strokeWidth="2.4" strokeLinejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>
          <input type="file" accept="image/*" id="v5Photo" onChange={(e) => void pick(e.target.files?.[0])} />
        </label>
      </div>
      {isNew && needPhoto && photoNudge && !checking ? <p className="kx-photo-line jf-nudge-line" id="kxPhotoNudge" role="alert">{L('Add a photo where your face is clearly visible.')}</p> : null}
      {isNew && !props.photoFix ? (
        // makecard-1: the empty card already says "Add photo", so a new member sees no extra box; only a short plain line when
        // the photo is being checked or was refused (no face / too small / group)
        checking && !photoMsg && !refused ? <p className="kx-photo-line" id="kxPhotoNeed" role="status" aria-live="polite">{L('Checking photo…')}</p> : null
      ) : null}
      {(isNew && !props.photoFix) && !photoMsg && !refused ? null : (checking || photoMsg || refused || redo || ((isNew || props.photoFix) && !photo)) ? (
        <div className="kx-photo-need" id="kxPhotoNeed" role="status" aria-live="polite">
          <p>{checking ? L('Checking photo…') : refused ? g.photoNo[refused.why] : redo ? g.photoRedo : L(photoMsg || 'Add a photo where your face is clearly visible.')}</p>
          {!checking ? (
            <div className="kx-photo-btns">
              <label className="kx-btn" id="kxPhotoSelfie">{L('Take a selfie now')}<input type="file" accept="image/*" capture="user" onChange={(e) => { void pick(e.target.files?.[0]); e.currentTarget.value = ''; }} /></label>
              <label className="kx-btn ghost" id="kxPhotoGallery">{L('Choose another photo')}<input type="file" accept="image/*" onChange={(e) => { void pick(e.target.files?.[0]); e.currentTarget.value = ''; }} /></label>
            </div>
          ) : null}
        </div>
      ) : null}
      {!checking && !photoMsg && photoNote ? <p className="kx-photo-line" id="kxPhotoReview" role="status" aria-live="polite">{L(photoNote)}</p> : null}
      {!checking && waitLine ? <p className="kx-photo-line" id="kxPhotoWait" role="status">{waitLine}</p> : null}
      <div className="kx-form">
        <label className="kx-in">
          {isNew ? null : <small>{L('First name')}</small>}
          <input id="v5Name" maxLength={30} autoComplete="given-name" value={name} onChange={(e) => setName(e.target.value)} placeholder={L('Your first name')} aria-label={L('First name')} />
        </label>
        {isNew ? <FunLine id="cardFun" text={cardLine(props.uiLang === 'th' ? 'th' : 'en', name, !!shownPhoto)} /> : null}
        {/* makecard-1: on a new card, Instagram / TikTok are added from the "+ Add Instagram" slot on the card itself (no rows) */}
        {isNew ? null : (['ig', 'tt'] as Social[]).map((k) => {
          const h = k === 'ig' ? ig : tt;
          return (
            <button type="button" key={k} className={`kx-lr${h ? ' on' : ''}`} id={k === 'ig' ? 'kxIgRow' : 'kxTtRow'} onClick={() => setLink(k)}>
              <SocialIcon kind={k} size={30} />
              <span>{k === 'ig' ? tx("Instagram") : tx("TikTok")}{h ? <em>@{h}</em> : null}</span>
              {h ? <b className="kx-ok">✓ {L('Linked')}</b> : <b className="kx-go">{L('Link')}</b>}
            </button>
          );
        })}
        {(ig || tt) && (!isNew || more) ? (
          <label className="kx-gshow kx-sshow" id="kxSocialsShow">
            <input type="checkbox" id="kxSocialsShowBox" checked={showSocials} disabled={busy} onChange={(e) => setShowSocials(e.target.checked)} />
            <i aria-hidden="true" /><span>{L('Show my Instagram & TikTok on my card')}</span>
          </label>
        ) : null}
        {(ig || tt) && !showSocials && (!isNew || more) ? <p className="kx-gnote" id="kxSocialsNote">{L('Off: only you can see them.')}</p> : null}
        {/* makecard-1: optional "I am" sits behind "More about you" on a new card */}
        <GenderRow L={L} value={gender} show={showGender} disabled={busy} required={isNew} missing={isNew && genderMiss && !gender} onChange={(g, sh) => { setGender(g); setShowGender(sh); setGenderMiss(false); }} />
        {!more && (
          <button type="button" className="kx-more" id="v5More" onClick={() => setMore(true)}>{L('More about you (optional) ›')}</button>
        )}
        {more && (
          <div className="kx-opt">
            <span className="kx-lab">{L('Languages you speak')}</span>
            <div className="kx-chips" role="group">
              {V5_LANGS.map((l) => (
                <button key={l} type="button" data-lang={l} aria-pressed={langs.includes(l)} className={langs.includes(l) ? 'on' : ''} onClick={() => toggleLang(l)}>{l}</button>
              ))}
            </div>
            <label className="kx-lab" htmlFor="v5Bio">{L('One line about you')}</label>
            <input id="v5Bio" className="kx-txt" maxLength={BIO_MAX} value={bio} onChange={(e) => onBio(e.target.value)} placeholder={L('e.g. Coffee walks, street food, sunset spots')} aria-invalid={!!bioErr} />
            {bioErr ? <p className="kx-err" id="v5BioErr" role="alert">{bioErr}</p> : null}
            <label className="kx-lab" htmlFor="v5Area">{L('Your area')}</label>
            <select id="v5Area" className="kx-txt" value={area} onChange={(e) => setArea(e.target.value)}>
              {V5_AREAS.map((a) => <option key={a} value={a}>{a === 'Bangkok' ? L('All Bangkok') : L(a)}</option>)}
            </select>
            {isNew ? null
              : <TravellerRow L={L} lang={props.uiLang} state={trav} cardWho={card0?.who} onOpen={() => setTravOpen(true)} />}
          </div>
        )}
        {/* makecard-1: the two ticks (18+ and Terms) are one short line now. Still unticked by default, still required; the server
            still gets age_ok and the agreement is still logged as 'signup' (kr8_agree_terms). Full text is behind the two links. */}
        {isNew && (
          <label className="kx-age kx-terms">
            <input type="checkbox" id="v5TermsOk" checked={ageOk && termsOk} onChange={(e) => { setAgeOk(e.target.checked); setTermsOk(e.target.checked); if (e.target.checked) setNotice(''); /* Android QA #22: the 18+ line goes once ticked */ }} />
            <span id="v5CardTerms"><CardConsentText L={L} /></span>
          </label>
        )}
        {isNew && travProof ? <p className="ob-cardprize" id="obTravReady">{travProof.kind === 'bcbp' ? ob.travProof : ob.travTd}</p> : null}
        {notice && <p id="v5CardNotice" className="kx-err" role="status" aria-live="polite">{notice}</p>}
      </div>
      <div className="kx-cta">
        {isNew ? <p className="ob-cardprize" id="obCardPrize">{ob.cardPrize}</p> : null}
        {/* audit P2-4: while the photo is being checked the button is greyed and says so (a tap used to be silently ignored) */}
        {/* 4 Dec 17:27 (founder): photo first. On a new card the button stays greyed ("Add your photo first") until a photo is in */}
        {/* 4 Dec (visual audit bug 11): the waiting button still answers a tap: it points at the photo spot and says what is missing */}
        <button type="button" className={`kx-btn${needPhoto ? ' jf-wait' : ''}`} id="v5SaveCard" disabled={busy || checking} aria-disabled={needPhoto || undefined} aria-busy={checking || busy}
          onClick={() => { if (needPhoto) { nudgePhoto(); return; } void save(); }}>
          {busy ? L('Saving…') : checking ? L('Checking photo…') : needPhoto ? funTx(props.uiLang === 'th' ? 'th' : 'en').photoFirst : isNew ? (props.greet ? ob.createHi : ob.create) : L('Save my card')}
        </button>
      </div>
      {link && <LinkSheet L={L} kind={link} value={link === 'ig' ? ig : tt} onSave={(h) => saveHandle(link, h)} onClose={() => setLink(null)} />}
      {travOpen && !isNew ? <TravellerPage L={L} lang={props.uiLang} cardName={name} state={trav} cardWho={card0?.who} onClose={() => setTravOpen(false)} onSent={(s) => setTrav(s)} /> : null}
    </div>
  );
}
