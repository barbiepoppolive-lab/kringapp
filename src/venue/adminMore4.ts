/** Admin v4 MORE (8 Dec 2026): everything that used to have its own tab or sat in the old admin, moved here and nothing removed. */
import { el } from './shared';
import type { Ctx4 } from './adminKit';

export interface MoreRow { id: string; title: string; sub: string; href: string; icon: SVGSVGElement }
export function moreView4(ctx: Ctx4, rows: MoreRow[]) {
  ctx.screen(ctx.head('More', 'Tools and everything else'),
    el('nav', { class: 'k4-more-list', id: 'moreList', 'aria-label': 'More' }, ...rows.map((r) =>
      el('a', { class: 'k4-mrow', href: r.href, id: `more-${r.id}` }, el('span', { class: 'k4-mi' }, r.icon), el('span', { class: 'grow' }, el('b', {}, r.title), el('small', {}, r.sub)), ctx.chevron()))));
}
