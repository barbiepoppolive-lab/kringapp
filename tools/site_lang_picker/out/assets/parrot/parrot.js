(function(){
var D=document,W=window,B=D.body,TH=B.getAttribute('data-lang')==='th',PL=B.getAttribute('data-lang')||'en',X=W.KR_T||null,QS=new URLSearchParams(location.search);
/* PREVIEW = true: events are only collected in window.__krEv and printed to the console, nothing is sent. Set to false when the page goes live (see NOTES.md). */
var PREVIEW=false;
var RM=false;try{RM=matchMedia('(prefers-reduced-motion: reduce)').matches}catch(e){}
function $(s,r){return (r||D).querySelector(s)}function $$(s,r){return [].slice.call((r||D).querySelectorAll(s))}

/* ---------- ref / src carried onto every link (same behaviour as the live home) ---------- */
var keep={};
var ref=QS.get('ref')||'';if(/^[A-Za-z0-9_-]{1,40}$/.test(ref))keep.ref=ref.toLowerCase();
var src=QS.get('src')||'';if(/^[A-Za-z0-9_-]{2,40}$/.test(src))keep.src=src.toLowerCase();
function carry(a){try{var u=new URL(a.getAttribute('href'),location.href);for(var k in keep)u.searchParams.set(k,keep[k]);a.href=u.href}catch(e){}}
$$('a[data-join],a[data-open],a[data-setlang]').forEach(carry);
/* 23 Dec: ONE language choice for site and app. Every link into the app carries a language: the visitor's saved choice when there is one (picked here or in the app), else this page's language. So the app opens in the language the visitor is reading, and a link never overwrites a choice already made. */
var SL='';try{SL=(localStorage.getItem('kr8_lang')||'').toLowerCase()}catch(e){}if(['th','en','zh','hi','ja','ko'].indexOf(SL)<0)SL='';
$$('a[href]').forEach(function(a){try{var u=new URL(a.getAttribute('href'),location.href);if(u.origin===location.origin&&u.pathname.indexOf('/app/')===0&&!/\.[a-z0-9]+$/i.test(u.pathname)){u.searchParams.set('lang',SL||PL);a.href=u.href}}catch(e){}});
D.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('[data-setlang]');if(b){try{localStorage.setItem('kr8_lang',b.getAttribute('data-setlang'))}catch(x){}}},true);
/* 22 Dec: the language picker (six languages). It is a <details>, so it opens without this script; here it closes on a tap outside or Esc. X = a translated page's own words (window.KR_T). */
var LG=D.getElementById('lgp');if(LG){D.addEventListener('click',function(e){if(LG.open&&!LG.contains(e.target))LG.open=false});addEventListener('keydown',function(e){if(e.key==='Escape')LG.open=false});LG.addEventListener('toggle',function(){D.documentElement.classList.toggle('lg-open',LG.open)})}
/* LINE in-app browser: join through LIFF (kept from the live home) */
var L=/\bLine\//i.test(navigator.userAgent);
function join(a){try{var u=new URL(a.href,location.href);u.searchParams.set('join','1');if(a.hasAttribute('data-g')){if(L)a.hidden=true;else a.href=u.href;return}if(L){var q=new URLSearchParams();q.set('join','1');var r=u.searchParams.get('ref');if(r)q.set('ref',r);var lg=u.searchParams.get('lang');if(lg)q.set('lang',lg);a.href='https://liff.line.me/2012552357-K6nCGLxI?'+q}else a.href=u.href}catch(e){}}
$$('a[data-join]').forEach(join);
/* ---------- 21 Dec: Google Play funnel. The page head marks the visitor: kp-and (Android browser, not inside the app), kp-ios, kp-desk (computer), kp-inv (invite ?ref=), kp-play (Play is the main action). ---------- */
var PLAY_INVITES=false;   /* THE ONE SWITCH for invites: true = Android visitors who came with an invite (?ref=CODE) also get Google Play as the main action; the code rides in the Play referrer as ref=CODE&utm_source=invite (app version 13 reads it). Ask BKK pages: same switch name in functions/_lib/asktrack.js. */
var HTML=D.documentElement,kpPill=D.getElementById('kpPill');
if(PLAY_INVITES&&keep.ref&&HTML.classList.contains('kp-and')){HTML.classList.add('kp-play');
 $$('a[data-play]').forEach(function(a){try{var u=new URL(a.href);u.searchParams.set('referrer','ref='+keep.ref+'&utm_source=invite&utm_medium='+a.getAttribute('data-play'));a.href=u.href}catch(e){}})}
/* "or join in your browser": shows the LINE / Google join under the Play badge (join screen and join sheet) */
D.addEventListener('click',function(e){var m=e.target.closest&&e.target.closest('.kp-more');if(!m)return;var box=m.closest('.fin,.jcard');if(!box)return;
 box.classList.add('kp-open');$$('.kp-more',box).forEach(function(x){x.setAttribute('aria-expanded','true')});ev('cta_tap',{w:'web-join-open',m:box.classList.contains('fin')?'join':'sheet'},true);
 if(box.classList.contains('fin'))setTimeout(function(){fit(box)},0);var f=$('.kp-web a[data-join],a.btn[data-join]',box);if(f&&f.focus)f.focus({preventScroll:true})});
/* Instagram / Facebook / TikTok / X in-app browsers: offer "open in browser" once (kept) */
var ua=navigator.userAgent,iab=/FBAN|FBAV|FB_IAB|Instagram|TikTok|musical_ly|BytedanceWebview|Twitter/i.test(ua),IOS=/iPhone|iPad|iPod/i.test(ua),sh=D.getElementById('iab'),target='';
if(sh){
 if(!/Android/i.test(ua)){var ch=$('[data-chrome]',sh);ch&&ch.remove()}
 var sf=$('[data-safari]',sh);if(sf&&!IOS){sf.remove();sf=null}
 if(IOS){var st=$('[data-ios]',sh);if(st)st.textContent=st.getAttribute('data-ios')}
 D.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[data-join]');if(!a||!iab)return;var seen=false;try{seen=sessionStorage.getItem('kr_iab')==='1'}catch(_){}if(seen)return;
  e.preventDefault();try{sessionStorage.setItem('kr_iab','1')}catch(_){}target=a.href;$('.goon',sh).href=target;var cr=$('[data-chrome]',sh);
  if(cr){var u=new URL(target);cr.href='intent://'+u.host+u.pathname+u.search+u.hash+'#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url='+encodeURIComponent(target)+';end'}
  if(sf)sf.href='x-safari-'+target;sh.classList.add('on')});
 sh.addEventListener('click',function(e){if(e.target===sh)sh.classList.remove('on')});
 $('.goon',sh).addEventListener('click',function(){sh.classList.remove('on')});
 D.addEventListener('keydown',function(e){if(e.key==='Escape')sh.classList.remove('on')});
 var cp=$('[data-copy]',sh);cp&&cp.addEventListener('click',function(){var done=function(){$('.ok',sh).classList.add('on')};try{navigator.clipboard.writeText(target).then(done,function(){prompt('',target)})}catch(_){prompt('',target)}});
}

