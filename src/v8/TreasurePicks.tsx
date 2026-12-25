/**
 * Treasure revamp preview (23 Dec 2026). First screen = Kring's picks: ONE product per need, each closed card already answering
 * "what is it, is it good, do others buy it, what does it cost, can I back out". "See all" (one tap) lists every catalogue product
 * once, grouped by moment. A tap on any card opens one sheet with the details and the Book button (the partner link + the member's sub_id).
 * Every figure comes from the catalogue as the partner shows it: no timers, no stock claims, no crossed-out prices, no Kring numbers.
 * Which products, needs, moments and photos: treasureLayout.json (kpicks, moments, photos).
 */
import { useEffect, useState } from 'react';
import './treasurePicks.css';
import type { Lt } from './tripKit';
import { tx as tx8 } from './tx';
import { listable, okProduct, priceTxt, type Catalog, type Product } from './treasureData';
import { withSubId } from './affiliateSubId';
import { treasureTap } from './treasureTap';
import { featureOnce } from './featureLog';
import { useBackLayer } from './backStack';

const S = {
  head: { en: 'Kring’s picks', th: 'กริ๊ง! คัดมาให้' },
  sub: { en: 'One pick per need, the rest is under See all.', th: 'อย่างละหนึ่ง ที่เหลืออยู่ในดูทั้งหมด' },
  all: { en: 'See all', th: 'ดูทั้งหมด' },
  allHead: { en: 'Everything, by moment', th: 'ทั้งหมด แบ่งตามช่วงเวลา' },
  back: { en: 'Kring’s picks', th: 'กริ๊ง! คัดมาให้' },
  from: { en: 'from', th: 'เริ่ม' },
  fromAbout: { en: 'from about', th: 'เริ่มประมาณ' },
  booked: { en: 'booked', th: 'จองแล้ว' },
  reviews: { en: 'reviews', th: 'รีวิว' },
  bookOn: { en: 'Book on', th: 'จองกับ' },
  seeOn: { en: 'See it on', th: 'ดูที่' },
  good: { en: 'Good to know', th: 'ควรรู้' },
  checked: { en: 'Price checked', th: 'เช็กราคาเมื่อ' },
  noLink: { en: 'Opens the partner’s page.', th: 'เปิดหน้าของพาร์ทเนอร์' },
  disc: { en: 'Kring may earn a commission. It never changes your price.', th: 'กริ๊ง! อาจได้ค่าคอมมิชชัน ราคาของคุณไม่เปลี่ยน' },
  close: { en: 'Close', th: 'ปิด' },
  pick: { en: 'Kring’s pick', th: 'กริ๊ง! คัดมาให้' },
} satisfies Record<string, Lt>;
const MON = { en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], th: ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'] };
const dayTxt = (iso: string, th: boolean) => { const m = iso.match(/^\d{4}-(\d\d)-(\d\d)$/); return m ? `${Number(m[2])} ${(th ? MON.th : MON.en)[Number(m[1]) - 1] || ''}` : ''; };

/** the two Kring rings: the one calm "Kring's pick" marker */
const Rings = () => <svg className="tq-rings" viewBox="0 0 26 16" aria-hidden="true"><circle cx="8" cy="8" r="6" /><circle cx="18" cy="8" r="6" /></svg>;

