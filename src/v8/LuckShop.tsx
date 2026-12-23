/** The Luck shop on screen: covers the Soi tab from the top edge to the bottom bar. All drawing lives in luckShopStage.ts. */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useBackLayer } from './backStack';
import { LuckStageShop, type StageData, type StageHooks } from './luckShopStage';
import type { Deck } from './luckPick';

let deckP: Promise<Deck> | null = null;
/** the 28 cards (about 35 KB on the wire) load once, on the first visit to the Soi tab */
export const loadDeck = (): Promise<Deck> => (deckP ||= import('./luckDeck.json').then((m) => (m.default || m) as unknown as Deck).catch((e) => { deckP = null; throw e; }));

export const calmMotion = (): boolean => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return true; } };

export function LuckShop(p: { data: Omit<StageData, 'still'>; hooks: StageHooks }) {
  const box = useRef<HTMLDivElement>(null); const st = useRef<LuckStageShop | null>(null); const hooks = useRef(p.hooks); hooks.current = p.hooks;
  const [bottom, setBottom] = useState(60);
  useBackLayer(true, () => hooks.current.onClose());   // a sheet over the shop is its own, newer Back layer
  useLayoutEffect(() => {
    const m = () => { const d = document.querySelector('nav.dock, #dock, .dock')?.getBoundingClientRect(); setBottom(d && d.height ? Math.max(0, window.innerHeight - d.top) : 0); };
    m(); window.addEventListener('resize', m); return () => window.removeEventListener('resize', m);
  }, []);
  useEffect(() => {
    if (!box.current) return undefined;
    const root = box.current.shadowRoot || box.current.attachShadow({ mode: 'open' });
    const h = <F extends keyof StageHooks>(k: F) => ((...a: unknown[]) => (hooks.current[k] as (...x: unknown[]) => unknown)(...a)) as StageHooks[F];
    const s = new LuckStageShop(root, { ...p.data, still: calmMotion() }, { onPick: h('onPick'), onClose: h('onClose'), onEnd: h('onEnd'), onPost: h('onPost'), onShare: h('onShare'), onTrue: h('onTrue'), onFlag: h('onFlag') });
    st.current = s; return () => { s.destroy(); st.current = null; };
  }, [p.data.day, p.data.uid, p.data.deck]);   // eslint-disable-line react-hooks/exhaustive-deps
  const { th, posted, boost, midnight } = p.data;
  useEffect(() => { st.current?.set({ th, posted, boost, midnight }); }, [th, posted, boost, midnight]);
  const host = document.querySelector('.v8-app-root') || document.body;
  return createPortal(<div className="lkshop" id="luckShop" role="dialog" aria-label={th ? 'ดูดวง' : 'Luck'} style={{ bottom }}><div className="lkshop-in" ref={box} /></div>, host);
}