/* ---------- tracking: web_events (m331), client side only, no new DB objects ----------
   Table accepts only a fixed list of event names, so the story uses the existing ones:
   page_view, engaged, scroll_50, scroll_90, fold_open {stop:1..7}  = that stop was reached,
   banner_seen = sticky Join shown, cta_tap {w:'hero|sticky-join|final-join|final-open'}, signin_start {w} = a Join tap. */
var SUPA='https://pedxoxpammnyfnizljyj.supabase.co',KEY='sb_publishable_SaAf7mILfPPpCeAEvj79bA_Vz8JnCBN';
function ls(k,v){try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v)}catch(e){return null}}
var sid=ls('kr_vid');if(!sid||!/^[a-z0-9]{4,40}$/.test(sid)){sid=Math.random().toString(36).slice(2,12)+Math.random().toString(36).slice(2,8);ls('kr_vid',sid)}
if(navigator.webdriver&&sid.indexOf('zztest')!==0)sid=('zztest'+sid).slice(0,40);
var inRef=keep.ref||null,done={};W.__krEv=[];
function ev(n,p,again){if(!again&&done[n+(p&&p.stop!=null?p.stop:'')])return;done[n+(p&&p.stop!=null?p.stop:'')]=1;
 var row={session_id:sid,event:n,path:location.pathname.slice(0,200),ref:inRef,qid:null,lang:PL,props:p||null};
 W.__krEv.push(row);
 if(PREVIEW){try{console.log('[kring-event]',n,JSON.stringify(p||{}))}catch(e){}return}
 if(/^(localhost|127\.)/.test(location.hostname))return;
 try{fetch(SUPA+'/rest/v1/web_events',{method:'POST',keepalive:true,credentials:'omit',headers:{apikey:KEY,Authorization:'Bearer '+KEY,'Content-Type':'application/json',Prefer:'return=minimal'},body:JSON.stringify(row)}).catch(function(){})}catch(e){}}
ev('page_view',{vp:W.innerWidth,v:'parrot'});
setTimeout(function(){if(!D.hidden)ev('engaged')},10000);
var raf=0;addEventListener('scroll',function(){if(raf)return;raf=requestAnimationFrame(function(){raf=0;var h=D.documentElement.scrollHeight-W.innerHeight;if(h<=0)return;var p=(W.scrollY||0)/h;if(p>=.5)ev('scroll_50');if(p>=.9)ev('scroll_90')})},{passive:true});
D.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[data-cta]');if(!a)return;var w=a.getAttribute('data-cta'),pp={w:w};if(a.hasAttribute('data-play')){pp.utm='site_home';pp.m=a.getAttribute('data-play');pp.inv=keep.ref?1:0}ev('cta_tap',pp,true);if(a.hasAttribute('data-join'))ev('signin_start',{w:w},true)});


/* ---------- parrot sounds: real recordings (Mixkit free licence, see SFX_LICENCES.md). Off until the first tap or swipe, one clip at a time, quiet and short. ---------- */
var SFX=(function(){
 var AC=W.AudioContext||W.webkitAudioContext,ctx=null,bufs={},armed=false,loading=false,busy=0,ki=0,mi=0,pend=null;
 var DUR={scratch:.6,cash:.6,ding:.5,kaew1:.6,kaew2:.62,mango1:.55,mango2:.62,mango3:.6,wing:.62,boop:.31};
 var on=!RM;try{var sv=localStorage.getItem('kr_snd');if(sv==='0')on=false;else if(sv==='1')on=true}catch(e){}
 W.__sfxLog=[];
 function load(){if(loading||!AC)return;loading=true;try{ctx=ctx||new AC()}catch(e){return}
  Object.keys(DUR).forEach(function(k){fetch('/assets/parrot/sfx/'+k+'.mp3').then(function(r){return r.arrayBuffer()}).then(function(b){return new Promise(function(res,rej){ctx.decodeAudioData(b,res,rej)})}).then(function(d){bufs[k]=d}).catch(function(){})})}
 function arm(){if(armed)return;armed=true;try{load();if(ctx&&ctx.state==='suspended')ctx.resume()}catch(e){}try{api.onArm&&api.onArm()}catch(e){}}
 setTimeout(function(){if(on)load()},600);   /* decode early (context stays suspended = silent until the first tap) */
 ['pointerdown','touchstart','keydown','wheel'].forEach(function(t){addEventListener(t,arm,{passive:true,once:false})});
 function play(k,gain,prio){
  if(!armed||!on||!ctx)return;
  var now=Date.now(),at=prio?now:Math.max(now,busy);if(at-now>900)return;   /* never two at once: queue behind the clip that is playing, drop if it would be late */
  busy=at+(DUR[k]*1000)+40;
  setTimeout(function(){var b=bufs[k];if(!b||!on)return;try{if(ctx.state==='suspended')ctx.resume();var s=ctx.createBufferSource();s.buffer=b;var g=ctx.createGain();g.gain.value=gain||1;s.connect(g);g.connect(ctx.destination);s.start(0);W.__sfxLog.push({t:Date.now(),clip:k})}catch(e){}},at-now)}
 var api={
  voice:function(who,x){if(x&&DUR[x]){play(x,1,true);return}if(who==='kaew'){play(ki++%2?'kaew2':'kaew1')}else{var c=['mango1','mango2'][mi++%2];play(c)}},
  wing:function(){play('wing')},boop:function(){play('boop')},
  isOn:function(){return on},live:function(){return on&&armed},
  set:function(v){on=!!v;try{localStorage.setItem('kr_snd',on?'1':'0')}catch(e){}}
 };
 return api})();
