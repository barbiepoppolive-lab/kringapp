/** 8 Dec one-build: every tab and the Daily sheet reach the same Help screen (the app listens and opens its 'help' sheet). */
export const openHelp = (): void => { try { window.dispatchEvent(new Event('kr8:help')); } catch { /* old browser */ } };
