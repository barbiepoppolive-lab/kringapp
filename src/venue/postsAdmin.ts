/**
 * admin → "Post on Lemon8 / Pantip" (13 Dec, founder: "like the Reddit one"). m402 kr8_social_posts: one row = one carousel set
 * for one platform on one day. Neither app has a posting API, so the card is one tap on the founder's phone:
 * Copy caption · Save images (share sheet with the files where the phone allows it, else one download per slide) · Open the app
 * (https link: opens the installed app, else the website) · Mark posted · Skip. The admin is English-first; the caption itself stays Thai.
 */
export type PostPlatform = 'lemon8' | 'pantip';
export type SocialPost = {
  id: string; platform: PostPlatform; day: string; set_code: string; title: string | null;
  caption_th: string; caption_en: string | null; tags: string[]; images: string[];
  status: 'pending' | 'posted' | 'skipped'; posted_at: string | null; posted_url: string | null; created_at: string;
};

export const PLATFORM: Record<PostPlatform, { label: string; open: string; openLabel: string; tip: string }> = {
  lemon8: {
    label: 'Lemon8', open: 'https://www.lemon8-app.com/', openLabel: 'Open Lemon8',
    tip: 'In Lemon8: tap +, pick the saved slides in order, paste the caption, post.',
  },
  pantip: {
    label: 'Pantip', open: 'https://pantip.com/forum/new_topic', openLabel: 'Open Pantip',
    tip: 'On Pantip: new topic, paste the title and the caption, add the saved slides, post.',
  },
};

export const isSocialPost = (r: unknown): r is SocialPost => {
  const x = r as SocialPost;
  return !!x && typeof x.id === 'string' && (x.platform === 'lemon8' || x.platform === 'pantip') && typeof x.caption_th === 'string' && Array.isArray(x.images);
};

/** what "Copy caption" puts on the clipboard: Pantip gets the title on top; hashtags last (Lemon8 reads them, Pantip ignores them) */
export function captionText(p: Pick<SocialPost, 'platform' | 'title' | 'caption_th' | 'tags'>): string {
  const tags = (p.tags || []).map((t) => t.trim()).filter(Boolean).map((t) => (t.startsWith('#') ? t : `#${t}`));
  const parts = [p.platform === 'pantip' && p.title ? p.title.trim() : '', p.caption_th.trim(), tags.join(' ')].filter(Boolean);
  return parts.join('\n\n');
}

/** file name per slide, in order, so the phone's gallery keeps them in slide order */
export const slideName = (p: Pick<SocialPost, 'day' | 'set_code' | 'platform'>, i: number, type = 'image/jpeg') =>
  `kring-${p.day}-${p.set_code}-${p.platform}-${String(i + 1).padStart(2, '0')}.${type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : 'jpg'}`;

/** the slides as Files. Fetched when the card shows, so the later tap still has its user-gesture permission for the share sheet (iPhone). */
export async function loadSlides(p: SocialPost, f: typeof fetch = fetch): Promise<File[]> {
  const out: File[] = [];
  for (let i = 0; i < p.images.length; i++) {
    const r = await f(p.images[i], { mode: 'cors', credentials: 'omit' });
    if (!r.ok) throw new Error('SLIDE_' + (i + 1));
    const b = await r.blob();
    const type = b.type || 'image/jpeg';
    out.push(new File([b], slideName(p, i, type), { type }));
  }
  return out;
}

type Nav = { canShare?: (d: ShareData) => boolean; share?: (d: ShareData) => Promise<void> };
/**
 * Save images: the share sheet with all slides ("Save N images" on iPhone, "Save to Photos"/Gallery on Android) where files can be
 * shared; otherwise one download per slide. Never throws.
 */
export async function saveSlides(files: File[], nav: Nav = navigator as unknown as Nav, doc: Document = document): Promise<'shared' | 'downloaded' | 'cancelled' | 'failed'> {
  if (!files.length) return 'failed';
  try {
    if (nav.share && nav.canShare?.({ files })) { await nav.share({ files }); return 'shared'; }
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') return 'cancelled';
    // NotAllowedError (gesture lost) etc. → fall through to downloads
  }
  try {
    for (const f of files) {
      const url = URL.createObjectURL(f);
      const a = doc.createElement('a'); a.href = url; a.download = f.name; a.rel = 'noopener'; a.style.display = 'none';
      doc.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    }
    return 'downloaded';
  } catch { return 'failed'; }
}

export const postsTitle = (n: number, rows: Pick<SocialPost, 'platform'>[]) => {
  const ps = [...new Set(rows.map((r) => PLATFORM[r.platform].label))];
  return `${n} carousel${n === 1 ? '' : 's'} to post${ps.length ? ' · ' + ps.join(' + ') : ''}`;
};
