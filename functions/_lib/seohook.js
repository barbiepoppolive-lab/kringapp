// SEO landing hook (30 Nov): a slim "open the app" hook on every blog post and Ask BKK page, for people who arrive from Google.
//   1. an inline card after the first paragraph: 4 real member Reel posters + one line + one button
//   2. a slim sticky bar on phones (appears after the reader scrolls, hides while the card is on screen, dismissible for 7 days)
// One language per page. One button per hook, always to https://kringapp.com/app/?ref=seo_<page-slug> so each page is tracked.
// Posters: approved Reels of face-verified 18+ members who turned on "show my Reels on the web" and promo consent (kr8_web_public_post,
// not kr8_minor_held, verified, age_ok_at, promo_ok). No names anywhere. Small copies live in /assets/hook/ (re-check: check_hook_members.sh).
// Core Web Vitals: the card is in the server HTML with fixed image ratios (no layout shift), images lazy, the bar is position:fixed
// and only moves with transform, no web fonts or extra requests besides the tiny images.

export const HOOK_V = '30nov-1';
const TILES = ['qty5hb6', '8rz5y6g', 'd5pzf8b', 'qbcwa3t'];   // Reel short ids (poster copies in /assets/hook/t-<id>.webp)
const FACES = ['8rz5y6g', 'qbcwa3t', 'qty5hb6'];              // round crops for the bar (/assets/hook/a-<id>.webp)
const REF_RE = /^[a-z0-9_-]{3,40}$/;                           // same rule as the app (src/v8/v5Liff.ts)

const T = {
  en: {
    blog: 'Real people sharing their Thailand in Reels. Say hi and make new friends.',
    ask: 'Want more tips like these? Say hi to real people on Kring and make new friends.',
    btn: 'Open Kring · free', bar: 'New friends on Kring', barBtn: 'Open', close: 'Close', alt: "A Kring member's Reel", label: 'Kring app',
  },
  th: {
    blog: 'คนจริง รีลจริง ทักทายกัน แล้วได้เพื่อนใหม่บนกริ๊ง!',
    ask: 'อยากรู้เคล็ดลับแบบนี้อีก? ทักคนจริงบนกริ๊ง! แล้วได้เพื่อนใหม่',
    btn: 'เปิดกริ๊ง! ฟรี', bar: 'หาเพื่อนใหม่บนกริ๊ง!', barBtn: 'เปิดแอป', close: 'ปิด', alt: 'รีลจากสมาชิกกริ๊ง!', label: 'แอปกริ๊ง!',
  },
};

export const hookRef = (slug) => {
  const r = `seo_${String(slug || '').toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '')}`.slice(0, 40).replace(/-+$/, '');
  return REF_RE.test(r) ? r : 'seo_web';
};
export const hookHref = (slug) => `https://kringapp.com/app/?ref=${hookRef(slug)}`;

