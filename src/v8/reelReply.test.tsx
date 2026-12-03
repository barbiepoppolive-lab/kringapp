/** "Reply to this Reel" (founder 3 Dec, variant C, m285): stickers in English and Thai, the sheet's states, the server guards. */
import { describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fireEvent, render, waitFor } from '@testing-library/react';
import { isSticker, rrError, rrTx, stickerBody, stickerEmoji, stickerLabel, STICKERS } from './reelReply';
import { ReelReplySheet, type ReelReplyTarget } from './V5ReelReply';
import { goPlaceName } from './V5Go';

const THAI = /[\u0E01-\u0E3A\u0E40-\u0E5B]/;
const T: ReelReplyTarget = { postId: 'p1', name: 'Happy Linn', photo: null, poster: null, caption: 'Spicy noodle som tum', place: 'Bangkok' };
type Send = (code: string, line: string) => Promise<string | null>;
const sheet = (lang: string, info: { left: number; limit: number; repliesOn: boolean } | null, onSend: Send = vi.fn(() => Promise.resolve(null))) =>
  render(<div className="v8-app-root"><ReelReplySheet lang={lang} target={T} info={info} onClose={() => undefined} onSend={onSend} onProfileHi={() => undefined} /></div>);

describe('stickers: one code, each reader’s own language', () => {
  it('4 stickers in the founder’s order, English and Thai exactly as the design', () => {
    expect(STICKERS.map((s) => s.code)).toEqual(['yum', 'where', 'take', 'hi']);
    expect(STICKERS.map((s) => `${s.emoji} ${stickerLabel('en', s.code)}`)).toEqual(['😋 Yum!', '📍 Where is this?', '🙌 Take me next time!', '👋 Hi from Kring!']);
    expect(STICKERS.map((s) => `${s.emoji} ${stickerLabel('th', s.code)}`)).toEqual(['😋 แซ่บ!', '📍 ที่ไหนอะ?', '🙌 คราวหน้าพาไปด้วย!', '👋 หวัดดีจากกริ๊ง!']);
    expect(stickerLabel('zh', 'yum')).toBe('Yum!');   // every other app language reads English
    expect(isSticker('kiss')).toBe(false); expect(stickerLabel('en', 'kiss')).toBe(''); expect(stickerEmoji(null)).toBe('');
  });
  it('the stored first message ("📍 line") reads as the sticker in the reader’s language + the line', () => {
    expect(stickerBody('en', 'where', '📍 Which soi is this?')).toEqual({ label: 'Where is this?', emoji: '📍', line: 'Which soi is this?' });
    expect(stickerBody('th', 'where', '📍 Which soi is this?')).toEqual({ label: 'ที่ไหนอะ?', emoji: '📍', line: 'Which soi is this?' });
    expect(stickerBody('th', 'yum', '😋')).toEqual({ label: 'แซ่บ!', emoji: '😋', line: '' });
    expect(stickerBody('en', 'yum', 'Hello there')).toBeNull();
  });
  it('small fixes: "1 person said hi" (not "1 people"), Thai 1 คนทักทายคุณ; titles in Thai mode', () => {
    expect(rrTx('en').saidHi(1)).toBe('1 person said hi');
    expect(rrTx('en').saidHi(3)).toBe('3 people said hi');
    expect(rrTx('th').saidHi(1)).toBe('1 คนทักทายคุณ');
    expect(rrTx('th').hiTitle(1, 1)).toBe('ทักทายคุณ (1 จาก 1)');
    expect(rrTx('th').reviewTitle(1, 2)).toBe('ตอบรีลของคุณ (1 จาก 2)');
    expect(rrTx('en').reviewTitle(1, 1)).toBe('Replied to your Reel (1 of 1)');
    expect(rrTx('th').replied('Mint')).toBe('Mint ตอบรีลของคุณ');
    expect(rrTx('th').toggle).toBe('เปิดให้ตอบรีลของฉัน');
    expect(rrTx('en').toggle).toBe('Replies on my Reels');
  });
  it('server answers become short lines in the member’s language', () => {
    expect(rrError('en', 'REPLIES_OFF')).toBe('Reel replies are off for this person');
    expect(rrError('th', 'DAILY_LIMIT')).toMatch(THAI);
    expect(rrError('en', 'SOMETHING_ELSE')).toBeNull();
  });
  it('viewer place chip: "Bangkok" reads กรุงเทพฯ in Thai mode', () => {
    const L = (s: string) => ({ Bangkok: 'กรุงเทพฯ' } as Record<string, string>)[s] || s;
    expect(goPlaceName('th', L, 'Bangkok', null)).toBe('กรุงเทพฯ');
    expect(goPlaceName('th', L, 'Prima Amphawa', 'พรีมา อัมพวา')).toBe('พรีมา อัมพวา');
    expect(goPlaceName('en', L, 'Bangkok', 'กรุงเทพฯ')).toBe('Bangkok');
  });
});