function sndBtn(){var b=D.getElementById('snd');if(!b)return;
 /* honest state: the button shows ON only once parrot sounds can really play (after the first tap or swipe); until then it shows OFF, so the first tap turns them ON */
 function paint(){var on=SFX.live();b.setAttribute('aria-pressed',on?'true':'false');var l=on?(X&&X.sndOff||(TH?'ปิดเสียงนกแก้ว':'Turn parrot sounds off')):(X&&X.sndOn||(TH?'เปิดเสียงนกแก้ว':'Turn parrot sounds on'));b.setAttribute('aria-label',l);b.title=l;b.classList.toggle('off',!on)}
 SFX.onArm=paint;
 var pre=null;   /* what the button showed at the moment of the touch, before that touch itself armed the sound */
 ['pointerdown','touchstart','keydown'].forEach(function(t){b.addEventListener(t,function(){if(pre===null){pre=!b.classList.contains('off');setTimeout(function(){pre=null},1500)}},{passive:true})});
 b.addEventListener('click',function(e){e.stopPropagation();var shown=pre===null?!b.classList.contains('off'):pre;pre=null;SFX.set(!shown);paint();if(SFX.live())SFX.boop()});paint()}
/* ---------- birds + talk ---------- */
var POSE={kaew:'k_',mango:'m_'};
var WARM={};
function warmUrl(u){if(!WARM[u]){var im=new Image();im.decoding='async';im.src=u;WARM[u]=im;if(im.decode)im.decode().catch(function(){})}return WARM[u]}
function setPose(talk,who,pose){var img=$('.bird.'+who+' img',talk);if(!img||!pose)return;var u='/assets/parrot/a/big2/'+POSE[who]+pose+'.webp';if(img.getAttribute('src')===u)return;
 var c=WARM[u];if(c&&c.complete){img.src=u;return}
 var n=warmUrl(u);if(n.decode)n.decode().then(function(){img.src=u},function(){img.src=u});else img.src=u}
/* warm one screen: poses + memes fetched and decoded before they are shown */
function warm(i){var p=PAGES[i];if(!p)return;var t=$('.talk',p);if(!t)return;
 $$('.say',t).forEach(function(el){var k=el.getAttribute('data-k'),m=el.getAttribute('data-m');if(k)warmUrl('/assets/parrot/a/big2/k_'+k+'.webp');if(m)warmUrl('/assets/parrot/a/big2/m_'+m+'.webp')});
 $$('.bird img,.meme img',t).forEach(function(img){img.loading='eager';warmUrl(img.getAttribute('src'));if(img.decode)img.decode().catch(function(){})})}
function say(talk,el){
 el.classList.add('on');if(el.__meme){el.__meme.classList.add('on');if(el.__meme.offsetParent!==null)talk.classList.add('mm')}   /* 21 Dec: the meme sticker is the pair acting it out, so the perched pair steps back (never four parrots in a row) */
 SFX.voice(el.classList.contains('kaew')?'kaew':'mango',el.getAttribute('data-sfx'));
 setPose(talk,'kaew',el.getAttribute('data-k'));setPose(talk,'mango',el.getAttribute('data-m'));
 var b=$('.bird.'+(el.classList.contains('kaew')?'kaew':'mango'),talk);
 if(b&&!RM){b.classList.remove('bn');void b.offsetWidth;b.classList.add('bn')}
}
function runTalk(talk,delay){
 /* (10 Dec) a talk that starts while its screen arrives: the birds fly in */
 if(talk.__run)return;talk.__run=1;talk.classList.remove('out');talk.classList.add('in');
 var ls=$$('.say',talk),t=delay==null?380:delay,gen=talk.__gen=(talk.__gen||0)+1;talk.__tm=[];
 ls.forEach(function(el,i){talk.__tm.push(setTimeout(function(){if(talk.__gen===gen)say(talk,el)},RM?0:t));t+=800});
}
/* leaving a stop: quick 150 ms fade + slide, then reset so the stop replays when it comes back */
function leaveTalk(talk){
 if(!talk||!talk.__run||talk.__leaving)return;talk.__leaving=1;talk.__gen=(talk.__gen||0)+1;(talk.__tm||[]).forEach(clearTimeout);talk.__tm=[];
 if(RM){resetTalk(talk);return}
 talk.classList.add('out');setTimeout(function(){resetTalk(talk)},300)}
function resetTalk(talk){talk.classList.remove('in','out','mm');$$('.say',talk).forEach(function(el){if(el.classList.contains('react'))el.remove();else el.classList.remove('on')});$$('.meme',talk).forEach(function(m){m.classList.remove('on')});
 $$('.bird img',talk).forEach(function(i){var u=i.getAttribute('data-s0');if(u&&i.getAttribute('src')!==u)i.src=u});talk.__run=0;talk.__leaving=0}
$$('.bird img').forEach(function(i){i.setAttribute('data-s0',i.getAttribute('src'))});
/* 10 Dec: step-to-step. The pair of the arriving screen hops in along a curve (transform only, 420 ms, ease-out) while the screen is still snapping into place;
   its first line fades and slides in while the old screen's lines fade and slide out (they overlap: never a blank frame). */
var FLY_MS=420,FIRST_MS=150;
function flyIn(talk){
 if(RM||!talk)return;
 $$('.bird',talk).forEach(function(b,i){if(typeof b.animate!=='function')return;
  var k=b.classList.contains('kaew'),sx=k?-58:58,sy=92,cx=sx*.2,cy=-30,F=[],N=12;
  for(var j=0;j<=N;j++){var t=j/N,u=1-t,x=u*u*sx+2*u*t*cx,y=u*u*sy+2*u*t*cy,sc=.78+.22*t;
   F.push({offset:t,opacity:Math.min(1,t*3.2),transform:j===N?'none':'translate3d('+x.toFixed(1)+'px,'+y.toFixed(1)+'px,0) scale('+sc.toFixed(3)+')'})}
  try{if(b.__fl)b.__fl.cancel();b.__fl=b.animate(F,{duration:FLY_MS,delay:i*60,easing:'cubic-bezier(.22,.61,.36,1)',fill:'backwards'})}catch(e){}})}
/* memes of the stops live in the talk box (their own slot), not inside the bubble: nothing can cover text */
$$('.stop .talk,.hero .talk').forEach(function(tk){var pc=$('.perch',tk),hr=!!tk.closest('.hero');$$('.say',tk).forEach(function(sy){var m=$('.meme',sy);if(m){sy.__meme=m;if(hr&&pc)tk.insertBefore(m,pc);else tk.appendChild(m)}})});   /* 21 Dec: the first screen too (its meme sits in its own slot, under the lines, above the birds) */
(function preload(){var K=['curious','gasp','hide','hope','joy','neutral','talk'],M=['cam','look','neutral','roll','sad','shrug','side','talk'];
 function go(){K.forEach(function(p){new Image().src='/assets/parrot/a/big2/k_'+p+'.webp'});M.forEach(function(p){new Image().src='/assets/parrot/a/big2/m_'+p+'.webp'});['think','phone','taxi','pigeon'].forEach(function(m){new Image().src='/assets/parrot/a/memes2/'+m+'.webp'})}
 if('requestIdleCallback' in W)requestIdleCallback(go,{timeout:2500});else setTimeout(go,1500)})();