export function TreasurePicks({ th, sub, img, cat, life, all, onAll }: { life: boolean; th: boolean; sub: string; img: (p: string) => string; cat: Catalog; all: boolean; onAll: (on: boolean) => void }) {
  const tx = (x: Lt) => (th ? x.th : tx8(x.en));
  const L = th ? 'th' : undefined;
  /** the open card: product id + where it was opened from (the placement name that goes into the tap log) */
  const [open, setOpen] = useState<{ id: string; at: string } | null>(null);
  useBackLayer(all, () => onAll(false));
  useBackLayer(!!open, () => setOpen(null));
  const openId = open?.id || '';
  useEffect(() => { if (openId) featureOnce('offer_view', openId); }, [openId]);   // 26 Dec: which offer was looked at (a tap on the partner link is counted separately)
  useEffect(() => { if (all) document.getElementById('dealsHome')?.scrollIntoView({ block: 'start' }); }, [all]);

  const P = cat.products; const kp = life ? cat.kpicksLife : cat.kpicks;
  const needOf = (id: string) => kp.find((k) => k.id === id)?.need;
  const picks = kp.map((k) => P[k.id]).filter((p) => okProduct(p));
  const groups = cat.moments.map((m) => ({ ...m, items: m.ids.filter((id) => !cat.dead.includes(id)).map((id) => P[id]).filter(listable) })).filter((m) => m.items.length);
  const total = groups.reduce((a, g) => a + g.items.length, 0);

  const proof = (p: Product) => (p.proof ? (
    <span className="tq-proof">
      <b>{p.proof.rating} ★</b>{p.proof.count ? ` (${p.proof.count}${p.proof.note ? ` ${tx(p.proof.note)}` : ''})` : p.proof.note ? ` ${tx(p.proof.note)}` : ''}
      {p.proof.booked ? <i>{th ? `${tx(S.booked)} ${p.proof.booked}` : `${p.proof.booked} ${tx(S.booked)}`}</i> : null}
    </span>
  ) : null);
  /** closed card: "from ฿856"; the open card says "from about" where the baht figure is converted */
  const price = (p: Product, full = false) => (p.price.thb == null && !okProduct(p, false) ? null
    : <span className="tq-price">{p.from && p.price.thb != null ? <small>{tx(full && p.price.approx ? S.fromAbout : S.from)} </small> : null}{p.from ? priceTxt(p.price, th).replace(/^≈\s*/, '') : priceTxt(p.price, th)}</span>);
  /** the single reassurance under the price: a sourced saving where there is one, else the risk remover */
  const assure = (p: Product) => { const s = p.badges.find((b) => /below the|ถูกกว่า/.test(b.en + b.th)); const t = s || p.risk || p.per; return t ? <span className="tq-risk">{tx(t)}</span> : null; };
  const photo = (p: Product) => (p.photo ? { backgroundImage: `url('${img(p.photo)}')`, backgroundPosition: p.pos || 'center' } : undefined);

  const cur = open ? P[open.id] : undefined;
  const sheet = () => {
    if (!cur || !open) return null;
    const href = cur.url ? withSubId(cur.url, sub) : cur.info || '';
    const need = needOf(cur.id);
    /** a choice whose partner link is dead is not offered */
    const opts = (cur.opts?.items || []).filter(({ p }) => p.id !== cur.id && !cat.dead.includes(p.id));
    const tags = [cur.risk, ...cur.badges.filter((b) => !/★/.test(b.en) && b.en !== 'Free cancellation'), cur.fine].filter((x): x is Lt => !!x && !!tx(x));
    const when = dayTxt(cur.price.checked, th);
    return (
      <div className="dh-bg" onClick={() => setOpen(null)}>
        <div className="dh-sheet tq-sheet" role="dialog" aria-modal="true" aria-label={tx(cur.title)} onClick={(e) => e.stopPropagation()}>
          <span className="dh-grab" aria-hidden="true" />
          <button type="button" className="dh-x" aria-label={tx(S.close)} onClick={() => setOpen(null)}>×</button>
          {cur.photo ? <div className="dh-sph tq-sph" style={photo(cur)} /> : null}
          <div className={`dh-spb${cur.photo ? '' : ' pad'}`} lang={L}>
            {need ? <p className="tq-need"><Rings />{tx(S.pick)} · {tx(need)}</p> : null}
            <h3>{tx(cur.title)}</h3>
            {cur.proof ? <p className="tq-line">{proof(cur)}</p> : null}
            <p className="tq-pay">{price(cur, true)}<span>{tx(cur.unit)}{cur.per ? ` · ${tx(cur.per)}` : ''}</span></p>
            {tags.length ? <p className="tq-tags">{tags.map((b, k) => <span key={k}>{tx(b)}</span>)}</p> : null}
            {cur.incl.some((x) => tx(x)) ? <ul className="tq-incl">{cur.incl.filter((x) => tx(x)).map((x, k) => <li key={k}>{tx(x)}</li>)}</ul> : null}
            {cur.compare && tx(cur.compare) ? <p className="tq-cmp"><b>{tx(S.good)}</b>{tx(cur.compare)}</p> : null}
            {opts.length && cur.opts ? (
              <div className="tq-opts">
                <p>{tx(cur.opts.head)}</p>
                {opts.map(({ label, p }) => (
                  <button type="button" key={p.id} onClick={() => setOpen({ id: p.id, at: open.at })}><b>{tx(label)}</b><em>{priceTxt(p.price, th)}</em></button>
                ))}
              </div>
            ) : null}
            {href ? <a className="dh-go" href={href} target="_blank" rel={cur.url && !cur.noCommission ? 'noopener noreferrer sponsored' : 'noopener noreferrer'}
              onClick={() => treasureTap(cur.id, cur.partner, open.at)}>{tx(cur.url ? S.bookOn : S.seeOn)} {cur.partner}</a> : null}
            <p className="tq-foot">{cur.partner}{cur.price.orig && cur.price.orig.length < 40 ? ` · ${cur.price.orig}` : ''}{when ? ` · ${tx(S.checked)} ${when}` : ''}. {tx(cur.url && !cur.noCommission ? S.disc : S.noLink)}</p>
          </div>
        </div>
      </div>
    );
  };

  if (all) return (
    <section className="tq tq-all" aria-label={tx(S.allHead)}>
      <button type="button" className="tq-back" onClick={() => onAll(false)} lang={L}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 6l-6 6 6 6" /></svg>{tx(S.back)}</button>
      <h3 className="tq-h" lang={L}>{tx(S.allHead)}</h3>
      <div className="tq-jump" role="list">
        {groups.map((g) => <button type="button" className="tq-j" key={g.id} lang={L} onClick={() => document.getElementById(`tq-m-${g.id}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' })}>{tx(g.title)}</button>)}
      </div>
      {groups.map((g) => (
        <div key={g.id} className="tq-grp" id={`tq-m-${g.id}`}>
          <h4 lang={L}>{tx(g.title)}<small>{g.items.length}</small></h4>
          {g.items.map((p) => (
            <button type="button" key={p.id} className="tq-row" data-id={p.id} lang={L} onClick={() => setOpen({ id: p.id, at: `all:${g.id}` })}>
              <span className={`tq-th${p.photo ? '' : ' none'}`} style={photo(p)} aria-hidden="true">{p.photo ? null : <svg viewBox="0 0 24 24"><path d="M4 8h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4zM14 8v10" /></svg>}</span>
              <span className="tq-rt">
                <b>{needOf(p.id) ? <Rings /> : null}{tx(p.title)}</b>
                {proof(p) || <span className="tq-proof">{p.partner}</span>}
                <span className="tq-rp">{price(p) || <span className="tq-unit">{tx(p.unit)}</span>}{assure(p)}</span>
              </span>
              <svg className="tq-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
            </button>
          ))}
        </div>
      ))}
      {sheet()}
    </section>
  );

  return (
    <section className="tq" aria-label={tx(S.head)}>
      <div className="tq-top">
        <h3 className="tq-h" lang={L}>{tx(S.head)}</h3>
        <button type="button" className="tq-all-link" id="tpAllTop" onClick={() => onAll(true)} lang={L}>{tx(S.all)} {total}</button>
        <p lang={L}>{tx(S.sub)}</p>
      </div>
      <div className="tq-grid">
        {picks.map((p) => (
          <button type="button" key={p.id} className={`tq-card${(life ? cat.wideLife : cat.wide).includes(p.id) ? ' wide' : ''}`} data-id={p.id} lang={L} onClick={() => setOpen({ id: p.id, at: 'pick' })}>
            <span className="tq-ph" style={photo(p)} aria-hidden="true" />
            <span className="tq-needc"><Rings />{tx(needOf(p.id)!)}</span>
            <span className="tq-t">
              <b>{tx(p.title)}</b>
              {proof(p) || <span className="tq-proof">{p.partner}</span>}
              <span className="tq-rp">{price(p)}{assure(p)}</span>
            </span>
          </button>
        ))}
      </div>
      <button type="button" className="tq-more" id="tpAll" onClick={() => onAll(true)} lang={L}>
        <span>{th ? `${tx(S.all)} ${total} รายการ` : `${tx(S.all)} ${total}`}<small>{groups.filter((g) => ['landing', 'rainy', 'tonight', 'daytrip'].includes(g.id)).map((g) => tx(g.title)).join(' · ')}</small></span>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
      </button>
      {sheet()}
    </section>
  );
}
