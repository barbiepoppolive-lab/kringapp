/**
 * Screenshot harness for the sign-up steps (funnel revamp, 4 Dec) — NOT part of the app build (vite.funnel.config.ts).
 * Mounts the real shipped components with the real CSS: ?view=signin | code | card | face | hi | in, &lang=en | th.
 * The inviter (name + face) is read live from kr8_ref_card (public, anon); nothing is mocked inside the components.
 * The same file builds against an older tree (for "before" shots): onbFun is optional through import.meta.glob.
 */
import { createRoot } from 'react-dom/client';
import { useEffect, useState } from 'react';
import './fonts-v8.css';
import './v8.css';
import './kx.css';
import './rv2.css';
import './rv4.css';
import './glass.css';
import './onbV2.css';
import { V5_L, KX_L } from './v5Strings';
import { KC_L } from './commentStrings';
import { V5SignInSheet } from './V5Sheets';
import { V5MintSheet } from './V5KxCard';
import { FirstHelloSheet, onbV2 } from './onbV2';
import { V5VerifyAws } from './V5VerifyAws';
import { takeTotHi, totHiBody } from './tot2';
import { v5TotHelloTarget } from './v5Live';
import { inviterShort } from './V5InviteWelcome';

const fun = import.meta.glob('./onbFun.tsx', { eager: true }) as Record<string, { JoinedMoment?: (p: { lang: string; sent: string; prize: string }) => JSX.Element }>;
const Joined = Object.values(fun)[0]?.JoinedMoment;
const q = new URLSearchParams(location.search);
const lang = q.get('lang') === 'th' ? 'th' : 'en';
const view = q.get('view') || 'signin';
const L = (en: string): string => ((V5_L[lang] && V5_L[lang][en]) || (KX_L[lang] && KX_L[lang][en]) || (KC_L[lang] && KC_L[lang][en]) || en).replace(/&amp;/g, '&');
const Lf = (en: string, a: string, b = ''): string => L(en).replace('{0}', a).replace('{1}', b);
const noop = () => undefined;
try {
  localStorage.setItem('kr8_lang', lang);
  if (view === 'code') localStorage.setItem('kr8_otp_pending', JSON.stringify({ email: 'bee.qa@kringapp.com', at: Date.now() }));
  else localStorage.removeItem('kr8_otp_pending');
  if (view === 'face') sessionStorage.setItem('kr8_join_fun', '1');
  localStorage.removeItem('kr8_face_consent'); localStorage.removeItem('kr8_face_consent_aws');
} catch { /* private */ }

type Card = { name: string; photo: string | null };
async function inviter(): Promise<Card | null> {
  const env = (import.meta as unknown as { env: Record<string, string> }).env;
  try {
    const r = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/kr8_ref_card`, { method: 'POST', headers: { apikey: env.VITE_SUPABASE_ANON_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_code: q.get('ref') || 'k00114' }) });
    const c = await r.json(); return c && c.name ? { name: String(c.name).split(/\s+/)[0], photo: c.photo || null } : null;
  } catch { return null; }
}

/** ?view=tothi — the screen a new member lands on after "Say hi to <name>" on the landing: the real code path (takeTotHi → server
 *  check kr8_tot_hello_target → the real FirstHelloSheet, pre-filled and editable, the face step next). Sign-up itself is mocked. */
function TotHi() {
  const [t, setT] = useState<{ id: string; name: string; photo: string | null } | 'none' | null>(null);
  const [body, setBody] = useState('');
  useEffect(() => {
    const th = takeTotHi();
    if (!th) { setT('none'); return; }
    void v5TotHelloTarget(th.k).then((r) => { if (r) { setBody(totHiBody(lang, inviterShort(r.name), th.choice)); setT(r); } else setT('none'); });
  }, []);
  const sky = <span aria-hidden="true" style={{ position: 'fixed', inset: 0, background: "#0B0A12 url('/app/media/board/skyline.jpg') center top / cover no-repeat", opacity: 0.55 }} />;
  return (
    <div className="v8-app-root" style={{ minHeight: '100dvh' }}>{sky}
      {t && t !== 'none' ? <FirstHelloSheet lang={lang} L={L} name={inviterShort(t.name)} photo={t.photo} body={body} onBody={setBody} verified={false} aws onGo={noop} onLater={noop} /> : null}
      {t === 'none' ? <p id="totHiNone" style={{ position: 'relative', color: '#fff', padding: 24 }}>twins list (no eligible target)</p> : null}
    </div>);
}

function App() {
  if (view === 'tothi') return <TotHi />;
  const [c, setC] = useState<Card | null>(null);
  useEffect(() => { void inviter().then(setC); }, []);
  const name = c?.name || 'Jaaaa';
  const sky = <span aria-hidden="true" style={{ position: 'fixed', inset: 0, background: "#0B0A12 url('/app/media/board/skyline.jpg') center top / cover no-repeat", opacity: 0.55 }} />;
  if (view === 'signin' || view === 'code') return (
    <div className="v8-app-root" style={{ minHeight: '100dvh' }}>{sky}
      <div style={{ position: 'fixed', inset: 0 }}><V5SignInSheet L={L} Lf={Lf} lang={lang} invitedBy={name} startEmail={false} onClose={noop} /></div>
    </div>);
  if (view === 'card') return (
    <div className="v8-app-root" style={{ minHeight: '100dvh' }}>
      <V5MintSheet L={L} Lf={Lf} card={null} uiLang={lang} greet onSaved={noop} onClose={noop} toast={noop} onAfter={noop} />
    </div>);
  if (view === 'minted' || view === 'minted0') return (
    <div className="v8-app-root" style={{ minHeight: '100dvh' }}>
      <V5MintSheet L={L} Lf={Lf} card={null} uiLang={lang} greet onSaved={noop} onClose={noop} toast={noop} onAfter={noop}
        harnessMinted={{ no: view === 'minted' ? 822 : null, name: name, photo: c?.photo || null }} key={c ? 'c' : 'n'} />
    </div>);
  if (view === 'face') return (
    <div className="v8-app-root" style={{ minHeight: '100dvh' }}>
      {c ? <V5VerifyAws L={L} photo={c.photo} mode="me" onClose={noop} onSent={noop} onAddPhoto={noop} errText={() => ''} /> : null}
    </div>);
  if (view === 'hi') return (
    <div className="v8-app-root" style={{ minHeight: '100dvh' }}>{sky}
      {c ? <FirstHelloSheet lang={lang} L={L} name={name} photo={c.photo} body={Lf('Hi {0}! 👋 Hi from Kring.', name)} verified={false} aws onGo={noop} onLater={noop} /> : null}
    </div>);
  const sent = onbV2(lang).sentH.replace('{0}', name);
  return (
    <div className="v8-app-root" style={{ minHeight: '100dvh' }}>{sky}
      {Joined ? <Joined lang={lang} sent={sent} prize={onbV2(lang).prize} {...({ onTot: noop, onFeed: noop } as object)} />
        : <div className="ob-sent" id="helloSent" role="status" lang={lang}><b>{sent}</b><span>{onbV2(lang).prize}</span></div>}
    </div>);
}
const el = document.getElementById('root');
if (el) createRoot(el).render(<App />);
