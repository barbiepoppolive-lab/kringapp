import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ContentRow } from './contentLogic';
const calls: [string, Record<string, unknown>][] = [];
vi.mock('./shared', async () => ({ ...(await vi.importActual<typeof import('./shared')>('./shared')), rpc: async (fn: string, a: Record<string, unknown>) => { calls.push([fn, a]); return { status: a.p_action === 'drop' ? 'dropped' : 'approved' }; } }));
import { contentCard } from './contentAdmin';
import { editNote, scriptLines } from './contentScript';
const row = (o: Partial<ContentRow> = {}): ContentRow => ({ id: 'x', day: '2026-12-26', slot: 5, slot_time: new Date(Date.now() + 9e6).toISOString(), format: 'carousel', title_en: 'SCRIPT · Cats',
  caption_th: '1. เพื่อนเรา มีข้อเสียข้อเดียว\n2. เขาบอกว่า แค่แวะมา\nแคปชัน: มีเพื่อนเพิ่ม', caption_en: "1. My friend has only one bad habit.  [Picture: a man under fifteen cats]\n2. He says they're just visiting.  [Picture: fifteen bowls in a li]\nCaption: Three new friends.",
  stage: 'Script to approve', why_en: 'w', media: [], cover_path: null, platforms: [], status: 'review', status_reason: null, founder_note: null, decided_at: null, posted: {}, created_at: '', ...o });
const q = (c: HTMLElement, s: string) => c.querySelector(s) as HTMLElement;
beforeEach(() => { calls.length = 0; });
describe('script card', () => {
  it('reads lines, pictures and caption', () => { const l = scriptLines(row()); expect(l.map((x) => x.key)).toEqual(['1', '2', 'caption']); expect(l[0]).toMatchObject({ en: 'My friend has only one bad habit.', picture: 'a man under fifteen cats', th: 'เพื่อนเรา มีข้อเสียข้อเดียว' }); });
  it('approve without edits sends no note', async () => { const c = contentCard(row(), {}, () => {}); q(c, '#cqApprove-x').click(); await Promise.resolve(); expect(calls[0][1]).toEqual({ p_id: 'x', p_action: 'approve', p_note: null }); });
  it('edited words travel with the approval', async () => {
    const c = contentCard(row(), {}, () => {}); const t = q(c, '[data-line="2"]') as HTMLTextAreaElement; t.value = 'He says they pay | rent.'; t.dispatchEvent(new Event('input'));
    expect(q(c, '#cqApprove-x').textContent).toBe('Save + approve'); q(c, '[data-more]').click(); q(c, '#cqApprove-x').click(); await Promise.resolve();
    expect(calls[0][1].p_note).toBe('2> He says they pay rent. | MORE LIKE THIS'); });
  it('reject asks for a reason first', async () => { const c = contentCard(row(), {}, () => {}); q(c, '#cqDrop-x').click(); expect(calls.length).toBe(0); q(c, '[data-why="Not funny"]').click(); await Promise.resolve(); expect(calls[0][1]).toEqual({ p_id: 'x', p_action: 'drop', p_note: 'Not funny' }); });
  it('too many edits are refused, not cut', () => { const l = scriptLines(row()); expect(() => editNote(l, { 1: 'a'.repeat(300), 2: 'b'.repeat(300) }, false)).toThrow(/Too many changes/); });
  it('finished post: AI label is unset until he taps', async () => {
    const f = row({ stage: 'Finished post', caption_th: 'ไทย', caption_en: 'Thai' }); let c = contentCard(f, {}, () => {}); expect(q(c, '[data-script]')).toBeNull(); q(c, '#cqApprove-x').click(); await Promise.resolve(); expect(calls[0][1].p_note).toBeNull();
    c = contentCard(f, {}, () => {}); q(c, '[data-ai="on"]').click(); q(c, '#cqApprove-x').click(); await Promise.resolve(); expect(calls[1][1].p_note).toBe('AI LABEL ON'); });
  it('old pieces keep their old card', () => { const c = contentCard(row({ stage: 'Problem aware' }), {}, () => {}); expect(q(c, '#cqDrop-x').textContent).toBe('Drop'); expect(q(c, '[data-script]')).toBeNull(); });
});