/* ---------- app screen opens from its tab: tap the tab, then the screen unfolds ---------- */
function openApp(s,n){var a=$('.app',s);if(!a)return;
 if(RM){a.classList.add('tapped','open');if(n===2)startWall();return}
 setTimeout(function(){a.classList.add('tapped')},200);
 setTimeout(function(){a.classList.add('open');if(n===2)startWall()},620)}
function startWall(){var wt=$$('.wall i');if(!('IntersectionObserver' in W)){wt.forEach(function(t){t.classList.add('on')});return}
 var wo=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){var i=wt.indexOf(e.target);e.target.style.animationDelay=((i%8)*55+(Math.random()*120|0))+'ms';e.target.classList.add('on');wo.unobserve(e.target)}})},{rootMargin:'0px 0px -4% 0px'});wt.forEach(function(t){wo.observe(t)})}
/* ---------- stops revealed on scroll ---------- */
var stick=D.getElementById('stick'),sOn=false,finIn=false;
function stickUpdate(){if(!stick)return;var on=sOn&&!finIn;stick.classList.toggle('on',on);if(kpPill)kpPill.classList.toggle('on',on);HTML.classList.toggle('stk-on',sOn);if(on&&LG)LG.open=false;HTML.classList.toggle('kp-finin',finIn);if(on)ev('banner_seen')}
var stops=$$('.stop'),hero=D.getElementById('hero');
function stopIn(s){
 if(s.classList.contains('in'))return;s.classList.add('in');
 var n=+s.getAttribute('data-stop');ev('fold_open',{stop:n});
 if(n===1)fireworks(s);
 if(n>=2){sOn=true;stickUpdate()}
}
if('IntersectionObserver' in W){
 var so=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){stopIn(e.target);so.unobserve(e.target)}})},{rootMargin:'0px 0px -22% 0px'});
 stops.forEach(function(s){so.observe(s)});
 var fo=new IntersectionObserver(function(es){finIn=es[0].isIntersecting;stickUpdate()},{threshold:.3});var fin=D.getElementById('s7');if(fin)fo.observe(fin);
 var ftE=$('footer.ft');if(ftE)new IntersectionObserver(function(es){HTML.classList.toggle('ft-in',es[0].isIntersecting)},{threshold:.2}).observe(ftE);

}else{stops.forEach(function(s){stopIn(s);openApp(s,+s.getAttribute('data-stop'))});$$('.talk').forEach(function(t){runTalk(t)})}
/* hero: starts as soon as the page has loaded */
(function(){var h=D.getElementById('hero');if(!h)return;var t=$('.talk',h);var go=function(){h.classList.add('in');if(t)runTalk(t,380);ev('fold_open',{stop:0})};if(D.readyState!=='loading')setTimeout(go,350);else D.addEventListener('DOMContentLoaded',function(){setTimeout(go,350)})})();

/* ---------- fireworks over the winners photo ---------- */
function fireworks(s){
 var c=$('.fx',s);if(!c||RM)return;var x=c.getContext('2d');if(!x)return;
 var dpr=Math.min(2,W.devicePixelRatio||1),w,h,ps=[],COL=['#ff3d8b','#ff7eb6','#2b6bff','#8fb0ff','#ffffff','#ffd36a'];
 function size(){w=c.clientWidth;h=c.clientHeight;c.width=w*dpr;c.height=h*dpr;x.setTransform(dpr,0,0,dpr,0,0)}size();
 function burst(px,py){var col=COL[(Math.random()*COL.length)|0],n=46;for(var i=0;i<n;i++){var a=Math.PI*2*i/n+Math.random()*.2,v=1.6+Math.random()*2.6;ps.push({x:px,y:py,vx:Math.cos(a)*v,vy:Math.sin(a)*v,l:1,c:Math.random()<.25?'#fff':col})}}
 var run=true,last=0,n=0,sched=[0,350,800,1250,1900,2600];
 sched.forEach(function(t,i){setTimeout(function(){var r=s.getBoundingClientRect();if(r.bottom>0&&r.top<innerHeight)burst(w*(.2+.6*Math.random()),h*(.26+.14*Math.random())+Math.max(0,-r.top))},t)});
 var again=setInterval(function(){var r=s.getBoundingClientRect();if(r.bottom>0&&r.top<innerHeight*.6)burst(w*(.15+.7*Math.random()),Math.max(0,-r.top)+innerHeight*(.28+.15*Math.random()))},3200);
 function f(t){if(!run)return;requestAnimationFrame(f);x.clearRect(0,0,w,h);for(var i=ps.length-1;i>=0;i--){var p=ps[i];p.x+=p.vx;p.y+=p.vy;p.vy+=.045;p.vx*=.985;p.l-=.013;if(p.l<=0){ps.splice(i,1);continue}x.globalAlpha=Math.max(0,p.l);x.fillStyle=p.c;x.beginPath();x.arc(p.x,p.y,2.1,0,6.3);x.fill()}x.globalAlpha=1}
 requestAnimationFrame(f);addEventListener('resize',size);
 setTimeout(function(){clearInterval(again)},22000);
}

/* =====================================================================
   TOUR 2: one gesture = one screen, dots, tappable demo (no data collected, no writes)
   ===================================================================== */
var PAGES=$$('.hero,.stop'),FT=$('.ft'),cur=0,lock=0,dots=$$('#dots button');
function pageTop(i){return i>=PAGES.length?D.documentElement.scrollHeight-W.innerHeight:PAGES[i].offsetTop}
function idxNow(){var y=W.scrollY||D.documentElement.scrollTop||0,vh=W.innerHeight,best=0;
 for(var i=0;i<PAGES.length;i++){if(Math.abs(PAGES[i].offsetTop-y)<Math.abs(PAGES[best].offsetTop-y))best=i}
 var maxY=D.documentElement.scrollHeight-vh;if(y>PAGES[PAGES.length-1].offsetTop+vh*.35&&y>=maxY-4)return PAGES.length;return best}
function go(i){i=Math.max(0,Math.min(PAGES.length,i));cur=i;lock=Date.now();
 var top=pageTop(i);try{W.scrollTo({top:top,behavior:RM?'auto':'smooth'})}catch(e){W.scrollTo(0,top)}}