export const HOOK_CSS = `<style id="kh-css">
.kh-card{margin:22px 0;border-radius:22px;padding:1px;background:linear-gradient(135deg,rgba(91,140,255,.75),rgba(255,79,216,.75));box-shadow:0 10px 34px rgba(0,0,0,.35)}
.kh-in{display:block;border-radius:21px;padding:12px 12px 14px;background:#0f0d1c;color:#fff;text-decoration:none;-webkit-tap-highlight-color:transparent}
.kh-row{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
.kh-row span{position:relative;display:block;border-radius:13px;overflow:hidden;background:#1b1830;aspect-ratio:9/16}
.kh-row img{display:block;width:100%;height:100%;object-fit:cover}
.kh-row span::after{content:"";position:absolute;right:6px;bottom:6px;width:0;height:0;border-left:8px solid rgba(255,255,255,.92);border-top:5px solid transparent;border-bottom:5px solid transparent;filter:drop-shadow(0 1px 2px rgba(0,0,0,.6))}
.kh-line{margin:12px 2px 0;font-size:15px;line-height:1.5;font-weight:700;color:#fff}
html[lang=th] .kh-line{line-height:1.65}
.kh-btn{display:flex;align-items:center;justify-content:center;gap:8px;height:48px;margin-top:12px;border-radius:999px;font-weight:800;font-size:15.5px;color:#fff;background:linear-gradient(90deg,#5B8CFF,#FF4FD8)}
.kh-rk{position:relative;display:inline-block;width:25px;height:16px;flex:none}.kh-rk i{position:absolute;top:0;width:16px;height:16px;border-radius:50%;border:2.5px solid #fff;box-sizing:border-box}.kh-rk i+i{left:9px;opacity:.85}
.kh-bar{position:fixed;z-index:60;left:10px;right:10px;bottom:calc(10px + env(safe-area-inset-bottom,0px));display:flex;align-items:center;gap:10px;height:58px;padding:0 6px 0 10px;border-radius:999px;
  background:rgba(15,13,28,.86);-webkit-backdrop-filter:blur(14px) saturate(140%);backdrop-filter:blur(14px) saturate(140%);border:1px solid rgba(255,255,255,.14);box-shadow:0 12px 30px rgba(0,0,0,.45);
  transform:translateY(calc(100% + 24px));visibility:hidden;transition:transform .32s cubic-bezier(.2,.8,.2,1),visibility 0s linear .32s}
.kh-bar.kh-on{transform:none;visibility:visible;transition:transform .32s cubic-bezier(.2,.8,.2,1)}
.kh-av{display:flex;flex:none}.kh-av img{width:30px;height:30px;border-radius:50%;object-fit:cover;border:2px solid #5B8CFF;background:#1b1830}.kh-av img+img{margin-left:-9px;border-color:#FF4FD8}.kh-av img+img+img{border-color:#8b5cff}
.kh-bt{flex:1;min-width:0;font-size:13.5px;line-height:1.25;font-weight:700;color:#fff}
@media (max-width:400px){.kh-bar{gap:8px;padding-left:8px}.kh-av img+img{display:none}.kh-go{padding:0 13px}.kh-bt{font-size:13px}}
.kh-go{flex:none;display:inline-flex;align-items:center;height:40px;padding:0 16px;border-radius:999px;font-weight:800;font-size:14px;color:#fff;text-decoration:none;background:linear-gradient(90deg,#5B8CFF,#FF4FD8)}
.kh-x{flex:none;width:36px;height:44px;margin:0 -2px 0 -6px;border:0;background:none;color:rgba(255,255,255,.6);font-size:20px;line-height:1;cursor:pointer}
@media (max-width:760px){body{padding-bottom:84px}}
@media (min-width:761px){.kh-bar{display:none}.kh-card{max-width:520px}}
.w>.kh-card{margin:2px 0}
@media (prefers-reduced-motion:reduce){.kh-bar,.kh-bar.kh-on{transition:none}}
</style>`;

/** inline card (one link: posters + one line + button). kind: 'blog' | 'ask' */
export function hookCard(lang, slug, kind = 'blog') {
  const t = T[lang === 'th' ? 'th' : 'en'];
  const imgs = TILES.map((s) => `<span><img src="/assets/hook/t-${s}.webp" alt="${t.alt}" width="216" height="384" loading="lazy" decoding="async"></span>`).join('');
  return `<aside class="kh-card" aria-label="${t.label}"><a class="kh-in" href="${hookHref(slug)}"><div class="kh-row">${imgs}</div><p class="kh-line">${kind === 'ask' ? t.ask : t.blog}</p><span class="kh-btn"><i class="kh-rk" aria-hidden="true"><i></i><i></i></i>${t.btn}</span></a></aside>`;
}

/** sticky bar for phones + its tiny script (scroll > 320px shows it, the card on screen hides it, × hides it for 7 days) */
export function hookBar(lang, slug) {
  const t = T[lang === 'th' ? 'th' : 'en'];
  const av = FACES.map((s) => `<img src="/assets/hook/a-${s}.webp" alt="" width="96" height="96" loading="lazy" decoding="async">`).join('');
  return `<div class="kh-bar" id="kh-bar" role="complementary" aria-label="${t.label}"><span class="kh-av" aria-hidden="true">${av}</span><span class="kh-bt">${t.bar}</span><a class="kh-go" href="${hookHref(slug)}">${t.barBtn}</a><button class="kh-x" type="button" aria-label="${t.close}">×</button></div>
<script>(function(){var b=document.getElementById('kh-bar');if(!b)return;var K='kh_x';try{if(Date.now()-(+localStorage.getItem(K)||0)<6048e5){b.parentNode.removeChild(b);return}}catch(e){}
var c=document.querySelector('.kh-card'),cin=false,raf=0;function u(){raf=0;b.classList.toggle('kh-on',(window.scrollY||0)>320&&!cin)}
function q(){if(!raf)raf=requestAnimationFrame(u)}if(c&&'IntersectionObserver' in window)new IntersectionObserver(function(e){cin=e[0].isIntersecting;q()}).observe(c);
addEventListener('scroll',q,{passive:true});b.querySelector('.kh-x').addEventListener('click',function(){b.classList.remove('kh-on');try{localStorage.setItem(K,String(Date.now()))}catch(e){}setTimeout(function(){if(b.parentNode)b.parentNode.removeChild(b)},400)})})();</script>`;
}
