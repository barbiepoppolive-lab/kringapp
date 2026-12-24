/** PREVIEW 24 Dec (not live): one matching offer at the foot of a free tool, under the thing the person came for. Never on Fake call (someone using it wants out, not a deal) or Kring Sign (it pushed the typing box off the screen). */
import { BUILT, okProduct, priceTxt } from './treasureData';
import { treasureTap } from './treasureTap';
import { media } from './todayBoard';
import { withSubId } from './affiliateSubId';
import { tx } from './tx';
const OFFER: Record<string, { id: string; line: string }> = {
  driver: { id: 'transfer-bkk-city-kiwi', line: 'Landing soon? Get met by name' },
  price: { id: 'pass-tagthai', line: '5 Bangkok sights, one fixed price' },
  wai: { id: 'day-ayutthaya', line: 'Try it at the temples of Ayutthaya' },
};
export function ToolOffer({ tool }: { tool: string }) {
  const o = OFFER[tool]; const p = o ? BUILT.products[o.id] : undefined;
  if (!o || !okProduct(p)) return null;
  return (
    <a className="tl-offer" href={withSubId(p.url, `tool-${tool}`)} target="_blank" rel="noopener sponsored" onClick={() => treasureTap(p.id, p.partner, `tool_${tool}`)}>
      <i style={{ backgroundImage: `url("${media(p.photo.replace(/^media\//, ''))}")` }} aria-hidden="true" />
      <span><b>{tx(o.line)}</b><small>{p.partner} · {p.from ? `${tx('from')} ` : ''}<em>{priceTxt(p.price, false)}</em> · {tx('we earn a commission')}</small></span>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg>
    </a>
  );
}
