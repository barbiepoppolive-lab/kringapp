import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { bootstrapTheme } from './lib/theme'
import './design/fonts.css'
import './design/tokens.css'
import './design/floating.css'
import './index.css'
import { installFloatingVisibility } from './design/floating'

// OPUS-A6: restore persisted 🌙 Tonight Mode before first paint (no daylight flash on reload / PWA relaunch)
bootstrapTheme()
installFloatingVisibility()

// Kring Test (m341): the TEST badge + reset menu, only when index.html switched this tab to the test world (?test=1)
if ((window as unknown as { __kr8Test?: unknown }).__kr8Test) void import('./v8/v5Live').then((m) => m.v5TestWorldBoot())

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
