/** The living Soi street (25 Dec): the sharp night photo stays still and small parts move on top of it, drawn in one light pass:
 *  sign lights, string bulbs, wet road, puddle rings, steam, the BTS train, and little looping scenes cut from one packed clip.
 *  Anything that fails (no WebGL, no autoplay, data saver, reduced motion) leaves the plain photo in place. */
export type Patch = { r: [number, number, number, number]; a: [number, number, number, number]; m: number };
export type Pack = { w: number; h: number; dur: number; patches: Patch[] };
const FRAG = (trw: number, pk: Pack) => `precision mediump float;
uniform highp float t; uniform float LV[5]; uniform float TP[4]; uniform vec2 tilt; uniform highp float trainX; uniform float ready; uniform vec4 HB;
uniform sampler2D P,M1,M2,V,VM,TR;
const vec2 B=vec2(1080.,2337.); const highp float T=${pk.dur.toFixed(4)}; const highp float TAU=6.2831853;
varying highp vec2 v;
highp float h(highp vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(highp vec2 p,highp float per){highp vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 float a=h(vec2(i.x,mod(i.y,per))),b=h(vec2(i.x+1.,mod(i.y,per))),c=h(vec2(i.x,mod(i.y+1.,per))),d=h(vec2(i.x+1.,mod(i.y+1.,per)));return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}
float cyc(highp float n,highp float ph){return sin(TAU*fract(n*t/T+ph));}
float box(vec2 p,vec4 r,float s){vec2 a=smoothstep(r.xy-s,r.xy+s,p)*(1.-smoothstep(r.xy+r.zw-s,r.xy+r.zw+s,p));return a.x*a.y;}
float g2(vec2 d,float s){return exp(-dot(d,d)/(2.*s*s));}
float steam(vec2 p,vec2 o,float w,float hg){vec2 d=(p-o)/vec2(w,hg);float y=-d.y;if(y<0.||y>1.3)return 0.;float sx=d.x-.35*y*y+.22*y*cyc(1.,y*.5);highp vec2 q=vec2(sx*2.2,y*3.2);highp float s=t/T;
 float f=vn(q+vec2(3.1,8.*s),8.)*.6+vn(q*2.1+vec2(9.7,16.*s),16.)*.4;return exp(-sx*sx/(.05+.22*y))*smoothstep(0.,.08,y)*(1.-smoothstep(.35,1.25,y))*smoothstep(.28,.78,f);}
vec3 patch_(vec3 C,vec2 q,vec4 r,vec4 a){vec2 l=(q-r.xy)/r.zw;if(l.x<=0.||l.x>=1.||l.y<=0.||l.y>=1.)return C;vec2 u=a.xy+l*a.zw;return mix(C,texture2D(V,u).rgb,texture2D(VM,u).r*ready);}
void main(){
 vec2 p=v*B;vec2 c0=vec2(770.,1330.);vec2 r=(p-c0)/vec2(700.,1100.);float near=clamp(length(r),0.,1.25);near=near*near*.8+.12*near;
 vec2 q=c0+(p-c0)*.982+tilt*(near+.9*g2((p-vec2(915.,640.))*vec2(1.,.62),140.));
 vec3 m2=texture2D(M2,q/B).rgb;float sw=cyc(3.,q.x*.0004)*.7+cyc(5.,q.x*.0009+.3)*.3;
 vec2 dq=vec2(sw*2.2,sw*7.5)*m2.r+m2.b*vec2(cyc(3.,q.y*.002+q.x*.001)*3.6,cyc(4.,q.x*.004)*1.6);
 float pd=texture2D(M1,q/B).g;vec2 rp=vec2(0.);float ring=0.;
 if(pd>.01){rp.x=(sin(q.y*.085-TAU*9.*fract(t/T))+.6*sin(q.y*.19+q.x*.03+TAU*14.*fract(t/T)))*2.6;
  for(int i=0;i<3;i++){float fi=float(i);float ph=fract(t/T*2.+fi*.31);vec2 o=vec2(560.+fract(fi*.618)*170.,2140.+fract(fi*.38+.2)*120.);vec2 d=(q-o)*vec2(1.,2.1);float L=length(d);float a=1.-smoothstep(0.,.36,ph);float w=sin((L-ph*247.)*.42)*exp(-pow((L-ph*247.)/13.,2.))*a;rp+=normalize(d+.01)*w*5.;ring+=w;}
  dq+=rp*pd;}
 if(q.y<680.&&q.x>740.)dq+=HB.xy*g2(q-vec2(882.,502.),44.)+HB.zw*g2(q-vec2(976.,508.),44.);
 q+=dq;vec3 m1=texture2D(M1,q/B).rgb;vec3 C=texture2D(P,q/B).rgb;float pud=m1.g,wet=m1.b;
 if(q.y>820.&&q.y<1080.){float tx=q.x-trainX;float ty=q.y-905.-.029*(q.x-775.);vec3 L=vec3(0.);
  if(ty>0.&&ty<84.&&tx>-8.&&tx<${trw}.+8.){for(int i=0;i<4;i++){float ux=(tx+(float(i)-1.5)*3.8)/${trw}.;if(ux>0.&&ux<1.)L+=texture2D(TR,vec2(ux,ty/84.)).rgb*.25;}
   float bd=smoothstep(4.,16.,tx)*(1.-smoothstep(${trw}.-16.,${trw}.-4.,tx))*smoothstep(18.,22.,ty)*(1.-smoothstep(78.,82.,ty));L+=bd*(vec3(.035,.045,.075)+vec3(.035,.065,.15)*(smoothstep(66.,68.,ty)-smoothstep(71.,73.,ty)));}
  C+=L*1.75*m1.r;float tin=smoothstep(-150.,190.,tx)*(1.-smoothstep(${trw}.-190.,${trw}.+150.,tx));C+=C*tin*.75*exp(-pow((q.y-950.)/70.,2.))*vec3(1.,.9,.65)*(1.-m1.r)*step(470.,q.x)*step(q.x,960.);}
${pk.patches.map((x) => ` C=patch_(C,q,vec4(${x.r.map((k) => k.toFixed(2)).join(',')}),vec4(${x.a.map((k) => k.toFixed(6)).join(',')}));`).join('\n')}
 if(q.y<830.){vec2 bb[10];bb[0]=vec2(926,254);bb[1]=vec2(762,310);bb[2]=vec2(610,352);bb[3]=vec2(472,386);bb[4]=vec2(347,441);bb[5]=vec2(458,490);bb[6]=vec2(591,544);bb[7]=vec2(712,590);bb[8]=vec2(933,662);bb[9]=vec2(1054,711);
  for(int i=0;i<10;i++){float fi=float(i);vec2 d=q-bb[i];if(dot(d,d)<32400.){float fl=.42+.58*smoothstep(0.,1.,.5+.5*cyc(3.+mod(fi*3.,5.),fi*.37));C*=1.-.25*(1.-fl)*g2(d,16.);C+=vec3(1.,.74,.42)*(g2(d,24.)*.36+g2(d,60.)*.09)*fl;}}}
 if(m2.g>.01){float rn=vn(q/17.,4096.);C+=m2.g*C*((.5+.5*cyc(5.,rn*1.9)*cyc(3.,rn*1.1))*1.35-.38);}
 float f1=.86+.14*cyc(23.,.1)*cyc(9.,.4);C+=vec3(1.,.62,.28)*(g2(q-vec2(957.,1782.),80.)*.17*f1+g2(q-vec2(414.,1507.),70.)*.11*(.85+.15*cyc(19.,.3)));
 vec4 sg[5];sg[0]=vec4(93,561,182,387);sg[1]=vec4(31,1006,284,66);sg[2]=vec4(312,918,189,354);sg[3]=vec4(640,1183,149,90);sg[4]=vec4(835,1176,165,90);
 vec3 sc[5];sc[0]=vec3(1.,.22,.62);sc[1]=vec3(.8,.92,1.);sc[2]=vec3(.2,.42,1.);sc[3]=vec3(1.,.82,.5);sc[4]=vec3(.45,.8,1.);vec3 rf=vec3(0.);
 for(int i=0;i<5;i++){float lv=LV[i];vec4 s=sg[i];vec2 cc=s.xy+s.zw*.5;float k1=i==1?.5:1.;
  if(abs(lv-1.)>.004&&q.y<1500.){float b=box(q,s,4.);if(i==2)C*=mix(1.,lv,b*smoothstep(.25,.7,C.b)*.9);else C*=mix(1.,min(lv,1.35),b*.92);
   vec2 dd=max(abs(q-cc)-s.zw*.5,0.);float hl=exp(-length(dd)/70.);float bk=i==2?0.:b;float up=max(lv-1.,0.),dn=max(1.-lv,0.);C+=sc[i]*hl*up*((1.-bk*.75)*.17*k1+C*.7*(1.-bk));C*=1.-.42*hl*dn*(1.-bk)*k1;}
  if(q.y>1650.&&wet+pud>.01)rf+=sc[i]*exp(-pow((q.x-cc.x+rp.x*3.*pud)/(s.z*.42+30.),2.))*smoothstep(1650.,2100.,q.y)*(.35+.65*vn(vec2(q.x*.03,q.y*.11),4096.))*max(lv-.5,0.);}
 C+=rf*(pud*.24+wet*.26);
 if(wet+pud>.01){float sh=vn(vec2(q.x*.05,q.y*.16+12.*t/T),12.)-vn(vec2(q.x*.045+7.,q.y*.13+9.*(1.-t/T)),9.);C+=wet*C*sh*.85+pud*C*(vn(vec2(q.x*.04,q.y*.22+10.*t/T),10.)-.5)*.7+ring*pud*vec3(.05);}
 vec2 tc[4];tc[0]=vec2(184.,754.);tc[1]=vec2(406.,1095.);tc[2]=vec2(714.,1228.);tc[3]=vec2(917.,1221.);
 if(q.y<1400.)for(int i=0;i<4;i++){float k=TP[i];if(k>0.&&k<1.){float L=length(q-tc[i]);float R=16.+46.*k;float al=smoothstep(0.,.15,k)*(1.-smoothstep(.55,1.,k));C=mix(C,vec3(1.),al*(smoothstep(R-7.,R-4.,L)*(1.-smoothstep(R-1.,R+2.,L))*.95+(1.-smoothstep(R-5.,R,L))*.13));}}
 C=mix(C,vec3(.9,.82,.76),steam(q,vec2(424.,1578.),50.,112.)*.8);
 C+=vec3(.75,.68,.6)*steam(q,vec2(487.,1470.),16.,190.)*.22;
 gl_FragColor=vec4(C,1.);}`;
