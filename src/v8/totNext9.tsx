/**
 * 9 Dec polish (founder: "Why not showing next reveal faces below?"): under the This or That vote card a "next reveal" strip: up to 6 real,
 * consenting, face-checked members' photos (the same people the app already loads for the invite landing; demo = demo avatars), blurred until
 * you vote ("Vote to see who picked the same"). After the vote the same faces show clear ("Picked the same as you").
 * Photos only: no name, no id. Fewer than 3 faces = nothing is shown. No glow.
 */
import { useEffect, useState } from 'react';
import { loadMeetFaces } from './hostLanding';
import { totTx } from './tot2';
import './totNext9.css';

const Lock = () => <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9.5" rx="2.4" /><path d="M8 11V8a4 4 0 018 0v3" /></svg>;

export function TotNext9(p: { lang: string; voted: boolean }) {
  const t = totTx(p.lang);
  const [faces, setFaces] = useState<{ photo: string; online: boolean }[] | null>(null);
  useEffect(() => {
    let off = false;
    void loadMeetFaces().then((r) => { if (!off) setFaces(r.slice(0, 6)); }).catch(() => { if (!off) setFaces([]); });
    return () => { off = true; };
  }, []);
  if (!faces || faces.length < 3) return null;
  return (
    <div className={`tn9${p.voted ? ' open' : ''}`} id="totNext9" lang={p.lang}>
      <div className="tn9-row" aria-hidden="true">
        {faces.map((f, i) => <span key={i} className="f"><img src={f.photo} alt="" draggable={false} />{f.online ? <i /> : null}</span>)}
      </div>
      <p>{p.voted ? null : <Lock />}{p.voted ? t.same : t.next}</p>
    </div>
  );
}
