// m420 admin Content page with the DB calls mocked: cards, Change note, Approve all, empty state, held marking.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ContentRow } from './contentLogic';

const calls: [string, Record<string, unknown>][] = [];
let ROWS: ContentRow[] = [];
const today = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
const inH = (h: number) => new Date(Date.now() + h * 3600_000).toISOString();
const mk = (o: Partial<ContentRow>): ContentRow => ({
  id: 'p1', day: today, slot: 1, slot_time: inH(2), format: 'reel', title_en: 'Rooftop in Thonglor', caption_th: 'ไปกันเลย', caption_en: 'Let’s go',
  stage: 'Problem aware', why_en: 'Strong first frame', media: [{ kind: 'video', path: `${today}/s1/final.mp4` }], cover_path: `${today}/s1/cover.jpg`,
  platforms: ['instagram'], status: 'review', status_reason: null, founder_note: null, decided_at: null, posted: {}, created_at: inH(-3), ...o,
});

vi.mock('./shared', async () => {
  const real = await vi.importActual<typeof import('./shared')>('./shared');
  return {
    ...real,
    rpc: async (fn: string, args: Record<string, unknown> = {}) => {
      calls.push([fn, args]);
      if (fn === 'kr8_admin_content_list') return ROWS;
      if (fn === 'kr8_admin_content_decide') {
        const r = ROWS.find((x) => x.id === args.p_id)!;
        if (args.p_action === 'change' && !args.p_note) throw new Error('KR8_CONTENT_NOTE_REQUIRED');
        Object.assign(r, { status: args.p_action === 'approve' ? 'approved' : args.p_action === 'change' ? 'change' : 'dropped', founder_note: args.p_note ?? r.founder_note });
        return { ...r };
      }
      if (fn === 'kr8_admin_content_approve_all') { let n = 0; for (const r of ROWS) if (r.status === 'review' && Date.parse(r.slot_time) > Date.now()) { r.status = 'approved'; n++; } return n; }
      throw new Error('unexpected ' + fn);
    },
    v5Client: async () => ({ storage: { from: () => ({ createSignedUrls: async (paths: string[]) => ({ data: paths.map((p) => ({ path: p, signedUrl: 'https://x.supabase.co/s/' + p })) }) }) } }),
  };
});

const { contentView, contentNeedsCard } = await import('./contentAdmin');
const flush = () => new Promise((r) => setTimeout(r, 0));
const root = () => document.getElementById('app')!;

beforeEach(() => {
  calls.length = 0;
  document.body.innerHTML = '<div id="app"></div>';
  ROWS = [
    mk({}),
    mk({ id: 'p2', slot: 2, format: 'carousel', title_en: '5 sois locals love', media: [{ kind: 'image', path: 'a/01.jpg' }, { kind: 'image', path: 'a/02.jpg' }], cover_path: null }),
    mk({ id: 'p3', slot: 3, slot_time: inH(-1), title_en: 'Missed slot' }),
    mk({ id: 'p4', slot: 4, status: 'failed', status_reason: 'tiktok: upload rejected' }),
  ];
});

