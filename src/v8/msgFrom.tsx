/**
 * "Who can message me" (onboarding v2, switch onb_v2_msgfrom, needs migration m311 applied). Settings row → three choices:
 * everyone · only people with ✓ · only women with ✓. The server is the only judge (kr8_send_hello refuses with KR8_MSG_FROM).
 * One language at a time.
 */
import { tx } from './tx';
import { useEffect, useState } from 'react';
import { v5MsgFromMe, v5SetMsgFrom, type MsgFrom } from './v5Live';

export const MSG_FROM_TX = {
  en: { row: 'Who can message me', opts: { everyone: 'Everyone', verified: 'Only people with ✓', women_verified: 'Only women with ✓' } as Record<MsgFrom, string>,
    note: 'People you invited can always say hi to you.', fail: 'Couldn’t save. Try again.' },
  th: { row: 'ใครทักฉันได้', opts: { everyone: 'ทุกคน', verified: 'เฉพาะคนที่มี ✓ ตัวจริง', women_verified: 'เฉพาะผู้หญิงที่มี ✓' } as Record<MsgFrom, string>,
    note: 'คนที่คุณชวนมา ทักคุณได้เสมอ', fail: 'บันทึกไม่สำเร็จ ลองอีกครั้งนะ' },
};
export const msgFromTx = (lang: string) => (lang === 'th' ? MSG_FROM_TX.th : tx(MSG_FROM_TX.en));

export function MsgFromRow(p: { lang: string; toast: (m: string) => void }) {
  const x = msgFromTx(p.lang);
  const [v, setV] = useState<MsgFrom | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => { let live = true; void v5MsgFromMe().then((r) => { if (live) setV(r); }).catch(() => { if (live) setV(null); }); return () => { live = false; }; }, []);
  if (v === null) return null;   // m311 not applied yet: the row stays hidden
  const pick = (k: MsgFrom) => {
    if (busy || k === v) return;
    const was = v; setV(k); setBusy(true);
    void v5SetMsgFrom(k).then(setV).catch(() => { setV(was); p.toast(x.fail); }).finally(() => setBusy(false));
  };
  return (
    <>
      <div className="srow" role="button" tabIndex={0} id="setMsgFrom" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span>{x.row}</span><em>{x.opts[v]} ›</em>
      </div>
      {open ? (
        <div className="sub fchips" id="setMsgFromOpts" role="radiogroup" aria-label={x.row}>
          {(['everyone', 'verified', 'women_verified'] as MsgFrom[]).map((k) => (
            <button type="button" key={k} role="radio" aria-checked={v === k} data-msg-from={k} className={`fchip ${v === k ? 'on' : ''}`} disabled={busy} onClick={() => pick(k)}>{x.opts[k]}</button>
          ))}
          <small style={{ display: 'block', width: '100%', marginTop: 6, color: '#8E8AC0', fontSize: 11.5 }}>{x.note}</small>
        </div>
      ) : null}
    </>
  );
}
