import sys,re
p=sys.argv[1]; s=open(p).read()
inj='<script>/* revamp demo: nothing reaches the network, even from the inline boot scripts */(function(){try{localStorage.setItem("kr8_rv7","1")}catch(e){}var f=window.fetch;window.fetch=function(i,o){try{var u=new URL(typeof i==="string"?i:(i&&i.url)||String(i),location.href);if(u.origin!==location.origin)return Promise.resolve(new Response(/supabase\\.co$/.test(u.hostname)?"[]":"",{status:200,headers:{"content-type":"application/json"}}))}catch(e){}return f.apply(this,arguments)};if(navigator.sendBeacon){navigator.sendBeacon=function(){return true}}})();</script>'
s=re.sub(r'(<head[^>]*>)', r'\1'+inj.replace('\\','\\\\'), s, count=1)
s=s.replace('<link rel="preconnect" href="https://pedxoxpammnyfnizljyj.supabase.co" crossorigin />','')
open(p,'w').write(s)
