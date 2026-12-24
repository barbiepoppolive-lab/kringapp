/**
 * People tab Variant B (founder-approved 29 Nov 2026): "Open to" on cards and profiles, and the one-time
 * "Help the right people find you" prompt (gender + Open to, Save / Later). The prompt replaces the old
 * "People see you better with a full card" sheet. Saved with kr8_set_gender and kr8_set_open_to (m256).
 * Words: New friends · Chatting · Open to something more. One language per screen (L() gives the Thai).
 */
import { useBackLayerOver } from './backStack';
import { useState } from 'react';
import { kxSetGender } from './v5Kx';
import { v5SetOpenTo } from './v5Live';
import { GENDERS, isGender, type Gender } from './V5Gender';
import './pushOptIn.css';
import './openTo.css';

type Tx = (en: string) => string;
export type OpenToKey = 'friends' | 'chat' | 'more';
export const OPEN_TO: readonly OpenToKey[] = ['friends', 'chat', 'more'] as const;
/** [emoji, long label (profile, editor, prompt), short label (card tag, chip)] */
export const OPEN_TO_LABEL: Record<OpenToKey, [string, string, string]> = {
  friends: ['☕', 'New friends', 'New friends'],
  chat: ['💬', 'Chatting', 'Chatting'],
  more: ['💞', 'Open to something more', 'Open to more'],
};
export const isOpenTo = (k: unknown): k is OpenToKey => typeof k === 'string' && (OPEN_TO as readonly string[]).includes(k);
export const cleanOpenTo = (v: unknown): OpenToKey[] => (Array.isArray(v) ? OPEN_TO.filter((k) => v.includes(k)) : []);
/** The one tag a card shows: "Open to more" leads, then New friends, then Chatting. */
export const cardOpenTo = (v: unknown): OpenToKey | null => {
  const c = cleanOpenTo(v);
  return c.includes('more') ? 'more' : c.includes('friends') ? 'friends' : c.includes('chat') ? 'chat' : null;
};
/** Gender words used on this screen: the member says "I am a Woman", the viewer picks "Show me Women". */
export const IAM_LABEL: Record<Gender, string> = { female: 'Woman', male: 'Man', kathoey: 'LGBTQ+' };   // round 7: LGBTQ+ in all languages

