/** Revamp round 3: one quiet rule line under the This or That card in Ask BKK, with (i) → a small sheet (voting, twins, face reveal, Rings). */
import { useState } from 'react';
import { createPortal } from 'react-dom';

const TX = {
  en: { line: 'One vote a day · meet who picked the same', h: 'How This or That works',
    rows: ['One vote a day. The result shows right after you vote.', 'Your twins are people who picked the same as you.', 'Say hi to a twin in a private chat. When you and your twin each send 5 messages, you see each other’s face and name.', 'Your vote fills one Daily set dot. All three dots give +5 Rings.'], close: 'Close', info: 'How it works' },
  th: { line: 'โหวตวันละครั้ง · เจอคนที่เลือกเหมือนคุณ', h: 'This or That เล่นยังไง',
    rows: ['โหวตได้วันละครั้ง เห็นผลทันทีหลังโหวต', 'แฝดของคุณคือคนที่เลือกเหมือนคุณ', 'ทักแฝดในแชตส่วนตัว เมื่อคุณกับแฝดคุยครบคนละ 5 ข้อความ จะเห็นหน้าและชื่อกัน', 'การโหวตนับเป็นหนึ่งจุดในภารกิจรายวัน ครบสามจุดรับ +5 ริง'], close: 'ปิด', info: 'วิธีเล่น' },
};

export function V7TotRule(props: { lang: string }) {
  const t = props.lang === 'th' ? TX.th : TX.en;
  const [open, setOpen] = useState(false);
  return (
    <>
      <p className="tot7-rule" lang={props.lang === 'th' ? 'th' : 'en'}>
        <span>{t.line}</span>
        <button type="button" className="tot7-i" id="tot7Info" aria-label={t.info} onClick={() => setOpen(true)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8v.01" /></svg>
        </button>
      </p>
      {open ? createPortal(
        <div className="pv7-layer" lang={props.lang === 'th' ? 'th' : 'en'}>
          <div className="pv7-shade" onClick={() => setOpen(false)} />
          <div className="pv7-sheet rv7-grow" role="dialog" aria-label={t.h}>
            <h3>{t.h}</h3>
            {t.rows.map((r) => <p key={r} className="tot7-row">{r}</p>)}
            <button type="button" className="tot7-close" onClick={() => setOpen(false)}>{t.close}</button>
          </div>
        </div>, document.body) : null}
    </>
  );
}
