/** 3 Dec (founder): "remove that option of users to use their reels for promotion videos ... put it inside terms and conditions". */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { KX_L, V5_L } from './v5Strings';
import { HELP_FAQS } from './helpFaq';

const src = (f: string) => fs.readFileSync(path.join(__dirname, f), 'utf8');
const K1 = 'I’m 18+ and agree to the {0} and {1}, including that my public posts may appear in Kring promotions.';

describe('the option is gone, only the option', () => {
  const app = src('KringAppV8.tsx');
  it('Settings has no promotion switch; other switches and the Terms dialog stay', () => {
    expect(app).not.toMatch(/id="setPromo"|v5SetPromo|v5PromoGet/);
    for (const id of ['id="setWebReels"', 'id="setCalm"', 'id="termsDlg"', 'id="termsAgree"', 'id="termsLater"']) expect(app, id).toContain(id);
  });
  it('sign-up line names promotion in one line, Thai mode Thai only', () => {
    expect(src('V5Sheets.tsx')).toContain(`props.L('${K1}')`);
    expect(KX_L.th[K1]).toBe('ฉันอายุ 18 ปีขึ้นไป และยอมรับ{0}และ{1} รวมถึงให้โพสต์สาธารณะของฉันอาจถูกนำไปใช้โปรโมตกริ๊ง!');
  });
  it('founder 3 Dec: no member-facing opt-out wording anywhere (Help answer is neutral, pop-up has no opt-out bullet)', () => {
    const f = HELP_FAQS.find((x) => x.id === 'promo_off')!;
    for (const t of [f.aEn, f.qEn]) expect(t).not.toMatch(/keep it out|opt.?out|turn off .*promotion|don’t want .*used|out of (future )?promotion/i);
    expect(f.aTh).not.toMatch(/ไม่นำไปโปรโมต|ไม่อยากให้ใช้/);
    expect(f.aEn).toContain('with your first name only');
    expect(f.aTh.replace(/kringapp\.com/g, '')).not.toMatch(/[A-Za-z]{3,}/);
    expect(app).not.toMatch(/Help chat and we’ll keep it out|Turn it off any time in Settings/);
    const all = Object.values(V5_L).flatMap((d) => Object.keys(d)).join('\n');
    expect(all).not.toContain('keep it out of future promotion');
  });
});

describe('admin: Exclude from promo', () => {
  const a = fs.readFileSync(path.join(__dirname, '../venue/adminV2.ts'), 'utf8');
  it('one switch per member that calls the admin-only RPC', () => {
    expect(a).toContain("'Exclude from promo'");
    expect(a).toContain("rpc('kr8_admin_set_no_promo', { p_user: uid, p_no: !off })");
    expect(a).not.toContain("kv('Promo use of content'");
  });
});

describe('m287 (database)', () => {
  const m = fs.readFileSync(path.join(__dirname, '../../supabase/migrations/m287_promo_terms.sql'), 'utf8');
  const u = fs.readFileSync(path.join(__dirname, '../../supabase/migrations/m287_promo_terms_UNDO.sql'), 'utf8');
  it('switch-offs are kept and exposed; everyone else covered', () => {
    expect(m).toContain('where m.promo_ok is not false and not coalesce(m.ghost, false)');
    expect(m).toContain('where m.promo_ok is false');
    expect(m).toContain('true as no_promo');
    expect(m).not.toMatch(/update public\.kr8_members set promo_ok = (true|null)\s+where (?!user_id = p_user)/);
  });
  it('admin functions: sign-in + admin check, closed to anon', () => {
    expect((m.match(/if auth\.uid\(\) is null then raise exception 'unauthenticated'/g) || []).length).toBe(2);
    expect((m.match(/if not public\.kr8_is_admin\(\) then raise exception 'KR8_FORBIDDEN'/g) || []).length).toBe(2);
    expect(m).toContain('revoke execute on function public.kr8_admin_set_no_promo(uuid, boolean) from public, anon;');
    expect(m).toContain('revoke all on public.kr8_no_promo_members from public, anon, authenticated;');
  });
  it('UNDO puts the old view and rule back', () => {
    expect(u).toContain('where m.promo_ok is true and m.terms_version >= public.kr8_promo_terms_min()');
    expect(u).toContain('drop function if exists public.kr8_admin_set_no_promo(uuid, boolean);');
    expect(u).toContain("array['signup', 'update', 'settings']");
  });
});