/** Multi-select chips, used in the card editor and in the prompt. */
export function OpenToRow(props: { L: Tx; value: OpenToKey[]; onChange: (v: OpenToKey[]) => void; disabled?: boolean; label?: string }) {
  const { L, value } = props;
  return (
    <div className="kot-row" id="kotRow" role="group" aria-labelledby="kotLab">
      <span className="kx-lab" id="kotLab">{props.label || L('Open to (pick any)')}</span>
      <div className="kot-chips">
        {OPEN_TO.map((k) => {
          const on = value.includes(k);
          return (
            <button key={k} type="button" data-open={k} aria-pressed={on} className={on ? 'on' : ''} disabled={props.disabled}
              onClick={() => props.onChange(on ? value.filter((x) => x !== k) : OPEN_TO.filter((x) => x === k || value.includes(x)))}>
              <em aria-hidden="true">{OPEN_TO_LABEL[k][0]}</em>{L(OPEN_TO_LABEL[k][1])}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Does this member still need the one-time prompt? Missing gender, or never answered Open to. */
export const needsPeopleAsk = (card: { gender?: string | null; open_to?: string[] | null } | null | undefined): boolean =>
  !!card && (!isGender(card.gender) || !Array.isArray(card.open_to) || card.open_to.length === 0);
const askKey = (uid: string) => `kr8_pplask:${uid}`;
export const peopleAskSeen = (uid: string): boolean => { try { return localStorage.getItem(askKey(uid)) === '1'; } catch { return false; } };
export const markPeopleAskSeen = (uid: string) => { try { localStorage.setItem(askKey(uid), '1'); } catch { /* private mode: asked again next session */ } };

export function PeopleAskSheet(props: {
  L: Tx; uid: string; card: { gender?: string | null; open_to?: string[] | null };
  onSaved: (r: { gender?: Gender; show_gender?: boolean; open_to?: OpenToKey[] }) => void;
  onClose: () => void; toast: (m: string) => void;
  /** 8 Dec one-build: an inline card at the top of People, never a blocking sheet */
  inline?: boolean;
}) {
  const { L } = props;
  const hadGender = isGender(props.card.gender);
  const [g, setG] = useState<Gender | null>(hadGender ? (props.card.gender as Gender) : null);
  const [ot, setOt] = useState<OpenToKey[]>(cleanOpenTo(props.card.open_to));
  const [busy, setBusy] = useState(false);
  const [slimOpen, setSlimOpen] = useState(false);
  const ready = !!g && ot.length > 0;
  const later = () => { markPeopleAskSeen(props.uid); props.onClose(); };
  useBackLayerOver(true, later);
  const save = async () => {
    if (busy || !ready) return;
    setBusy(true);
    try {
      const out: { gender?: Gender; show_gender?: boolean; open_to?: OpenToKey[] } = {};
      if (!hadGender && g) { const r = await kxSetGender(g, false); out.gender = (r.gender || g) as Gender; out.show_gender = r.show_gender === true; }
      const saved = await v5SetOpenTo(ot);
      out.open_to = cleanOpenTo(saved);
      markPeopleAskSeen(props.uid);
      props.onSaved(out);
    } catch { props.toast(L('Couldn’t save. Try again.')); }
    finally { setBusy(false); }
  };
  if (props.inline && !slimOpen) {
    // 16 Dec (founder): one slim line instead of the big panel; tap to edit. Hidden for good once answered (needsPeopleAsk turns false).
    const picked = ot.length ? ot : OPEN_TO;
    return (
      <button type="button" className="kot-slim" id="pplAsk" onClick={() => setSlimOpen(true)}>
        <span>{L('Open to')}: {picked.map((k) => L(OPEN_TO_LABEL[k][2] === 'Open to more' ? 'More' : OPEN_TO_LABEL[k][2])).join(' · ')}</span><i aria-hidden="true">▸</i>
      </button>
    );
  }
  if (props.inline) {
    return (
      <div className="kot-card" id="pplAsk" role="group" aria-labelledby="pplAskH">
        <h2 id="pplAskH">{L('Help the right people find you')}</h2>
        {hadGender ? null : (
          <div className="kot-row" role="group" aria-labelledby="pplAskIam">
            <span className="kx-lab" id="pplAskIam">{L('I am')}</span>
            <div className="kot-chips kot-g">
              {GENDERS.slice().sort((a, b) => ['female', 'male', 'kathoey'].indexOf(a) - ['female', 'male', 'kathoey'].indexOf(b)).map((x) => (
                <button key={x} type="button" data-gender={x} aria-pressed={g === x} className={g === x ? 'on' : ''} disabled={busy} onClick={() => setG(x)}>{L(IAM_LABEL[x])}</button>
              ))}
            </div>
          </div>
        )}
        <OpenToRow L={L} value={ot} onChange={setOt} disabled={busy} />
        <div className="kot-card-btns">
          <button type="button" className="kot-save" id="pplAskSave" disabled={busy || !ready} onClick={() => void save()}>{busy ? L('Saving…') : L('Save')}</button>
          <button type="button" className="kot-later" id="pplAskLater" disabled={busy} onClick={later}>{L('Later')}</button>
        </div>
      </div>
    );
  }
  return (
    <div className="kpo-wrap" id="pplAsk" role="dialog" aria-modal="true" aria-labelledby="pplAskH">
      <button type="button" className="kpo-scrim" aria-label={L('Later')} onClick={later} />
      <div className="kpo kot-ask">
        <span className="kpo-grab" aria-hidden="true" />
        <h2 id="pplAskH">{L('Help the right people find you')}</h2>
        <p className="kpo-body">{L('Two quick taps. Change it any time in Me.')}</p>
        {hadGender ? null : (
          <div className="kot-row" role="group" aria-labelledby="pplAskIam">
            <span className="kx-lab" id="pplAskIam">{L('I am')}</span>
            <div className="kot-chips kot-g">
              {GENDERS.slice().sort((a, b) => ['female', 'male', 'kathoey'].indexOf(a) - ['female', 'male', 'kathoey'].indexOf(b)).map((x) => (
                <button key={x} type="button" data-gender={x} aria-pressed={g === x} className={g === x ? 'on' : ''} disabled={busy} onClick={() => setG(x)}>{L(IAM_LABEL[x])}</button>
              ))}
            </div>
          </div>
        )}
        <OpenToRow L={L} value={ot} onChange={setOt} disabled={busy} />
        <button type="button" className="kpo-go" id="pplAskSave" disabled={busy || !ready} onClick={() => void save()}>
          {busy ? L('Saving…') : L('Save')}
        </button>
        <button type="button" className="kpo-later" id="pplAskLater" disabled={busy} onClick={later}>{L('Later')}</button>
      </div>
    </div>
  );
}
