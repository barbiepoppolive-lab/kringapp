/** Kaew says something from the wire, Mango answers. Plain words on the night sky (no chat box), once on opening and again every half minute. */
import { useEffect, useState } from 'react';
import { bkkDay } from './revamp7';
import { talkOf } from './streetTalk';

export function StreetTalk(p: { th: boolean; on: boolean }) {
  const [n, setN] = useState(0); const t = talkOf(bkkDay()); const i = p.th ? 0 : 1;
  useEffect(() => {
    if (!p.on) { setN(0); return undefined; }
    const ts: number[] = []; const at = (ms: number, k: number) => ts.push(window.setTimeout(() => setN(k), ms));
    const go = () => { at(1500, 1); at(3700, 2); at(10500, 0); }; go(); const r = window.setInterval(go, 30000);
    return () => { ts.forEach(clearTimeout); window.clearInterval(r); };
  }, [p.on]);
  return (
    <div className="soi-talk" id="soiTalk" lang={p.th ? 'th' : 'en'}>
      <p className={n > 0 ? 'in' : ''}><b>{p.th ? 'แก้ว' : 'Kaew'}</b>{t.kaew[i]}</p>
      <p className={n > 1 ? 'in' : ''}><b>{p.th ? 'แมงโก้' : 'Mango'}</b>{t.mango[i]}</p>
    </div>
  );
}
