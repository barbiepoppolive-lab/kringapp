/* Kring entry (since 10 Nov): the v8 app, or the one-screen partner sign-up. The retired v6 app ("Host mode", old café
 * form with raw string keys) is no longer reachable or bundled: every old partner link lands on #apply. */
// K-006 (18 Nov): Sentry loads after the first screen (errors before that are kept and sent then), not in the eager bundle
import '../v8/rvDemo'   // demo site only: does nothing unless the build sets VITE_RV_DEMO=1
import { installChunkGuard } from '../lib/chunkGuard'
import { startSentryLater } from '../lib/sentryLazy'
import { installTranslateGuard } from '../v8/translateGuard'
import { installImgRetry } from '../v8/imgRetry'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '../design/fonts.css'
import { KringAppV8 } from '../v8/KringAppV8'

installTranslateGuard()   // 1 Dec: browser page-translate must not crash React (NotFoundError insertBefore/removeChild)
installImgRetry()   // 4 Dec (visual audit bug 1): landing photos that failed on a bad connection are tried again, never a broken icon
installChunkGuard()   // stale tab after a deploy: reload once (max 1 per 60 s), never a blank screen
startSentryLater()

const base = import.meta.env.BASE_URL
const q = new URLSearchParams(location.search)

// Old counter screen (#venue-bill, demo PIN) → the real server-checked counter page.
if (/^#venue-bill/i.test(location.hash)) location.replace(`${base}staff.html`)

// Old partner entry points (#venue-onboard, #venue-consent, ?biz=, ?claim=, ?v6=1) → the new partner sign-up.
const isApply = /^#(apply|venue-onboard|venue-consent)/i.test(location.hash) || q.has('biz') || q.has('claim') || q.get('v6') === '1'

const rootEl = document.getElementById('root')!
if (isApply) {
  if (!/^#apply/i.test(location.hash)) history.replaceState(null, '', `${location.pathname}${location.search}#apply`)
  void import('../apply/apply').then(({ mountApply }) => mountApply(rootEl)).finally(() => (window as unknown as { __kr8BootDone?: () => void }).__kr8BootDone?.())
} else {
  // a link to #apply from inside the app opens the sign-up screen
  addEventListener('hashchange', () => { if (/^#apply/i.test(location.hash)) location.reload() })
  createRoot(rootEl).render(
    <StrictMode>
      <KringAppV8 />
    </StrictMode>,
  )
  // Kring Test (m341): the TEST badge + reset menu, only when index.html switched this tab to the test world (?test=1)
  if ((window as unknown as { __kr8Test?: unknown }).__kr8Test) void import('../v8/v5Live').then((m) => m.v5TestWorldBoot())
  // 7 Dec: the founder-only roam Hide (⋯ on every post). Loads for everyone as a tiny chunk; turns on only when the server says founder/admin.
  void import('../v8/founderHide').then((m) => m.installFounderHide()).catch(() => undefined)
}
;(window as unknown as { __KR8_BOOTED__?: boolean; __kringBooted?: boolean }).__KR8_BOOTED__ = true   // T-398 boot watchdog
;(window as unknown as { __kringBooted?: boolean }).__kringBooted = true
try { document.getElementById('kbRetryCard')?.remove() } catch { /* ignore */ }   // the app mounted: the retry card goes for good
