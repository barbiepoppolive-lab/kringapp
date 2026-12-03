// 30 Nov (GEO): (1) log visits from AI crawlers / AI answer fetchers into kr8_ai_bot_visits (bot, path, ts) after the response is sent
// (ctx.waitUntil: no blocking, no slowdown, any error is swallowed); (2) serve the Markdown twins (*.md) as text/markdown with a
// canonical Link header pointing at the HTML page. Everything else passes through untouched.
import { sbHeaders } from './_lib/push-core.js';

const SUPA_DEFAULT = 'https://pedxoxpammnyfnizljyj.supabase.co';
// order matters: the more specific name first (ChatGPT-User before GPTBot etc.)
const BOTS = [
  ['OAI-SearchBot', /OAI-SearchBot/i], ['ChatGPT-User', /ChatGPT-User/i], ['GPTBot', /GPTBot/i],
  ['Claude-User', /Claude-User/i], ['Claude-SearchBot', /Claude-SearchBot/i], ['ClaudeBot', /ClaudeBot|anthropic-ai|Claude-Web/i],
  ['Perplexity-User', /Perplexity-User/i], ['PerplexityBot', /PerplexityBot/i],
  ['Google-Extended', /Google-Extended/i], ['Google-CloudVertexBot', /Google-CloudVertexBot/i], ['GoogleOther', /GoogleOther/i],
  ['Applebot-Extended', /Applebot-Extended/i], ['Applebot', /Applebot/i],
  ['meta-externalagent', /meta-externalagent/i], ['meta-externalfetcher', /meta-externalfetcher/i], ['FacebookBot', /FacebookBot/i],
  ['Bytespider', /Bytespider/i], ['CCBot', /CCBot/i], ['Amazonbot', /Amazonbot/i], ['DuckAssistBot', /DuckAssistBot/i],
  ['MistralAI-User', /MistralAI-User/i], ['cohere-ai', /cohere-(ai|training)/i], ['YouBot', /YouBot/i], ['PhindBot', /PhindBot/i],
  ['Diffbot', /Diffbot/i], ['ImagesiftBot', /ImagesiftBot/i], ['Timpibot', /Timpibot/i], ['AI2Bot', /AI2Bot/i], ['Kangaroo Bot', /Kangaroo Bot/i],
  ['PetalBot', /PetalBot/i], ['Bingbot', /bingbot/i], ['Googlebot', /Googlebot/i],
];
const botOf = (ua) => { for (const [n, re] of BOTS) if (re.test(ua)) return n; return /\b(ai|llm|gpt)[-_ ]?(bot|crawler|agent|fetcher)\b/i.test(ua) ? 'other-ai' : null; };

export async function onRequest(ctx) {
  const res = await ctx.next();
  try {
    const url = new URL(ctx.request.url);
    const ua = ctx.request.headers.get('user-agent') || '';
    const bot = ua ? botOf(ua) : null;
    const key = ctx.env && ctx.env.SUPABASE_SERVICE_ROLE_KEY;
    if (bot && key) {
      const row = { bot, path: (url.pathname + (url.search || '')).slice(0, 300), ua: ua.slice(0, 300), status: res.status,
        country: (ctx.request.cf && ctx.request.cf.country) || null, method: ctx.request.method };
      ctx.waitUntil(fetch(`${((ctx.env && ctx.env.SUPABASE_URL) || SUPA_DEFAULT).replace(/\/$/, '')}/rest/v1/kr8_ai_bot_visits`, {
        method: 'POST', headers: { ...sbHeaders(key), Prefer: 'return=minimal' }, body: JSON.stringify(row) }).catch(() => {}));
    }
    if (/\.md$/i.test(url.pathname) && res.status === 200) {
      const out = new Response(res.body, res);
      out.headers.set('Content-Type', 'text/markdown; charset=utf-8');
      out.headers.set('Cache-Control', 'public, max-age=300');
      const p = url.pathname;
      const html = p === '/index.md' ? '/' : p === '/en/index.md' ? '/en/' : p === '/rules.md' ? '/rules/'
        : /^\/(llms|llms-full)\.md$/i.test(p) ? null : p.replace(/\.md$/i, '/');
      if (html) out.headers.set('Link', `<https://kringapp.com${html}>; rel="canonical"`);
      return out;
    }
  } catch (e) { /* never break a page because of logging */ }
  return res;
}