function step(d){var n=idxNow();go(n+d)}
function paint(){var n=Math.min(idxNow(),PAGES.length-1);dots.forEach(function(b,i){if(i===n)b.setAttribute('aria-current','true');else b.removeAttribute('aria-current')});
 if(n!==paint.n){if(paint.n!==undefined)SFX.wing();paint.n=n;closePops()}}
addEventListener('scroll',function(){if(paint.r)return;paint.r=requestAnimationFrame(function(){paint.r=0;paint(); })},{passive:true});
dots.forEach(function(b){b.addEventListener('click',function(){go(+b.getAttribute('data-i'))})});
/* wheel: exactly one stop per gesture (trackpad inertia is swallowed until the wheel goes quiet) */
var wLast=0,wUntil=0;
addEventListener('wheel',function(e){
 if(e.ctrlKey)return;e.preventDefault();if($('#jsheet.on'))return;
 var now=Date.now(),gap=now-wLast,dy=Math.abs(e.deltaY);wLast=now;
 /* after a step, every wheel event is swallowed until the wheel has been quiet for ~260 ms (trackpad inertia, fast spins): one gesture = one stop */
 if(now<wUntil){if(gap<220)wUntil=Math.max(wUntil,now+260);return}
 if(dy<4)return;
 wUntil=now+650;step(e.deltaY>0?1:-1);
},{passive:false});
addEventListener('keydown',function(e){
 if(e.metaKey||e.ctrlKey||e.altKey)return;var t=e.target;if(t&&/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))return;if($('#jsheet.on'))return;
 var k=e.key;
 if(k==='ArrowDown'||k==='PageDown'||(k===' '&&!e.shiftKey)){e.preventDefault();step(1)}
 else if(k==='ArrowUp'||k==='PageUp'||(k===' '&&e.shiftKey)){e.preventDefault();step(-1)}
 else if(k==='Home'){e.preventDefault();go(0)}else if(k==='End'){e.preventDefault();go(PAGES.length)}
});
/* touch: native scroll-snap does the work; a quick flick that the browser would settle back on the same screen is nudged to the next one (one swipe = one stop) */
var tY=0,tT=0,tI=0,tOn=false;
addEventListener('touchstart',function(e){if(e.touches.length!==1||e.target.closest&&e.target.closest('.jsheet'))return;tOn=true;tY=e.touches[0].clientY;tT=Date.now();tI=idxNow()},{passive:true});
addEventListener('touchend',function(e){if(!tOn)return;tOn=false;var t=e.changedTouches[0],dy=tY-t.clientY,dt=Date.now()-tT,start=tI;
 if(Math.abs(dy)<36||dt>650)return;
 setTimeout(function(){if(idxNow()===start&&!(Date.now()-lock<400)){go(start+(dy>0?1:-1))}},90)},{passive:true});
/* the hero cue is a button too */
var cue=$('.cue');if(cue){cue.style.cursor='pointer';cue.addEventListener('click',function(){go(1)})}

/* ---------- tour3: one choreographed sequence per stop, swipe cue, auto-peek ---------- */
var coarse=false;try{coarse=matchMedia('(pointer:coarse)').matches}catch(e){}
var LBL=TH?(coarse?'ปัดขึ้น':'เลื่อนลง'):(coarse?'Swipe up':'Scroll down'),PSST=TH?(coarse?'<em>จุ๊ๆ</em> ปัดขึ้นครับ':'<em>จุ๊ๆ</em> เลื่อนลงครับ'):(coarse?'<em>Psst.</em> Swipe up.':'<em>Psst.</em> Scroll down.');if(X&&X.lbl){LBL=X.lbl[coarse?0:1];PSST=X.psst[coarse?0:1]}
var swc=D.createElement('button'),swb=D.createElement('div');
swc.type='button';swc.className='swc';swc.setAttribute('aria-label',LBL);
swc.innerHTML='<span class="swc-h" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M22 14a8 8 0 0 1-8 8"/><path d="M18 11v-1a2 2 0 0 0-2-2a2 2 0 0 0-2 2"/><path d="M14 10V9a2 2 0 0 0-2-2a2 2 0 0 0-2 2v1"/><path d="M10 9.5V4a2 2 0 0 0-2-2a2 2 0 0 0-2 2v10"/><path d="M18 11a2 2 0 1 1 4 0v3a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/></svg></span><span>'+LBL+'</span><span class="swc-c" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 15 6-6 6 6"/></svg><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" style="top:8px"><path d="m6 15 6-6 6 6"/></svg></span>';
var hsays=$('.hero .says');if(hsays){swb.className='say mango psst';swb.setAttribute('data-k','hope');swb.setAttribute('data-m','talk');swb.innerHTML='<p>'+PSST+'</p>';hsays.appendChild(swb)}
B.appendChild(swc);
swc.addEventListener('click',function(){go(Math.min(PAGES.length-1,idxNow()+1))});
var swState=0,peeking=false,interacted=false,settledY=0,settledIdx=-1,setT=0,psstDone=false;
function cueShow(n){if(swState>=2||n>1)return;swc.classList.add('on')}
function cueHide(){swc.classList.remove('on')}
function talkOf(i){var p=PAGES[i];return p&&$('.talk',p)}
function settle(){
 if(peeking)return;var n=Math.min(idxNow(),PAGES.length-1),y=W.scrollY||0;
 settledY=y;
 var talk=talkOf(n);
 PAGES.forEach(function(p,i){if(i!==n){var t=talkOf(i);if(t&&t.__run)leaveTalk(t)}});
 if(talk&&!talk.__run&&!(n===0&&!$('.hero.in'))){runTalk(talk,FIRST_MS);flyIn(talk)}
 var s=PAGES[n];if(s&&s.classList.contains('stop')&&!s.__app){s.__app=1;openApp(s,+s.getAttribute('data-stop'))}
 fit(PAGES[n]);if(PAGES[n+1])fit(PAGES[n+1]);warm(n);warm(n+1);warm(n+2);settledIdx=n;arrIdx=n;siteDone(n);
 if(n>=2)swState=2;else if(n===1&&swState<1)swState=1;
 if(n<=1&&swState<2)setTimeout(function(){if(settledIdx===n&&!peeking){cueShow(n)}},n===0?900:500);
 else cueHide()}
