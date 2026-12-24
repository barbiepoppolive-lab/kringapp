/**
 * 9 Dec polish (founder: "Why not showing next reveal faces below?"): under the This or That vote card a "next reveal" strip: up to 6 real,
 * consenting, face-checked members' photos (the same people the app already loads for the invite landing; demo = demo avatars), blurred until
 * you vote ("Vote to see who picked the same"). After the vote the same faces show clear ("Picked the same as you").
 * Photos only: no name, no id. Fewer than 3 faces = nothing is shown. No glow.
 */
import { useEffect, useState } from 'react';
import { loadMeetFaces } from './hostLanding';
import { totTx } from './tot2';
import { MysteryFan } from './mystery';
import './totNext9.css';

const Lock = () => <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9.5" rx="2.4" /><path d="M8 11V8a4 4 0 018 0v3" /></svg>;

/** patch13 (15 Dec, tester fault E): after the vote "Picked the same as you" shows ONLY members who really picked the same side today
 *  (kr8_vote_twins: the server's same-pick pool, its own blurred thumbs; the parrots Kaew and Mango are never in this row). Nobody real
 *  yet = the row is not shown. Before the vote the teaser stays blurred and only says "Vote to see who picked the same". */
export async function loadSamePickers(n = 6): Promise<{ photo: string; online: boolean }[]> {
  const { v5VoteTwins } = await import('./v5Live');
  const r = await v5VoteTwins(n);
  if (!r?.ok || !r.voted || !Array.isArray(r.twins)) return [];
  return r.twins.filter((t) => !String(t.k || '').startsWith('parrot:') && !!t.thumb).slice(0, n).map((t) => ({ photo: t.thumb as string, online: !!t.online }));
}

/** 25 Dec: before the vote ONE fan of hidden faces (was: a boxed line with grey locks, then a second box with circles). Real members'
 *  photos blurred on the page (as before), else the server's own blurred voters of today, else plain silhouettes. */
export function TotTease(p: { lang: string; pub?: { a_blur?: string[]; b_blur?: string[] } | null; ring?: string; loadTease?: () => Promise<{ photo: string }[]> }) {
  const t = totTx(p.lang);
  const [faces, setFaces] = useState<string[]>([]);
  useEffect(() => { let off = false; void (p.loadTease || loadMeetFaces)().then((r) => { if (!off) setFaces(r.map((x) => x.photo)); }).catch(() => undefined); return () => { off = true; }; }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const f = faces.length >= 3 ? faces : [...(p.pub?.a_blur || []), ...(p.pub?.b_blur || [])];
  return <MysteryFan id="totTeaseFan" lang={p.lang} faces={f.slice(0, 5)} line={t.next} ring={p.ring} />;
}

export function TotNext9(p: { lang: string; voted: boolean; loadTease?: () => Promise<{ photo: string; online: boolean }[]>; loadSame?: () => Promise<{ photo: string; online: boolean }[]> }) {
  const t = totTx(p.lang);
  const [faces, setFaces] = useState<{ photo: string; online: boolean }[] | null>(null);
  useEffect(() => {
    let off = false;
    setFaces(null);
    const ld = p.voted ? (p.loadSame || (() => loadSamePickers(6))) : (p.loadTease || loadMeetFaces);
    void ld().then((r) => { if (!off) setFaces(r.slice(0, 6)); }).catch(() => { if (!off) setFaces([]); });
    return () => { off = true; };
  }, [p.voted]);   // eslint-disable-line react-hooks/exhaustive-deps
  if (!faces || faces.length < (p.voted ? 1 : 3)) return null;
  return (
    <div className={`tn9${p.voted ? ' open same' : ''}${faces.length < 5 ? ' few' : ''}`} id="totNext9" lang={p.lang} data-same={p.voted ? faces.length : undefined}>
      <div className="tn9-row" aria-hidden="true">
        {faces.map((f, i) => <span key={i} className="f"><img src={f.photo} alt="" draggable={false} />{f.online ? <i /> : null}</span>)}
      </div>
      <p>{p.voted ? null : <Lock />}{p.voted ? t.same : t.next}</p>
    </div>
  );
}
