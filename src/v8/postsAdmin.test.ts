// m402 · admin Lemon8 + Pantip one-tap card helpers: caption text, slide names, Save images (share sheet → downloads fallback).
import { describe, expect, it, vi } from 'vitest';
import { PLATFORM, captionText, isSocialPost, loadSlides, postsTitle, saveSlides, slideName, type SocialPost } from '../venue/postsAdmin';

const row: SocialPost = { id: 'p1', platform: 'pantip', day: '2026-12-13', set_code: 'c1', title: 'แชทแรกแบบไหนคนกรุงเทพฯ เลิกตอบ',
  caption_th: 'คำตอบจริงจาก Ask BKK', caption_en: 'Real answers from Ask BKK', tags: ['bangkok', '#กรุงเทพ', ' '], images: ['https://x/1.png', 'https://x/2.jpg'],
  status: 'pending', posted_at: null, posted_url: null, created_at: '2026-12-13T02:00:00Z' };

describe('postsAdmin', () => {
  it('caption: Pantip gets its title on top, tags last with #', () => {
    expect(captionText(row)).toBe('แชทแรกแบบไหนคนกรุงเทพฯ เลิกตอบ\n\nคำตอบจริงจาก Ask BKK\n\n#bangkok #กรุงเทพ');
    expect(captionText({ ...row, platform: 'lemon8' })).toBe('คำตอบจริงจาก Ask BKK\n\n#bangkok #กรุงเทพ');
    expect(captionText({ ...row, tags: [] , platform: 'lemon8' })).toBe('คำตอบจริงจาก Ask BKK');
  });
  it('slide names keep the order', () => {
    expect(slideName(row, 0, 'image/png')).toBe('kring-2026-12-13-c1-pantip-01.png');
    expect(slideName(row, 9)).toBe('kring-2026-12-13-c1-pantip-10.jpg');
  });
  it('row guard + title + open links', () => {
    expect(isSocialPost(row)).toBe(true);
    expect(isSocialPost({ ...row, platform: 'x' })).toBe(false);
    expect(isSocialPost(null)).toBe(false);
    expect(postsTitle(2, [{ platform: 'lemon8' }, { platform: 'pantip' }])).toBe('2 carousels to post · Lemon8 + Pantip');
    expect(PLATFORM.lemon8.open.startsWith('https://')).toBe(true);
    expect(PLATFORM.pantip.open.startsWith('https://')).toBe(true);
  });
  it('loadSlides fetches every slide in order and fails loudly on a missing one', async () => {
    const f = vi.fn(async (u: string) => ({ ok: !u.endsWith('/bad'), blob: async () => new Blob(['x'], { type: u.endsWith('.png') ? 'image/png' : 'image/jpeg' }) }) as unknown as Response);
    const files = await loadSlides(row, f as unknown as typeof fetch);
    expect(files.map((x) => x.name)).toEqual(['kring-2026-12-13-c1-pantip-01.png', 'kring-2026-12-13-c1-pantip-02.jpg']);
    await expect(loadSlides({ ...row, images: ['https://x/bad'] }, f as unknown as typeof fetch)).rejects.toThrow('SLIDE_1');
  });
  it('saveSlides: share sheet when files can be shared, cancel stays cancel, else downloads', async () => {
    const files = [new File(['a'], 'a.jpg', { type: 'image/jpeg' })];
    const share = vi.fn(async () => undefined);
    expect(await saveSlides(files, { canShare: () => true, share })).toBe('shared');
    expect(share).toHaveBeenCalledWith({ files });
    const abort = Object.assign(new Error('x'), { name: 'AbortError' });
    expect(await saveSlides(files, { canShare: () => true, share: async () => { throw abort; } })).toBe('cancelled');
    const clicks: string[] = [];
    (URL as unknown as { createObjectURL: (b: Blob) => string }).createObjectURL = () => 'blob:x';
    (URL as unknown as { revokeObjectURL: (u: string) => void }).revokeObjectURL = () => undefined;
    const doc = { body: { append: () => undefined }, createElement: () => ({ style: {}, download: '', click() { clicks.push(this.download); }, remove() {} }) } as unknown as Document;
    expect(await saveSlides(files, { canShare: () => false }, doc)).toBe('downloaded');
    expect(clicks).toEqual(['a.jpg']);
    expect(await saveSlides([], {})).toBe('failed');
  });
});