addEventListener('scroll',function(){
 if(peeking)return;clearTimeout(setT);setT=setTimeout(settle,110);
 var y=W.scrollY||0;if(settledIdx>=0&&Math.abs(y-settledY)>56)cueHide();   /* (10 Dec) the old lines stay until the next screen arrives, then they cross-fade */
},{passive:true});
/* 10 Dec: a screen that is more than half in view during a swipe ARRIVES: the old screen's lines leave, the new pair flies in and its first line comes in, while the snap is still finishing */
var arrIdx=-1;
/* 10 Dec (founder): the whole tour watched (its last screen reached) = the app on this same origin skips its own parrot tour. Skipping half way does not count. */
function siteDone(n){if(n!==PAGES.length-1)return;try{localStorage.setItem('kr_tour_site_done','1')}catch(e){}}
function arrive(n){
 if(peeking||n===arrIdx||n<0||n>=PAGES.length)return;arrIdx=n;siteDone(n);
 fit(PAGES[n]);warm(n);warm(n+1);warm(n+2);warm(n-1);
 PAGES.forEach(function(p,i){if(i!==n){var t=talkOf(i);if(t&&t.__run)leaveTalk(t)}});
 var talk=talkOf(n);
 if(talk&&!talk.__run&&!(n===0&&!$('.hero.in'))){runTalk(talk,FIRST_MS);flyIn(talk)}
 var s=PAGES[n];if(s&&s.classList.contains('stop')){stopIn(s);if(!s.__app){s.__app=1;openApp(s,+s.getAttribute('data-stop'))}}
}
if('IntersectionObserver' in W){var ao=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting&&e.intersectionRatio>=.55)arrive(PAGES.indexOf(e.target))})},{threshold:[.55]});PAGES.forEach(function(p){ao.observe(p)})}
if('onscrollend' in W)addEventListener('scrollend',function(){if(!peeking){clearTimeout(setT);setT=setTimeout(settle,30)}});
/* "Psst. Swipe up." once, after the first two bubbles */
function psst(){if(psstDone||interacted||settledIdx!==0)return;psstDone=true;swb.classList.add('on');SFX.voice('mango');
 var b=$('.hero .bird.mango');if(b&&!RM){b.classList.remove('bn');void b.offsetWidth;b.classList.add('bn')}
 setTimeout(function(){swb.classList.remove('on')},4200)}
/* gentle auto-peek: after 2.5 s without interaction the page nudges up ~16 px and settles back, once */
function noteTouch(){if(!interacted){interacted=true;clearTimeout(peekT)}if(peeking)endPeek();}
var peekT=0,peekRaf=0;
function endPeek(){peeking=false;cancelAnimationFrame(peekRaf);D.documentElement.style.scrollSnapType=''}
function peek(){
 if(RM||interacted||peeking||(W.scrollY||0)>2||settledIdx!==0)return;
 peeking=true;var root=D.documentElement;root.style.scrollSnapType='none';var t0=performance.now(),UP=380,HOLD=140,DN=520,H=16;   /* 9 Dec QA fix: was 40, which slid the headline up under the fixed logo */
 var last=0;function f(t){if(!peeking)return;if(Math.abs((W.scrollY||0)-last)>3){endPeek();return}var e=t-t0,y;
  if(e<UP){var k=e/UP;y=H*(1-Math.pow(1-k,3))}else if(e<UP+HOLD)y=H;else if(e<UP+HOLD+DN){var k2=(e-UP-HOLD)/DN;y=H*(1-(k2<.5?4*k2*k2*k2:1-Math.pow(-2*k2+2,3)/2))}else{W.scrollTo(0,0);endPeek();settledY=0;return}
  last=Math.round(y);W.scrollTo(0,last);peekRaf=requestAnimationFrame(f)}
 peekRaf=requestAnimationFrame(f)}
['touchstart','pointerdown','wheel','keydown','mousedown'].forEach(function(t){addEventListener(t,noteTouch,{passive:true,capture:true})});
peekT=setTimeout(peek,2500);
warm(0);warm(1);setTimeout(settle,420);

/* ---------- strings (one language at a time) ---------- */
var T=TH?{
 joinTo:function(x){return 'เข้าร่วมเพื่อ'+x},sayhi:'ทักทาย',close:'ปิด',
 hiJoin:'เข้าร่วมเพื่อทักทาย',member:'สมาชิกที่ยืนยันตัวตนแล้ว',faceOk:'ผ่านการสแกนหน้าแล้ว · คนจริง',
 won:'ผู้ชนะการแข่งประจำวัน',rankN:function(n){return 'อันดับ '+n},climb:'เข้าร่วมเพื่อไต่อันดับ',
 ans:['ตอบ','เข้าร่วมเพื่อตอบ'],sample:'คำตอบตัวอย่าง',
 a0:'ตลาดเช้าริมคลองใกล้บ้าน ตอนหกโมงเช้า คนน้อย ของอร่อย ราคาคนที่นี่',
 a1:'ข้าวมันไก่ ฿50 นั่งเรือธงส้ม ฿16 แล้วไปนั่งดูพระอาทิตย์ตกที่สวนลุมฯ ไม่เกิน ฿500',
 item:'ราคาคนท้องถิ่น',itemJoin:'เข้าร่วมเพื่อปลดล็อก',lifeJoin:'ดีลชีวิตในกรุงเทพฯ สำหรับสมาชิก',
 tab:{feed:'ฟีด',people:'ผู้คน',treasure:'สมบัติ',me:'ฉัน'},
 open:function(x){return 'เข้าร่วมเพื่อเปิด'+x},chatJoin:'เข้าร่วมเพื่อแชต',back:'เข้าร่วมเพื่อใช้งาน',post:'เข้าร่วมเพื่อโพสต์',
 luk:'ลูกทุ่ง',pop:'ป๊อปเพราะๆ',tcue:'แตะเพื่อเลือก',twin:function(c){return 'แฝดของคุณเลือก'+c+'เหมือนกัน ทักทายเลย'},
 rk:'เข้าร่วมเพื่อโพสต์ ทักทาย และสะสมริงส์',
 react:{l:{who:'mango',k:'curious',m:'talk',t:'ยินดีด้วย คุณมีแฝดแล้วครับ <em>ใจเย็น ไม่ใช่ผมนะ</em>'},r:{who:'mango',k:'curious',m:'talk',t:'ยินดีด้วย คุณมีแฝดแล้วครับ <em>ใจเย็น ไม่ใช่ผมนะ</em>'}},
 demo:'ตัวอย่าง · ยังไม่มีการบันทึกอะไร'
}:{
 joinTo:function(x){return 'Join to '+x},sayhi:'Say hi',close:'Close',
 hiJoin:'Join to say hi',member:'Verified member',faceOk:'Passed a face check · real person',
 won:'Daily race winner',rankN:function(n){return 'Rank #'+n},climb:'Join to climb the board',
 ans:['Answer','Join to answer'],sample:'Sample answer',
 a0:'A morning market by a canal near my place, at 6 a.m. Few people, great food, local prices.',
 a1:'Khao man gai ฿50, the orange-flag boat ฿16, then sunset at Lumpini Park. Under ฿500.',
 item:'Locals’ price',itemJoin:'Join to unlock',lifeJoin:'Bangkok-life deals are for members',
 tab:{feed:'Feed',people:'People',treasure:'Treasure',me:'Me'},
 open:function(x){return 'Join to open '+x},chatJoin:'Join to chat',back:'Join to use the app',post:'Join to post',
 luk:'Luk thung',pop:'Sweet pop',tcue:'Tap to pick',twin:function(c){return 'Your twin picked '+c+' too. Say hi.'},
 rk:'Join to post, say hi and earn Rings',
 react:{l:{who:'mango',k:'curious',m:'talk',t:'Congrats, you have a twin. <em>Relax, it’s not me.</em>'},r:{who:'mango',k:'curious',m:'talk',t:'Congrats, you have a twin. <em>Relax, it’s not me.</em>'}},
 demo:'Demo only · nothing is saved'
};
if(X){for(var xk in X)T[xk]=X[xk]}
/* ---------- Join sheet ---------- */
var js_=$('#jsheet'),jt=$('#jt');
function openJoin(msg){if(!js_)return;if(msg&&jt)jt.textContent=msg;js_.classList.add('on');js_.setAttribute('aria-hidden','false');var a=$('a',js_);a&&a.focus&&a.focus({preventScroll:true})}
function closeJoin(){if(!js_)return;js_.classList.remove('on');js_.setAttribute('aria-hidden','true')}
if(js_){js_.addEventListener('click',function(e){if(e.target===js_)closeJoin()});var jn=$('#jno');jn&&jn.addEventListener('click',closeJoin);
 addEventListener('keydown',function(e){if(e.key==='Escape')closeJoin()})}