describe('the Reply to this Reel sheet', () => {
  it('English: Reel card, one-tap stickers, optional line, 12 left today; one tap sends the sticker with the line', async () => {
    const onSend = vi.fn<Send>(() => Promise.resolve(null));
    const { container } = sheet('en', { left: 12, limit: 15, repliesOn: true }, onSend);
    expect(container.querySelector('.rr-hd h3')!.textContent).toBe('Reply to this Reel');
    expect(container.querySelector('#rrReel')!.textContent).toBe('Replying to Happy Linn’s ReelSpicy noodle som tum · Bangkok');
    expect([...container.querySelectorAll('[data-sticker]')].map((b) => b.textContent)).toEqual(['😋Yum!', '📍Where is this?', '🙌Take me next time!', '👋Hi from Kring!']);
    expect(container.querySelector('#rrLine')!.getAttribute('placeholder')).toBe('Add one line (optional)');
    expect(container.querySelector('#rrRule')!.textContent).toBe('1 hello · when they reply, chat opens · 12 left today');
    fireEvent.change(container.querySelector('#rrLine')!, { target: { value: 'Which soi?' } });
    fireEvent.click(container.querySelector('[data-sticker="where"]')!);
    await waitFor(() => expect(onSend).toHaveBeenCalledWith('where', 'Which soi?'));
  });
  it('Thai mode is Thai only', () => {
    const { container } = sheet('th', { left: 12, limit: 15, repliesOn: true });
    const text = container.textContent || '';
    expect(text).toContain('ตอบรีลนี้');
    expect(text).toContain('ตอบกลับรีลของ Happy Linn');
    expect(text).toContain('วันนี้เหลือ 12 ครั้ง');
    expect(container.querySelector('#rrLine')!.getAttribute('placeholder')).toBe('เพิ่มข้อความสั้น ๆ (ไม่ใส่ก็ได้)');
    // only the member's name, caption and place (data) are not Thai
    const ui = text.replace('Happy Linn', '').replace('Spicy noodle som tum', '').replace('Bangkok', '');
    expect(ui).not.toMatch(/[A-Za-z]{3,}/);
  });
  it('limit reached: the note, stickers locked, no input', () => {
    const onSend = vi.fn<Send>(() => Promise.resolve(null));
    const { container } = sheet('en', { left: 0, limit: 15, repliesOn: true }, onSend);
    expect(container.querySelector('#rrLimit')!.textContent).toBe('⏳You’ve said hi to 15 people todayMore tomorrow. You can still like and save.');
    expect([...container.querySelectorAll('[data-sticker]')].every((b) => (b as HTMLButtonElement).disabled)).toBe(true);
    expect(container.querySelector('#rrLine')).toBeNull();
    fireEvent.click(container.querySelector('[data-sticker="yum"]')!);
    expect(onSend).not.toHaveBeenCalled();
  });
  it('replies off: says so (Thai), stickers locked, say hi from the profile instead', () => {
    const { container } = sheet('th', { left: 12, limit: 15, repliesOn: false });
    expect(container.querySelector('#rrOff')!.textContent).toContain('Happy Linn ปิดการตอบรีลไว้');
    expect(container.querySelector('#rrProfileHi')!.textContent).toBe('ทักทายจากโปรไฟล์');
    expect([...container.querySelectorAll('[data-sticker]')].every((b) => (b as HTMLButtonElement).disabled)).toBe(true);
  });
  it('a refused send shows the server’s line under the input', async () => {
    const onSend = vi.fn<Send>(() => Promise.resolve('That line can’t be sent: no phone numbers, LINE IDs or links.'));
    const { container } = sheet('en', { left: 3, limit: 15, repliesOn: true }, onSend);
    fireEvent.change(container.querySelector('#rrLine')!, { target: { value: 'call 0812345678' } });
    fireEvent.click(container.querySelector('#rrSend')!);
    await waitFor(() => expect(container.querySelector('#rrErr')!.textContent).toContain('no phone numbers'));
    expect(onSend).toHaveBeenCalledWith('hi', 'call 0812345678');
  });
  it('while the server check runs, nothing can be sent', () => {
    const { container } = sheet('en', null);
    expect([...container.querySelectorAll('[data-sticker]')].every((b) => (b as HTMLButtonElement).disabled)).toBe(true);
  });
});

describe('m285 server guards (the SQL; run end to end in bus/drop/reel_reply/dry_run.sql, 31/31)', () => {
  const sql = fs.readFileSync(path.resolve(__dirname, '../../supabase/migrations/m285_reel_reply.sql'), 'utf8');
  const undo = fs.readFileSync(path.resolve(__dirname, '../../supabase/migrations/m285_reel_reply_UNDO.sql'), 'utf8');
  it('every new chat refuses ghost, test (unless test-to-test) and held-as-minor receivers, with the neutral KR8_NO_PERSON', () => {
    expect(sql).toMatch(/create trigger kr8_hello_receiver_threads before insert on public\.kr8_threads/);
    expect(sql).toMatch(/public\.kr8_is_ghost\(rcv\) or public\.kr8_minor_held\(rcv\)\s+or \(public\.kr8_is_test_member\(rcv\) and not public\.kr8_is_test_member\(new\.opened_by\)\)/);
    expect(sql).toMatch(/raise exception 'KR8_NO_PERSON'/);
  });
  it('a Reel reply is the existing hello (rules unchanged) + the Reel and the sticker code; replies off is enforced', () => {
    expect(sql).toMatch(/tid := public\.kr8_send_hello\(p\.author,/);
    expect(sql).toMatch(/raise exception 'KR8_REPLIES_OFF'/);
    expect(sql).toMatch(/check \(reel_sticker is null or reel_sticker in \('yum', 'where', 'take', 'hi'\)\)/);
    expect(sql).not.toMatch(/kr8_rings|ring_events|kr8_add_rings/i);   // no Rings for sending or receiving
  });
  it('signed-in only; an UNDO removes everything', () => {
    for (const fn of ['kr8_reel_hello(uuid, text, text)', 'kr8_reel_reply_info(uuid)', 'kr8_reel_replies()', 'kr8_set_reel_replies(boolean)', 'kr8_reel_replies_on()']) {
      expect(sql).toContain(`revoke execute on function public.${fn} from public, anon;`);
      expect(undo).toContain(`drop function if exists public.${fn};`);
    }
    expect(undo).toContain('drop trigger if exists kr8_hello_receiver_threads on public.kr8_threads;');
  });
});
