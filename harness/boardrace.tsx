/** LOCAL-ONLY reel capture harness (uncommitted). Mounts the real V7Board; RPC answers come from Playwright route interception.
 *  window.__remount() re-mounts the board so it re-reads kr8_race_today for the next replay step. */
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../src/design/fonts.css';
import '../src/v8/KringAppV8';   // pulls in the app's whole CSS chain in the app's own order (not rendered)
import { loadV5Lang } from '../src/v8/v5Strings';
const lang = new URLSearchParams(location.search).get('lang') || 'th';
document.documentElement.classList.add('rv7');
await loadV5Lang(lang);
const { V7Board } = await import('../src/v8/V7Board');
const no = () => undefined;
function App() {
  const [k, setK] = useState(0);
  (window as unknown as { __remount: () => void }).__remount = () => setK((x) => x + 1);
  return <div className="v8-app-root" style={{ position: 'relative', width: '100vw', minHeight: '100vh' }}>
    <V7Board key={k} lang={lang} myId={null} myName="" myPhoto={null} ghost onBack={no} onPerson={no} onPost={no} />
  </div>;
}
createRoot(document.getElementById('root')!).render(<App />);
