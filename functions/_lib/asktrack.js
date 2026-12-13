// Ask BKK pages, browser side (8 Dec conversion plan, wave "site"). One small inline script, no libraries.
//   1. funnel events -> web_events (scroll 50/90, banner seen, CTA taps, answer box focus/submit, share, fold, next question)
//   2. the answer box: the typed answer is kept in localStorage (key kr_ask_draft) and the visitor goes to /app/?join=1&ask=<id>&draft=1;
//      the app (same origin) reads kr_ask_draft after sign-in and posts it as the member's first answer
//   3. sticky bottom banner (appears after the first scroll, hides while typing, closes for 7 days)
//   4. Microsoft Clarity, only if CLARITY_ID is set, the visitor has not said no, and the browser does not send Global Privacy Control / DNT
// Never records what the visitor types except into their own localStorage. No member counts anywhere.
import { SUPA_LIVE, ANON_LIVE } from './webreels.js';

export const CLARITY_PLACEHOLDER = 'CLARITY_ID';
export const clarityOn = (env) => { const id = String((env && env.CLARITY_ID) || ''); return /^[a-z0-9]{6,16}$/.test(id) && id !== CLARITY_PLACEHOLDER.toLowerCase() ? id : ''; };

/** cfg: { id8, qid, lang, path, ref, kind: 'q'|'hub', clarity } */
export const trackScript = (cfg) => `<script>window.KA=${JSON.stringify({ ...cfg, supa: SUPA_LIVE, key: ANON_LIVE, ev: true }).replace(/</g, '\\u003c')};
(function(){var C=window.KA,D=document,W=window;if(!C)return;
function ls(k,v){try{if(v===undefined)return localStorage.getItem(k);if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v)}catch(e){return null}}
var sid=ls('kr_vid');if(!sid||!/^[a-z0-9]{4,40}$/.test(sid)){sid=Math.random().toString(36).slice(2,12)+Math.random().toString(36).slice(2,8);ls('kr_vid',sid)}
if(navigator.webdriver&&sid.indexOf('zztest')!==0)sid=('zztest'+sid).slice(0,40);
var q=new URLSearchParams(location.search),inRef=(q.get('ref')||q.get('utm_source')||'').toLowerCase().replace(/[^a-z0-9_-]/g,'').slice(0,40),ref=inRef||C.ref;
var done={};
function ev(n,p,again){if(!again&&done[n])return;done[n]=1;try{fetch(C.supa+'/rest/v1/web_events',{method:'POST',keepalive:true,credentials:'omit',headers:{apikey:C.key,Authorization:'Bearer '+C.key,'Content-Type':'application/json',Prefer:'return=minimal'},
body:JSON.stringify({session_id:sid,event:n,path:C.path,ref:inRef||null,qid:C.id8||null,lang:C.lang,props:p||null})}).catch(function(){})}catch(e){}}
function joinUrl(w,draft){return '/app/?ref='+encodeURIComponent(ref)+'&join=1'+(C.qid?'&ask='+encodeURIComponent(C.qid):'')+(draft?'&draft=1':'')+'&cta='+encodeURIComponent(w||'page')}
ev('page_view',{vp:W.innerWidth});
// the existing visit counter (link_visits): one row per phone per Bangkok day per ref, same rule as before; the database now also stores is_bot from the user agent (m331)
try{var dy=new Date(Date.now()+252e5).toISOString().slice(0,10),lk='kr_lv:'+dy+':'+C.path+':'+(inRef||'');if(!ls(lk)){ls(lk,'1');var hh='';try{hh=D.referrer?new URL(D.referrer).host:''}catch(e){}
fetch(C.supa+'/rest/v1/link_visits',{method:'POST',keepalive:true,credentials:'omit',headers:{apikey:C.key,Authorization:'Bearer '+C.key,'Content-Type':'application/json',Prefer:'return=minimal'},body:JSON.stringify({ref:inRef||null,path:C.path,referrer:hh.slice(0,200)||null,session_id:sid})}).catch(function(){})}}catch(e){}
// join links: carry the visitor's own ref (a friend's invite) instead of ours, and log the tap
[].forEach.call(D.querySelectorAll('a.j'),function(a){a.href=joinUrl(a.getAttribute('data-w'),false);a.addEventListener('click',function(){ev('cta_tap',{w:a.getAttribute('data-w')},true)})});
// engaged = 10 s with the page in view
setTimeout(function(){if(!D.hidden)ev('engaged')},10000);
// scroll depth
var raf=0;function sc(){raf=0;var h=D.documentElement.scrollHeight-W.innerHeight;if(h<=0)return;var p=(W.scrollY||0)/h;if(p>=.5)ev('scroll_50');if(p>=.9)ev('scroll_90');var b=D.getElementById('ka-bar');if(b)bar(b)}
addEventListener('scroll',function(){if(!raf)raf=requestAnimationFrame(sc)},{passive:true});
// sticky banner: after the first scroll; hidden while typing or when the footer join block is on screen
var typing=false,footIn=false;
function bar(b){var on=(W.scrollY||0)>240&&!typing&&!footIn;b.classList.toggle('on',on);if(on)ev('banner_seen')}
var b=D.getElementById('ka-bar');
if(b){try{if(Date.now()-(+ls('ka_x')||0)<6048e5){b.parentNode.removeChild(b);b=null}}catch(e){}}
if(b){var f=D.getElementById('ka-foot');if(f&&'IntersectionObserver' in W)new IntersectionObserver(function(e){footIn=e[0].isIntersecting;bar(b)},{threshold:.4}).observe(f);
 b.querySelector('.x').addEventListener('click',function(){ev('banner_close');b.classList.remove('on');ls('ka_x',String(Date.now()));setTimeout(function(){if(b.parentNode)b.parentNode.removeChild(b)},350)});sc()}
// the answer box
var form=D.getElementById('ka-form');
if(form){var ta=form.querySelector('input[type=text]'),KEY='kr_ask_draft';
 try{var d=JSON.parse(ls(KEY)||'null');if(d&&d.qid===C.qid&&d.text&&Date.now()-d.ts<6048e5&&!ta.value){ta.value=d.text;form.classList.add('has')}}catch(e){}
 function save(){var t=ta.value.trim();if(t)ls(KEY,JSON.stringify({qid:C.qid,id8:C.id8,text:t.slice(0,500),lang:C.lang,ref:ref,ts:Date.now()}));else ls(KEY,null)}
 ta.addEventListener('focus',function(){typing=true;var bb=D.getElementById('ka-bar');if(bb)bb.classList.remove('on');ev('answer_focus')});
 ta.addEventListener('blur',function(){typing=false});
 ta.addEventListener('input',function(){save();form.classList.toggle('has',!!ta.value.trim())});
 form.addEventListener('submit',function(e){e.preventDefault();var t=ta.value.trim();if(t.length<2){form.classList.add('err');ta.focus();return}
  save();ev('answer_submit',{len:t.length},true);ev('signin_start',{w:'answer_box'},true);setTimeout(function(){location.href=joinUrl('box',true)},120)})}
// other taps
D.addEventListener('click',function(e){var a=e.target&&e.target.closest&&e.target.closest('a');if(!a)return;
 if(a.classList.contains('rq')){ev('next_q_click',{to:(a.getAttribute('href')||'').slice(-60)},true)}
 else if(a.classList.contains('sh')){ev('share_tap',null,true)}
 else if(a.classList.contains('hq')){ev('q_click',{to:(a.getAttribute('href')||'').slice(-60)},true)}});
[].forEach.call(D.querySelectorAll('details.fold'),function(d){d.addEventListener('toggle',function(){if(d.open)ev('fold_open')})});
// Microsoft Clarity: public Ask pages only; off if the visitor said no, or the browser sends Global Privacy Control / Do Not Track
var no=ls('kr_noclarity')==='1'||navigator.globalPrivacyControl===true||navigator.doNotTrack==='1';
var nb=D.getElementById('ka-noc');if(nb)nb.addEventListener('click',function(){ls('kr_noclarity','1');var p=nb.parentNode;if(p&&p.parentNode)p.parentNode.removeChild(p)});
if(C.clarity&&!no){var go=function(){(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src='https://www.clarity.ms/tag/'+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y)})(W,D,'clarity','script',C.clarity);
  try{W.clarity('set','page','ask_'+C.kind);W.clarity('set','lang',C.lang);if(C.id8)W.clarity('set','question',C.id8);var ua=navigator.userAgent;W.clarity('set','in_app',/Line\\//.test(ua)?'line':/FBAN|FBAV/.test(ua)?'fb':/Instagram/.test(ua)?'ig':/musical_ly|BytedanceWebview|TikTok/.test(ua)?'tiktok':'none')}catch(e){}};
 if(D.readyState==='complete')setTimeout(go,1500);else addEventListener('load',function(){setTimeout(go,1500)})}
})();</script>`;