const VERT = 'attribute vec2 a;varying highp vec2 v;void main(){v=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}';
const ss = (a: number, b: number, x: number) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const OFF = [0.35, 4.39, 2.37, 6.4, 8.42];
/** one board at a time: two quick dips, then a glow that fades */
export function signLevel(i: number, t: number, T: number): number {
  const x = (((t - (OFF[i] * T) / 10.0833) % T) + T) % T;
  if (x < 0.09) return 1 - 0.62 * ss(0, 0.05, x); if (x < 0.2) return 0.38 + 0.72 * ss(0.09, 0.14, x); if (x < 0.28) return 1.1 - 0.66 * ss(0.2, 0.25, x);
  if (x < 1.7) return 0.44 + 1.36 * ss(0.28, 0.42, x) - 0.8 * ss(0.55, 1.7, x); return 1;
}
/** 0..1 while the tap ring opens on the board that has just lit up */
export function tapPhase(i: number, t: number, T: number): number { const x = (((t - (OFF[i] * T) / 10.0833) % T) + T) % T; return x > 0.32 && x < 1.42 ? (x - 0.32) / 1.1 : 0; }
/** the speaking bird nods while the words arrive: [x, y] in picture pixels, 0 when it has finished */
export function nod(s: number): [number, number] { if (s < 0 || s > 1.9) return [0, 0]; const e = ss(0, 0.12, s) * (1 - ss(1.3, 1.9, s)); return [3.4 * Math.sin(s * 9.2) * e, 6.5 * Math.sin(s * 21) * e]; }
const img = (s: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('img')); i.src = s; });
export type Street = { stop: () => void; play: (on: boolean) => void; tilt: (x: number, y: number) => void; say: (who: number) => void; draw: (t: number) => void };
export async function startStreet(cv: HTMLCanvasElement, vid: HTMLVideoElement, base: string, pk: Pack, onReady: () => void): Promise<Street | null> {
  const gl = cv.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power', preserveDrawingBuffer: false }); if (!gl) return null;
  const hp = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT); if (!hp || !hp.precision) return null;
  const [p, m1, m2, vm, tr] = await Promise.all(['plate.webp', 'm1.webp', 'm2.webp', 'vm.webp', 'train.webp'].map((n) => img(`${base}luck/live/${n}`)));
  const sh = (k: number, s: string) => { const o = gl.createShader(k)!; gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o) || 'shader'); return o; };
  const pr = gl.createProgram()!; gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG(tr.width, pk))); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null; gl.useProgram(pr);
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const at = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  const tex = (u: number, i: TexImageSource | null) => { gl.activeTexture(gl.TEXTURE0 + u); const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); for (const [k, w] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, w);
    if (i) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, i); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array(3)); return x; };
  tex(0, p); tex(1, m1); tex(2, m2); const vt = tex(3, null); tex(4, vm); tex(5, tr);
  const U = (n: string) => gl.getUniformLocation(pr, n); ['P', 'M1', 'M2', 'V', 'VM', 'TR'].forEach((n, i) => gl.uniform1i(U(n), i));
  const uT = U('t'), uL = U('LV'), uP = U('TP'), uI = U('tilt'), uX = U('trainX'), uR = U('ready'), uH = U('HB');
  let on = true, raf = 0, last = 0, slow = 0, n = 0, dead = false, ready = 0, tx = 0, ty = 0, gx = 0, gy = 0; const T = pk.dur; const said = [-1e9, -1e9];
  const draw = (t: number) => { gl.uniform1f(uT, t); gl.uniform1fv(uL, [0, 1, 2, 3, 4].map((i) => signLevel(i, t, T))); gl.uniform1fv(uP, [0, 2, 3, 4].map((i) => tapPhase(i, t, T))); const w = (2 * Math.PI) / T;
    gl.uniform2f(uI, 7 * Math.sin(w * t) + tx, 4 * Math.sin(w * t * 2) + ty); gl.uniform1f(uX, 960 - (t - 2) * ((tr.width + 500) / 6)); gl.uniform1f(uR, ready); const nw = performance.now(); const [ax, ay] = nod((nw - said[0]) / 1000), [bx, by] = nod((nw - said[1]) / 1000); gl.uniform4f(uH, ax, ay, bx, by); gl.viewport(0, 0, cv.width, cv.height); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  const up = () => { if (vid.readyState < 2) return false; gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, vt); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, vid); return true; };
  const loop = (now: number) => { if (dead) return; raf = requestAnimationFrame(loop); if (!on || now - last < 38) return; const dt = now - last; last = now;
    if (!up()) return; if (!ready) { ready = 1; onReady(); } tx += (gx - tx) * 0.08; ty += (gy - ty) * 0.08; draw(vid.currentTime % T);
    n += 1; if (n > 10 && dt > 90 && dt < 1000) { slow += 1; if (slow === 12 && cv.width > 480) { cv.width = Math.round(cv.width * 0.66); cv.height = Math.round(cv.height * 0.66); slow = 0; } } };
  raf = requestAnimationFrame(loop);
  return { stop: () => { dead = true; cancelAnimationFrame(raf); gl.getExtension('WEBGL_lose_context')?.loseContext(); }, play: (x) => { on = x; if (x) void vid.play?.()?.catch(() => undefined); else vid.pause?.(); }, tilt: (x, y) => { gx = x; gy = y; }, say: (who) => { said[who] = performance.now(); }, draw };
}
