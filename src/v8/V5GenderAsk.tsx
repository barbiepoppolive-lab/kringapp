/**
 * r16b (26 Nov, founder): members whose card has no "I am" are asked once per app open until they pick one.
 * Same bottom-sheet look as the notification opt-in (pushOptIn.css). No "Prefer not to say", no "Later": picking is required.
 * Saved with the existing kr8_set_gender call; "Show on my card" stays off unless the member switches it on.
 */
import { useBackLayerOver } from './backStack';
import { tx } from './tx';
import { useState } from 'react';
import { kxSetGender } from './v5Kx';
import { GenderRow, genderPayload, type Gender } from './V5Gender';
import './pushOptIn.css';

type Tx = (en: string) => string;

/** onboarding v2 D (switch onb_v2_signup): gender left sign-up. Asked later, with its reason, "Prefer not to say" and "Later". */
export const GENDER_V2 = {
  en: { why: 'Used for the “only women can message me” option', whyPlain: 'Helps people know who you are. You can hide it from your card.', none: 'Prefer not to say', later: 'Later' },
  th: { why: 'ใช้สำหรับตัวเลือก ‘เฉพาะผู้หญิงทักได้’', whyPlain: 'ช่วยให้คนอื่นรู้จักคุณ ซ่อนจากการ์ดได้', none: 'ไม่ระบุ', later: 'ไว้ทีหลัง' },
};
const SKIP = 'kr8_gender_skip';
/** "Prefer not to say" (the row's own chip) = not asked again for 90 days on this phone; "Later" = 1 day (the card keeps no gender: the database allows none).
 *  Never in the tab where the card was just made (onbSignupTab): the first visit is for the hello, the asks come on a later open. */
export const markSignupTab = () => { try { sessionStorage.setItem('kr8_onb2_signup_tab', '1'); } catch { /* private */ } };
export const onbSignupTab = (): boolean => { try { return sessionStorage.getItem('kr8_onb2_signup_tab') === '1'; } catch { return false; } };
export function genderSkip(days: number): void { try { localStorage.setItem(SKIP, String(Date.now() + days * 864e5)); } catch { /* private */ } }
export function genderSkipped(now = Date.now()): boolean { try { return Number(localStorage.getItem(SKIP) || 0) > now; } catch { return false; } }

export function GenderAskSheet(props: { L: Tx; onSaved: (g: Gender, show: boolean) => void; toast: (m: string) => void;
  v2?: { lang: string; women: boolean; onSkip: () => void } }) {
  useBackLayerOver(true, () => { if (props.v2) { genderSkip(1); props.v2.onSkip(); } });
  const { L } = props;
  const v2x = props.v2 ? (props.v2.lang === 'th' ? GENDER_V2.th : tx(GENDER_V2.en)) : null;
  const [g, setG] = useState<Gender | null>(null);
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [miss, setMiss] = useState(false);
  const save = async () => {
    if (busy) return;
    if (!g) { if (props.v2) { genderSkip(90); props.v2.onSkip(); return; } setMiss(true); return; }   // v2: "Prefer not to say" chip + Save
    setBusy(true);
    try {
      const p = genderPayload(g, show);
      const r = await kxSetGender(p.gender, p.show);
      props.onSaved((r.gender || g) as Gender, r.show_gender === true);
    } catch { props.toast(L('Couldn’t save. Try again.')); }
    finally { setBusy(false); }
  };
  return (
    <div className="kpo-wrap" id="genderAsk" role="dialog" aria-modal="true" aria-labelledby="gaH">
      <div className="kpo-scrim" aria-hidden="true" />
      <div className="kpo">
        <span className="kpo-grab" aria-hidden="true" />
        <h2 id="gaH">{L('One quick thing for your card')}</h2>
        {v2x ? <p className="ga-why" id="gaWhy" style={{ margin: '-4px 0 10px', color: 'rgba(255,255,255,.72)', fontSize: '.875rem', lineHeight: 1.45 }}>{props.v2!.women ? v2x.why : v2x.whyPlain}</p> : null}
        <div className="ga-row">
          <GenderRow L={L} value={g} show={show} disabled={busy} required={!v2x} missing={miss && !g}
            onChange={(v, sh) => { if (v) setG(v); setShow(sh); setMiss(false); }} />
        </div>
        <button type="button" className="kpo-go" id="genderAskSave" disabled={busy} onClick={() => void save()}>
          {busy ? L('Saving…') : L('Save')}
        </button>
        {v2x ? (
          <button type="button" className="kpo-later" id="genderAskLater" style={{ width: '100%', marginTop: 8, minHeight: 44, border: 0, borderRadius: 22, background: 'none', color: 'rgba(255,255,255,.7)', fontWeight: 700 }}
            onClick={() => { genderSkip(1); props.v2!.onSkip(); }}>{v2x.later}</button>
        ) : null}
      </div>
    </div>
  );
}
