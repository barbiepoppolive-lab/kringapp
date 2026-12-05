import { describe, expect, it } from 'vitest';
import { isStoredPhoto, onPhotoError } from './photoUrl';
import { isRealPhoto, photoFirst } from './peopleSort';
import { NEUTRAL_IMG } from './v8Data';

const SUPA = 'https://pedxoxpammnyfnizljyj.supabase.co/storage/v1/object/public/kr8-avatars/';
const tok = '0123456789abcdef0123456789abcdef';

describe('m312 stored member photos', () => {
  it('knows a stored photo link, direct or through the edge', () => {
    expect(isStoredPhoto(`${SUPA}m/${tok}_c.webp`)).toBe(true);
    expect(isStoredPhoto(`/media/pub/kr8-avatars/m/${tok}_t.webp`)).toBe(true);
    expect(isStoredPhoto(`${SUPA}m/${tok}.jpg`)).toBe(true);
    expect(isStoredPhoto('https://pedxoxpammnyfnizljyj.supabase.co/storage/v1/object/public/kr8-venue-photos/x.jpg')).toBe(false);
    expect(isStoredPhoto('https://evil.example.com/kr8-avatars/m/x.webp')).toBe(false);
    expect(isStoredPhoto(NEUTRAL_IMG)).toBe(false);
    expect(isStoredPhoto(null)).toBe(false);
  });
  it('People still puts real photos first, stored links and data: photos alike', () => {
    const data = 'data:image/jpeg;base64,' + 'A'.repeat(300);
    expect(isRealPhoto(`${SUPA}m/${tok}_c.webp`)).toBe(true);
    expect(isRealPhoto(data)).toBe(true);
    expect(isRealPhoto(NEUTRAL_IMG)).toBe(false);
    const out = photoFirst([{ id: 'a', img: NEUTRAL_IMG }, { id: 'b', img: `/media/pub/kr8-avatars/m/${tok}_c.webp` }, { id: 'c', img: data }]);
    expect(out.map((p) => p.id)).toEqual(['b', 'c', 'a']);
  });
  it('a broken edge photo is asked straight from Storage once, then the neutral picture', () => {
    const im = document.createElement('img');
    im.setAttribute('src', `/media/pub/kr8-avatars/m/${tok}_c.webp`);
    const ev = { currentTarget: im } as unknown as Parameters<typeof onPhotoError>[0];
    onPhotoError(ev);
    expect(im.getAttribute('src')).toBe(`${SUPA}m/${tok}_c.webp`);
    onPhotoError(ev);
    expect(im.getAttribute('src')).toBe(NEUTRAL_IMG);
    onPhotoError(ev);
    expect(im.getAttribute('src')).toBe(NEUTRAL_IMG);
  });
});