/* ---------- pop inside an app window ---------- */
function closePops(){$$('.pop.on').forEach(function(p){p.classList.remove('on')})}
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function pop(app,o){var host=$('.apb',app);if(!host)return;var p=$('.pop',host);if(!p){p=D.createElement('div');p.className='pop';host.appendChild(p);p.addEventListener('click',function(e){if(e.target===p||e.target.closest('.px'))p.classList.remove('on')})}
 var av=o.img?'<span class="pa'+(o.sq?' sq':'')+'" style="background-image:url('+o.img+')">'+(o.tick?'<i></i>':'')+'</span>':'';
 p.innerHTML='<div class="pcard">'+av+(o.k?'<p class="pk">'+esc(o.k)+'</p>':'')+'<h4>'+esc(o.h||'')+'</h4>'+(o.v?'<div class="pv'+(o.gold?' gold':'')+'">'+esc(o.v)+'</div>':'')+(o.p?'<p>'+esc(o.p)+'</p>':'')+'<button class="pj" type="button">'+esc(o.j)+'</button><button class="px" type="button">'+esc(T.close)+'</button></div>';
 $('.pj',p).addEventListener('click',function(){p.classList.remove('on');openJoin(o.j)});
 p.classList.remove('flip');void p.offsetWidth;if(o.flip&&!RM)p.classList.add('flip');p.classList.add('on')}
function appOf(el){return el.closest('.app')}
/* reaction line: a bird answers the visitor's tap */
function react(app,r){var s=app.closest('.stop'),talk=$('.talk',s);if(!talk)return;var el=$('.say.react',talk);
 if(!el){el=D.createElement('div');el.className='say react';el.innerHTML='<p></p>';$('.says',talk).appendChild(el)}
 el.className='say react '+r.who;el.setAttribute('data-k',r.k);el.setAttribute('data-m',r.m);$('p',el).innerHTML=r.t;talk.__run=1;talk.classList.add('in');
 say(talk,el)}