describe('Content page', () => {
  it('one card per piece: video inline with poster, slides, times, caption with English under, held/failed reasons', async () => {
    await contentView(root());
    await flush();
    expect(calls[0]).toEqual(['kr8_admin_content_list', { p_day: today }]);
    const cards = root().querySelectorAll('[data-piece]');
    expect(cards).toHaveLength(4);
    const v = root().querySelector<HTMLVideoElement>('[data-piece="p1"] video')!;
    expect(v.hasAttribute('playsinline')).toBe(true);
    expect(v.getAttribute('poster')).toContain('/s1/cover.jpg');
    expect(root().querySelectorAll('[data-piece="p2"] .cq-slides img')).toHaveLength(2);
    expect(root().querySelector('[data-piece="p1"] [data-slot-time]')!.textContent).toMatch(/Bangkok · .* India$/);
    const cap = root().querySelector('[data-piece="p1"] [data-caption]')!;
    expect([...cap.children].map((c) => c.className)).toEqual(['th', 'en']);
    expect(root().querySelector('[data-piece="p3"]')!.getAttribute('data-status')).toBe('held');
    expect(root().querySelector('[data-piece="p3"] [data-reason]')!.textContent).toMatch(/Not approved by slot time/);
    expect(root().querySelector('[data-piece="p4"] [data-reason]')!.textContent).toMatch(/upload rejected/);
    expect(root().querySelector('#cqApproveAll')!.textContent).toBe('Approve all (2)');
    expect(root().querySelectorAll('.cq-days a')).toHaveLength(9);
    expect(root().textContent).not.toMatch(/undefined|null|NaN/);
  });

  it('Change: chips fill the note, empty note is refused, Send saves it', async () => {
    await contentView(root()); await flush();
    (root().querySelector('#cqChange-p1') as HTMLButtonElement).click();
    const send = root().querySelector('#cqSendChange-p1') as HTMLButtonElement;
    send.click();
    expect(root().querySelector('[data-piece="p1"] .cq-chg .cq-msg')!.textContent).toMatch(/short note/);
    (root().querySelector('[data-piece="p1"] [data-chip-note="Hook weak"]') as HTMLButtonElement).click();
    (root().querySelector('[data-piece="p1"] [data-chip-note="Not Bangkok"]') as HTMLButtonElement).click();
    expect((root().querySelector('#cqNote-p1') as HTMLInputElement).value).toBe('Hook weak · Not Bangkok');
    send.click(); await flush();
    expect(calls.find((c) => c[0] === 'kr8_admin_content_decide')![1]).toEqual({ p_id: 'p1', p_action: 'change', p_note: 'Hook weak · Not Bangkok' });
    const card = root().querySelector('[data-piece="p1"]')!;
    expect(card.getAttribute('data-status')).toBe('change');
    expect(card.textContent).toMatch(/Your note: Hook weak · Not Bangkok/);
  });

  it('Approve and Drop update the card in place; approved can still be dropped', async () => {
    await contentView(root()); await flush();
    (root().querySelector('#cqApprove-p1') as HTMLButtonElement).click(); await flush();
    expect(root().querySelector('[data-piece="p1"] [data-chip]')!.textContent).toBe('Approved');
    expect(root().querySelector('#cqApproveAll')!.textContent).toBe('Approve all (1)');
    (root().querySelector('#cqDrop-p1') as HTMLButtonElement).click(); await flush();
    expect(root().querySelector('[data-piece="p1"]')!.getAttribute('data-status')).toBe('dropped');
    expect(root().querySelector('#cqApprove-p1')!.textContent).toBe('Bring back · approve');
  });

  it('Approve all approves only the review pieces still before their slot, then the button goes', async () => {
    await contentView(root()); await flush();
    (root().querySelector('#cqApproveAll') as HTMLButtonElement).click(); await flush(); await flush();
    expect(calls.some((c) => c[0] === 'kr8_admin_content_approve_all' && c[1].p_day === today)).toBe(true);
    expect(ROWS.map((r) => r.status)).toEqual(['approved', 'approved', 'review', 'failed']);
    expect(root().querySelector('#cqApproveAll')).toBeNull();
    expect(root().querySelector('[data-piece="p3"]')!.getAttribute('data-status')).toBe('held');
  });

  it('empty day shows the arrival line', async () => {
    ROWS = [];
    await contentView(root()); await flush();
    expect(root().querySelector('#cqEmpty')!.textContent).toBe('No pieces yet for today. They arrive by 09:30 Bangkok.');
  });

  it('Needs you card shows the waiting count and links to #content', async () => {
    const c = contentNeedsCard(); document.body.append(c); await flush(); await flush();
    const a = c.querySelector('a')!;
    expect(a.getAttribute('href')).toBe('#content');
    expect(a.textContent).toMatch(/^2/);
    ROWS = [];
    const c2 = contentNeedsCard(); await flush(); await flush();
    expect(c2.children).toHaveLength(0);
  });

  it('Tomorrow chip comes first with its waiting count; Today stays the default; Approve all acts on the chosen day', async () => {
    const tmr = new Date(Date.parse(today + 'T00:00:00Z') + 86400_000).toISOString().slice(0, 10);
    await contentView(root()); await flush(); await flush();
    const chips = [...root().querySelectorAll<HTMLAnchorElement>('.cq-days a')];
    expect(chips[0].getAttribute('href')).toBe('#content/' + tmr);
    expect(chips[0].textContent).toBe('Tomorrow · 2');
    expect(chips[1].className).toBe('on');
    expect(calls[0]).toEqual(['kr8_admin_content_list', { p_day: today }]);
    calls.length = 0;
    await contentView(root(), tmr); await flush(); await flush();
    expect(calls[0]).toEqual(['kr8_admin_content_list', { p_day: tmr }]);
    expect(root().querySelector('#cqTomorrow')!.className).toBe('on');
    root().querySelector<HTMLButtonElement>('#cqApproveAll')!.click(); await flush(); await flush();
    expect(calls.find((c) => c[0] === 'kr8_admin_content_approve_all')).toEqual(['kr8_admin_content_approve_all', { p_day: tmr }]);
  });

  it('home card also says how many wait for tomorrow', async () => {
    const c = contentNeedsCard(); document.body.append(c); await flush(); await flush(); await flush();
    expect(c.querySelector('#v2ContentTmr')!.textContent).toBe('Approve, change or drop · Tomorrow: 2 waiting');
  });
});
