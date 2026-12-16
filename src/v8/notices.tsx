import React, { useEffect, useState } from 'react';
import { Sentry } from '../lib/sentry';
import { apiIsDown } from '../lib/apiWatch';
import { blockInsights, getConsent, setConsent } from '../lib/consent';
import './notices.css';

const TX = {
  en: { ck: 'Kring uses basic analytics and error reports to improve the app.', ok: 'OK', no: 'No thanks', dn: "Can't reach Kring right now. Showing what's already loaded." },
  th: { ck: 'กริ๊ง! ใช้การวิเคราะห์พื้นฐานและรายงานข้อผิดพลาดเพื่อปรับปรุงแอป', ok: 'ตกลง', no: 'ไม่ ขอบคุณ', dn: 'ตอนนี้เชื่อมต่อ กริ๊ง! ไม่ได้ กำลังแสดงข้อมูลที่โหลดไว้แล้ว' },
};

/** One language at a time: Thai mode = Thai only, every other mode = English. */
export const KringNotices: React.FC<{ lang: string }> = ({ lang }) => {
  const t = lang === 'th' ? TX.th : TX.en;
  const [ask, setAsk] = useState(() => getConsent() === null);
  const [down, setDown] = useState(() => apiIsDown());
  useEffect(() => {
    const h = (e: Event) => setDown(!!(e as CustomEvent).detail);
    window.addEventListener('kr8:api', h);
    return () => window.removeEventListener('kr8:api', h);
  }, []);
  const choose = (v: 'ok' | 'no') => {
    setConsent(v);
    setAsk(false);
    if (v === 'no') { blockInsights(); void Sentry.close(0); }
  };
  return (
    <>
      {down && <div className="kr-note kr-note-dn" role="status" aria-live="polite">{t.dn}</div>}
      {ask && !down && (
        <div className="kr-note kr-note-ck" role="region" aria-label={lang === 'th' ? 'การวิเคราะห์' : 'Analytics'}>
          <span>{t.ck}</span>
          <button type="button" className="kr-yes" onClick={() => choose('ok')}>{t.ok}</button>
          <button type="button" onClick={() => choose('no')}>{t.no}</button>
        </div>
      )}
    </>
  );
};