/* ---------- delegated taps ---------- */
D.addEventListener('click',function(e){
 var t=e.target;if(!t.closest)return;var app=t.closest('.app');if(!app)return;
 var stop=app.closest('.stop');if(!stop)return;
 if(t.closest('.pop'))return;
 SFX.boop();
 /* tab bar */
 var tb=t.closest('.tb');if(tb){var k=tb.getAttribute('data-t');if(tb.classList.contains('on'))return;openJoin(T.open(T.tab[k]||''));return}
 if(t.closest('.bk')||t.closest('.aph .face')){openJoin(T.back);return}
 if(t.closest('.tt span')){var tt=t.closest('.tt span');if(!tt.classList.contains('on'))openJoin(T.open(tt.textContent));return}
 /* ranking */
 var pp=t.closest('.pp');if(pp){var nm=$('b',pp).textContent,v=$('strong',pp).textContent,im=$('img',pp),r=pp.classList.contains('p1')?1:pp.classList.contains('p2')?2:3;
  pop(app,{img:im.src,h:nm,k:T.rankN(r),v:v,gold:true,p:T.won,j:T.climb,flip:true});return}
 var rw=t.closest('.rows li');if(rw){var im2=$('img',rw);pop(app,{img:im2.src,h:$('b',rw).textContent,k:T.rankN($('i',rw).textContent),v:$('strong',rw).textContent,p:T.won,j:T.climb,flip:true});return}
 /* faces wall */
 var wi=t.closest('.wall i');if(wi){$$('.wall i.sel',app).forEach(function(x){x.classList.remove('sel')});wi.classList.add('sel');
  var cs=getComputedStyle(wi),bg=cs.backgroundImage.replace(/^url\(["']?|["']?\)$/g,'');var tile=parseFloat(cs.width),c=+wi.style.getPropertyValue('--c'),rr=+wi.style.getPropertyValue('--r');
  pop(app,{k:T.member,h:T.faceOk,p:'',j:T.hiJoin,flip:true});var pa=D.createElement('span');pa.className='pa sq';pa.style.cssText='background-image:'+cs.backgroundImage+';background-size:'+(tile*8*2)+'px auto;background-position:'+(-c*tile*2)+'px '+(-rr*tile*2)+'px;width:'+(tile*2)+'px;height:'+(tile*2)+'px;max-width:110px;max-height:110px;background-repeat:no-repeat';pa.innerHTML='<i></i>';
  var cd=$('.pop .pcard',app);cd.insertBefore(pa,cd.firstChild);var pw=Math.min(110,tile*2);pa.style.width=pw+'px';pa.style.height=pw+'px';pa.style.backgroundSize=(pw*8)+'px auto';pa.style.backgroundPosition=(-c*pw)+'px '+(-rr*pw)+'px';return}
 /* twin vote */
 var tp=t.closest('.tq');if(tp&&!tp.classList.contains('voted')){var rect=tp.getBoundingClientRect(),left=(e.clientX-rect.left)<rect.width/2;vote(app,tp,left);return}
 var hi=t.closest('.hi');if(hi){openJoin(T.hiJoin);return}
 /* chat */
 var bub=t.closest('.bub');if(bub){if(bub.parentNode.classList.contains('in-m')){bub.classList.toggle('flip')}else openJoin(T.chatJoin);return}
 /* ask */
 var ab=t.closest('.ab');if(ab){var q=+ab.getAttribute('data-q');pop(app,{k:T.sample,h:$('h3',ab.parentNode).textContent,p:q?T.a1:T.a0,j:T.ans[1],flip:true});return}
 if(t.closest('.more')){e.preventDefault();openJoin(T.open(X&&X.seeAll||(TH?'ดูทั้งหมด':'see all questions')));return}
 /* treasure */
 var li=t.closest('.its li');if(li){var im3=$('img',li);pop(app,{img:im3.src,sq:true,h:$('b',li).textContent,v:$('strong',li).textContent,k:T.item,j:T.itemJoin,flip:true});return}
 var bun=t.closest('.bun');if(bun){pop(app,{img:$('img',bun).src,sq:true,h:$('b',bun).textContent,v:$('strong',bun).textContent,k:T.item,j:T.itemJoin,flip:true});return}
 var sg=t.closest('.seg span');if(sg){if(!sg.classList.contains('on'))pop(app,{h:T.lifeJoin,j:T.itemJoin});return}
 /* post */
 var hr=t.closest('.heart');if(hr){hr.classList.toggle('on');return}
 if(t.closest('.postbtn')){openJoin(T.post);return}
});
function vote(app,tq,left){
 tq.classList.add('voted',left?'pick-l':'pick-r');app.classList.add('voted');
 var pl=38,pr=62;
 var bar=$('.bar',tq);if(!bar){bar=D.createElement('div');bar.className='bar';bar.innerHTML='<span><b></b><small></small></span><span><b></b><small></small></span>';tq.appendChild(bar)}
 var sp=$$('span',bar);sp[0].style.width='50%';sp[1].style.width='50%';
 $('b',sp[0]).textContent=pl+'%';$('small',sp[0]).textContent=T.luk;$('b',sp[1]).textContent=pr+'%';$('small',sp[1]).textContent=T.pop;
 requestAnimationFrame(function(){requestAnimationFrame(function(){sp[0].style.width=pl+'%';sp[1].style.width=pr+'%'})});
 var pc=$('.pulse',tq);if(pc){pc.style.left=(left?25:75)+'%';pc.style.top='45%';pc.classList.remove('go');void pc.offsetWidth;pc.classList.add('go')}
 var rp=$('.res>p:first-child',app);if(rp)rp.textContent=T.twin(left?T.luk:T.pop);
 react(app,left?T.react.l:T.react.r)}
/* vote overlay bits are added to the markup at load */
$$('.tq').forEach(function(q){var l=D.createElement('button'),r=D.createElement('button');l.type=r.type='button';l.className='tp l';r.className='tp r';l.setAttribute('aria-label',T.luk);r.setAttribute('aria-label',T.pop);
 var p=D.createElement('span');p.className='pulse';var c=D.createElement('span');c.className='tcue';c.textContent=T.tcue;q.appendChild(l);q.appendChild(r);q.appendChild(p);q.appendChild(c)});
/* keyboard access for tappable non-buttons */
$$('.pp,.rows li,.wall i,.its li,.bun,.seg span,.tb,.hi,.bk').forEach(function(x){x.setAttribute('tabindex','0');var li=x.tagName==='LI';x.setAttribute('role',li?'menuitem':'button');if(li&&x.parentNode&&!x.parentNode.getAttribute('role'))x.parentNode.setAttribute('role','menu');x.addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();x.click()}})});
/* 16 Dec a11y: names for the mock back buttons, unique names for the mock tab bars */
var ENL=/^en/i.test(D.documentElement.lang||'');$$('.bk').forEach(function(x){if(!x.getAttribute('aria-label'))x.setAttribute('aria-label',X&&X.backA||(ENL?'Back':'ย้อนกลับ'))});$$('nav.apt').forEach(function(n,i){n.setAttribute('aria-label',(X&&X.tabsA||(ENL?'App tabs ':'เมนูแอป '))+(i+1))});
paint();sndBtn();
/* ---------- 21 Dec: every screen fits the phone. If a screen's content does not fit, the least important bits go first
   (f1..f5 = Psst line / meme, then small lines, then the birds), never the heading, the phone mock's tab bar or the buttons. ---------- */
var FITC=['f1','f2','f3','f4','f5'];
function over(sec){var hero=sec.classList.contains('hero'),fin=sec.classList.contains('fin'),inn=hero?$('.talk',sec):$('.in',sec);if(!inn)return false;
 var r=inn.getBoundingClientRect();if(!r.height)return false;
 var kids=[].filter.call(inn.children,function(c){var cs=getComputedStyle(c);return cs.display!=='none'&&cs.position!=='absolute'&&cs.position!=='fixed'});if(!kids.length)return false;
 var L=kids[kids.length-1],F=kids[0],pb=parseFloat(getComputedStyle(inn).paddingBottom)||0;   /* offsets, not screen boxes: a bird's hop or fade must not count */
 if(L.offsetTop+L.offsetHeight>inn.clientHeight-pb+1||F.offsetTop<-1)return true;
 if(!fin&&!hero){var app=$('.app',sec),apb=app&&$('.apb',app);if(app&&apb){var ah=app.getBoundingClientRect().height,nat=ah-apb.clientHeight+apb.scrollHeight,need=Math.min(app.classList.contains('a-feed')?290:nat,innerHeight*.5);if(ah<need-2)return true}}
 return false}
function fit(sec){if(!sec)return;FITC.forEach(function(c){sec.classList.remove(c)});for(var i=0;i<FITC.length&&over(sec);i++)sec.classList.add(FITC[i]);
 $$('.apb',sec).forEach(function(a){a.classList.toggle('clip',a.scrollHeight>a.clientHeight+2)})}   /* a mock that still has to cut its content fades out at the cut, like a scrolling list */
function fitAll(){PAGES.forEach(fit)}
W.__kpFit=fitAll;
fitAll();addEventListener('load',fitAll);try{D.fonts&&D.fonts.ready.then(fitAll)}catch(e){}
var rzT=0;addEventListener('resize',function(){clearTimeout(rzT);rzT=setTimeout(fitAll,150)});
})();