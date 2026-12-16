/** LOCAL-ONLY design preview (uncommitted): the real V7Board for a signed-in member on This week; RPC answers come from Playwright. */
import React from 'react';
import { createRoot } from 'react-dom/client';
import '../src/design/fonts.css';
import '../src/v8/KringAppV8';
import { loadV5Lang } from '../src/v8/v5Strings';
const lang = new URLSearchParams(location.search).get('lang') || 'en';
document.documentElement.classList.add('rv7');
await loadV5Lang(lang);
const { V7Board } = await import('../src/v8/V7Board');
const no = () => undefined;
createRoot(document.getElementById('root')!).render(
  <div className="v8-app-root" style={{ position: 'relative', width: '100vw', minHeight: '100vh' }}>
    <V7Board lang={lang} myId={new URLSearchParams(location.search).get("me") || "u-me"} myName="$Jasmines$🌟" myPhoto={null} ghost={false} onBack={no} onPerson={no} onPost={no} />
  </div>);
