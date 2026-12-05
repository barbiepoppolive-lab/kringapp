/**
 * m312 (5 Dec, photos to Storage): member photos now come as short links to the public bucket kr8-avatars (thumb / card / full
 * WebP or JPEG) instead of whole pictures inside the data. A member without a stored copy yet still comes as the old data: URL,
 * so both kinds must work everywhere. On kringapp.com the links go through our own edge cache (/media/pub/kr8-avatars/...).
 */
import type { SyntheticEvent } from 'react';
import { NEUTRAL_IMG } from './v8Data';

const STORED = /^(?:https:\/\/[a-z0-9]+\.supabase\.co\/storage\/v1\/object\/public|\/media\/pub)\/kr8-avatars\/[A-Za-z0-9._/-]+\.(?:webp|jpe?g|png)$/;
const SUPA_PUB = 'https://pedxoxpammnyfnizljyj.supabase.co/storage/v1/object/public/';

/** a member photo kept in Storage (m312), direct or through the edge */
export const isStoredPhoto = (s: string | null | undefined): boolean => typeof s === 'string' && STORED.test(s);

/**
 * <img onError>: a stored photo that fails through the edge cache is asked once straight from Storage; anything else that
 * fails shows the neutral picture (never a broken-image icon). Runs at most twice per <img>.
 */
export function onPhotoError(e: SyntheticEvent<HTMLImageElement>): void {
  const im = e.currentTarget;
  const src = im.getAttribute('src') || '';
  if (im.dataset.kfb !== '1' && src.startsWith('/media/pub/kr8-avatars/')) {
    im.dataset.kfb = '1';
    im.src = SUPA_PUB + src.slice('/media/pub/'.length);
    return;
  }
  if (im.dataset.kfb === '2') return;
  im.dataset.kfb = '2';
  im.src = NEUTRAL_IMG;
}
