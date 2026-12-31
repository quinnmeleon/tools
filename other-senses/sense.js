// 眼睛的画法。feed 看一眼、更新记忆；draw 按选中的感官画出来。
// being：0 照原样，1 缝，2 翻，3 千眼，4 多，5 堆。layer：0 不叠，1 变化，2 迟到。
// 记忆只有两样：最近 2.4 秒的 24 张小图（past），和没有东西经过时的样子（B）。每张都记着当时镜头在哪，手晃了也对得上。
const Sense = canvas => {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }); if (!gl) return null;
  const V = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}`;
  const SHOW = `#version 300 es
precision highp float;precision highp sampler3D;precision highp sampler2DArray;
uniform sampler2D cam,B,strip;uniform sampler3D seen;uniform sampler2DArray past;
uniform vec2 at[24],out_,crop,edge;uniform float aspect,head,held,gain,age,flip,mirror,plain,cutout,near,wide,bred,being,layer,fall,own,span;uniform vec3 core,prey,c1,c2;out vec4 o;
const vec3 L=vec3(.3,.59,.11);bool slit=false;float sx=0.;
vec2 back(vec2 s){s=mod(s,2.);return 1.-abs(1.-s);}
float r(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}
vec2 spin(vec2 q,float a){float c=cos(a),d=sin(a);return vec2(c*q.x-d*q.y,d*q.x+c*q.y);}
vec4 ago(vec2 s,float n){ // n 个 0.1 秒以前，这里是什么样。a=0：那时还没看到这里
  if(slit)return vec4(texture(strip,vec2(sx-n*7.5/1024.,s.y)).rgb*gain,1.);
  float i=mod(head-n+48.,24.);vec2 q=s+at[int(i)];return vec4(texture(past,vec3(q,i)).rgb,step(n,held)*step(0.,min(min(q.x,q.y),min(1.-q.x,1.-q.y))));}
vec4 fresh(vec2 s){return vec4(texture(past,vec3(s,24.)).rgb,1.);} // 现在这一刻，和存着的那些一样大，比起来才公平
vec3 novel(vec2 s){vec2 e=wide*vec2(1.,.45);return clamp((textureLod(cam,s+e,near).rgb+textureLod(cam,s-e,near).rgb+textureLod(cam,s+vec2(-e.y,e.x),near).rgb+textureLod(cam,s+vec2(e.y,-e.x),near).rgb+textureLod(cam,s,near).rgb*2.)/6.,0.,1.);}
float far(vec3 a,vec3 b){vec3 d=a-b;return length(d)*.6+abs(dot(d,L))*.5;}
void main(){
  vec2 p=gl_FragCoord.xy/out_;if(flip>.5)p.y=1.-p.y;if(mirror>.5)p.x=1.-p.x;
  vec2 s=(p-.5)*crop+.5,asp=vec2(aspect,1.);
  if(plain>.5){o=vec4(textureLod(cam,s,0.).rgb,1.);return;}
  float extra=0.,rim=1.,lag=-1.,lod=0.;
  if(being==1.){slit=true;sx=(fall-1.-abs(p.x-.5)*2.*crop.x*aspect/1.78*430.)/1024.;}
  else if(being==2.){ // 翻：里面到外面，外面到里面。最在意的东西把整个世界包起来
    vec2 q=(s-core.xy)*asp;float r0=max(length(q),.012),R=.24+.012*sin(age*.8);s=back(core.xy+spin(q/r0,.35*sin(age*.23)+.25*log(r0/R))*R*R/r0/asp);lod=max(0.,2.*log2(R/r0));}
  else if(being==3.){ // 千眼：几千只小眼铺在一颗鼓起来的球上，每只只收到一点颜色，各自活在 0 到 2 秒前的某一刻
    vec2 ext=crop*asp*.5,q=(s-.5)*asp;float R=length(ext)*1.05,rr=min(length(q)/R,.995),th=asin(rr),M=40./min(ext.x,ext.y)*R*.5;vec2 a=q/max(length(q),1e-4)*th;
    vec2 g=a*M,h=vec2(1.,1.7320508),x=mod(g,h)-h*.5,y=mod(g-h*.5,h)-h*.5,e=dot(x,x)<dot(y,y)?x:y,id=g-e;float z=r(floor(id*2.+.5)),d=max(dot(abs(e),h*.5),abs(e).x);
    float K=.84*R;s=back(.5+(id-e*.55)/M*K/asp);lod=max(0.,log2(K/M*float(textureSize(cam,0).y))-.7);lag=z*21.;
    rim=(1.-.09*smoothstep(.41,.5,d))*(1.+.16*dot(e,vec2(-.5,-.85)))*mix(.8,1.,cos(th));}
  else if(being==4.){ // 多：它越在意什么，世界上就越多
    for(int i=0;i<3;i++){float N=(i==0?3.2:i==1?5.5:9.)/min(crop.y,crop.x*asp.x);vec2 u=s*asp*N+float(i)*3.7,id=floor(u),q=fract(u)-.5;float z=r(id+float(i)*17.),z2=r(id+5.3);q-=(vec2(z2,r(id+2.1))-.5)*.3;q=spin(q,(z-.5)*5.+sin(age*(.4+z)+z*20.)*.25);if(z2>.5)q.x=-q.x;
      float grow=smoothstep(z*6.+float(i)*1.5,z*6.+1.6+float(i)*1.5,bred);vec2 t=prey.xy+q/(.86*max(grow,.01))*prey.z*2./asp;if(grow>.02&&z<.55&&length(q)<.46*grow&&all(greaterThan(t,vec2(0.)))&&all(lessThan(t,vec2(1.)))){float v=texture(seen,novel(t)).r,k=smoothstep(edge.y-.02,edge.y+.12,v)*smoothstep(.46,.4,length(q)/grow);if(k>.45){s=t;extra=smoothstep(.45,.6,k);}}}}
  vec3 c=slit?texture(strip,vec2(sx,s.y)).rgb:textureLod(cam,s,min(lod,6.)).rgb;if(lag>=0.){vec4 k=ago(s,floor(lag));c=mix(c,clamp(k.rgb/gain,0.,1.),k.a);}
  float a=1.;
  if(layer==1.){ // 变化：只看得见正在变的。刚变的是第一种颜色，过一会儿退成第二种，然后没了
    float e=0.,t=0.;vec3 look=c;vec4 A=lag<0.&&!slit?fresh(s):ago(s,max(lag,0.));float n0=max(lag,0.);
    for(int i=0;i<7;i++){float n=min(n0+float(i)*3.+(i==0?2.:3.),22.);vec4 b=ago(s,n);float m=smoothstep(i==0?.07:.055,i==0?.19:.17,far(A.rgb,b.rgb))*A.a*b.a*(1.-float(i)/7.5);if(m>e){e=m;t=float(i)/6.;if(i>0)look=A.rgb/gain;}A=b;}
    float l=dot(look,L);vec3 tint=mix(c1,c2,smoothstep(.0,.75,t))*(.28+1.05*l);vec3 lit=own>.5?look*1.15:tint;c=mix(vec3(.035,.037,.045),lit,e);a=smoothstep(.03,.4,e);}
  else if(layer==2.){ // 迟到：动的东西身后跟着刚才的自己，越晚的越接近第二种颜色
    float n0=max(lag,0.);vec2 sb=slit?vec2(.5,s.y):s;vec3 b=texture(B,sb).rgb,now=c;float l=dot(c,L);vec3 u=vec3(.06,.063,.075)+vec3(l*.42);float cover=0.;
    for(int i=5;i>0;i--){float n=min(n0+float(i)*4.,22.);vec4 k=ago(s,n);float e=smoothstep(.09,.2,far(k.rgb,b))*k.a,f=float(i-1)/4.;vec3 g=k.rgb/gain;vec3 tint=own>.5?g*(1.-.12*float(i)):mix(c1,c2,f)*(.3+1.*dot(g,L));u=mix(u,tint,e*.94);cover=max(cover,e);}
    float here=smoothstep(.09,.2,far(fresh(s).rgb,b));if(slit||lag>=0.)here=smoothstep(.09,.2,far(now*gain,b));c=mix(u,now*1.06,here);a=max(cover,here);}
  c*=rim;o=vec4(c,1.);if(cutout>.5)o.a=a;}`;
  const prog = (src, vert = V) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, src]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
  const CUT = `#version 300 es
precision highp float;uniform sampler2D cam;uniform vec2 size;out vec4 o;void main(){o=vec4(textureLod(cam,vec2(.5,gl_FragCoord.y/size.y),1.).rgb,1.);}`, slitP = prog(CUT); // 缝：每一刻只切下正中间一条
  const KEEP = `#version 300 es
precision highp float;uniform sampler2D cam;uniform vec2 size;uniform float gain,span;out vec4 o;void main(){o=vec4(clamp(textureLod(cam,gl_FragCoord.xy/size,span).rgb*gain,0.,1.),1.);}`;
  const REST = `#version 300 es
precision highp float;uniform sampler2D cam,B;uniform vec2 size,by;uniform float gain,span,cut;out vec4 o; // 没有东西经过时，这里本来的样子。a 记着“不一样”持续了多久
void main(){vec2 s=gl_FragCoord.xy/size,q=s+by;vec3 c=clamp(textureLod(cam,s,span).rgb*gain,0.,1.);vec4 b=texture(B,q);if(cut>.5||q.x<0.||q.y<0.||q.x>1.||q.y>1.){o=vec4(c,0.);return;}
  float d=length(c-b.rgb),on=step(.13,d),t=0.;vec3 m=vec3(0.);for(int i=0;i<4;i++)m+=textureLod(cam,s+vec2(i<2?.15:-.15,i%2==0?.15:-.15),span+4.5).rgb*gain*.25;t=on*(b.a+(length(c-m)<length(b.rgb-m)-.06?.17:.018)); // 更像四周的那个是底，不是东西
  if(t>=1.){o=vec4(c,0.);return;}o=vec4(mix(b.rgb,c,on>.5?.004:.09),t);}`;
  let strip = null, sf = gl.createFramebuffer(), fall = 0, px = null, pf2 = gl.createFramebuffer(), pw = 0, ph = 0;
  const CRUMB = `#version 300 es
precision highp float;layout(location=0) in vec4 a;layout(location=1) in float z;uniform vec2 out_;uniform float dot_,flip;out vec2 at;out float sh;void main(){vec2 p=a.xy/out_*2.-1.;if(flip>.5)p.y=-p.y;gl_Position=vec4(p,0.,1.);gl_PointSize=dot_*z;at=a.zw;sh=z;}`, BIT = `#version 300 es
precision highp float;uniform sampler2D pic;uniform vec2 bit;uniform float cutout;in vec2 at;in float sh;out vec4 o;void main(){vec2 q=gl_PointCoord-.5;float d=length(q),k=smoothstep(.5,.44,d);if(k<.02)discard;vec4 c=texture(pic,at+vec2(q.x,q.y)*bit);if(c.a<.25)discard;o=vec4(c.rgb*(1.12-.5*d*d*2.),k);}`;
  const crumb = prog(BIT, CRUMB), cb = gl.createBuffer();
  const show = prog(SHOW), keep = prog(KEEP), rest = prog(REST), LAY = 24; gl.bindVertexArray(gl.createVertexArray()); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  const tex = (min, wrap) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap); return t; };
  const put = (unit, kind, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(kind, t); };
  const cam = tex(gl.LINEAR_MIPMAP_LINEAR, gl.CLAMP_TO_EDGE), lut = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, lut); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, k, gl.CLAMP_TO_EDGE);
  gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, 1, 1, 1, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array([255]));
  let past = null, pf = gl.createFramebuffer(), head = 0, held = -1, tick = 1, age = 0, w = 0, h = 0, vw = 0, vh = 0, bg = [], bn = 0, boff = [0, 0], off = [0, 0], gain = 1, fresh = true, warm = 0.5; const lo = Array.from({ length: LAY }, () => [0, 0]), at = new Float32Array(LAY * 2);
  const room = (a, b, side) => { if (a === vw && b === vh) return; vw = a; vh = b; const k = Math.min(1, side / Math.max(a, b)); w = Math.max(2, Math.round(a * k)); h = Math.max(2, Math.round(b * k)); fresh = true; if (past) gl.deleteTexture(past); if (strip) gl.deleteTexture(strip); bg.forEach(x => { gl.deleteTexture(x.t); gl.deleteFramebuffer(x.f); });
    past = gl.createTexture(); put(3, gl.TEXTURE_2D_ARRAY, past); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, w, h, LAY + 1); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, v); gl.activeTexture(gl.TEXTURE0);
    strip = tex(gl.LINEAR, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1024, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); fall = 0;
    bg = [0, 1].map(() => { const t = tex(gl.LINEAR, gl.CLAMP_TO_EDGE), f = gl.createFramebuffer(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f }; }); };
  const use = P => { gl.useProgram(P.p); put(0, gl.TEXTURE_2D, cam); gl.uniform1i(P.u.cam, 0); if (P.u.size) gl.uniform2f(P.u.size, w, h); gl.uniform1f(P.u.gain, gain); gl.uniform1f(P.u.span, Math.max(0, Math.log2(vw / w))); };
  const tri = () => gl.drawArrays(gl.TRIANGLES, 0, 3);
  const feed = (video, dt, L, side) => {
    room(video.videoWidth || video.width, video.videoHeight || video.height, side); put(0, gl.TEXTURE_2D, cam); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, video); gl.generateMipmap(gl.TEXTURE_2D); gl.disable(gl.BLEND);
    off = L.off; gain = L.gain; const anew = fresh || L.cut || warm > 0; warm -= dt; // 镜头刚开时亮度还没稳，先不记
    { const a = Math.floor(fall), from = fresh ? a - 1024 : a; fall += dt * 75; const b = Math.floor(fall); if (b > from) { use(slitP); gl.uniform2f(slitP.u.size, w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, sf); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, strip, 0); gl.viewport(0, 0, 1024, h); gl.enable(gl.SCISSOR_TEST); const n = Math.min(1024, b - from), x = ((from % 1024) + 1024) % 1024; gl.scissor(x, 0, Math.min(n, 1024 - x), h); tri(); if (x + n > 1024) { gl.scissor(0, 0, x + n - 1024, h); tri(); } gl.disable(gl.SCISSOR_TEST); } }
    use(keep); gl.viewport(0, 0, w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, pf); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, past, 0, LAY); tri();
    fresh = false; age += dt; tick += dt * 10; if (anew) held = -1; if (tick < 1 && held >= 0) return; tick = tick >= 2 || held < 0 ? 0 : tick - 1; // 每 0.1 秒留一张，留 2.4 秒
    gl.viewport(0, 0, w, h); head = (head + 1) % LAY; held = Math.min(LAY - 1, held + 1); lo[head] = [...off]; use(keep); gl.bindFramebuffer(gl.FRAMEBUFFER, pf); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, past, 0, head); tri();
    use(rest); put(1, gl.TEXTURE_2D, bg[bn].t); gl.uniform1i(rest.u.B, 1); gl.uniform2f(rest.u.by, off[0] - boff[0], off[1] - boff[1]); gl.uniform1f(rest.u.cut, anew ? 1 : 0); gl.bindFramebuffer(gl.FRAMEBUFFER, bg[1 - bn].f); tri(); bn = 1 - bn; boff = [...off]; };
  const learn = (data, n) => { put(4, gl.TEXTURE_3D, lut); gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, n, n, n, 0, gl.RED, gl.UNSIGNED_BYTE, data); };
  const crop = (W, H) => { const a = W / H, v = vw / vh; return a > v ? [1, v / a] : [a / v, 1]; };
  const rgb = c => [1, 3, 5].map(i => (parseInt(c.slice(i, i + 2), 16) / 255) );
  const flat = (S, W, H, target = null, cutout = 0) => { use(show); const u = show.u, f = (k, v) => gl.uniform1f(u[k], v); put(1, gl.TEXTURE_2D, bg[bn].t); gl.uniform1i(u.B, 1); put(2, gl.TEXTURE_2D, strip); gl.uniform1i(u.strip, 2); put(3, gl.TEXTURE_2D_ARRAY, past); gl.uniform1i(u.past, 3); put(4, gl.TEXTURE_3D, lut); gl.uniform1i(u.seen, 4);
    for (let i = 0; i < LAY; i++) { at[i * 2] = off[0] - lo[i][0]; at[i * 2 + 1] = off[1] - lo[i][1]; } gl.uniform2fv(u['at[0]'], at); gl.uniform2f(u.out_, W, H); gl.uniform2f(u.crop, ...crop(W, H)); gl.uniform2f(u.edge, ...S.edge); gl.uniform3f(u.core, ...S.core); gl.uniform3f(u.prey, ...S.prey); const [a, b] = S.ink || [];
    gl.uniform3f(u.c1, ...rgb(a || '#ffffff')); gl.uniform3f(u.c2, ...rgb(b || '#ffffff')); f('own', a ? 0 : 1); f('aspect', vw / vh); f('head', head); f('held', held); f('age', age); f('bred', S.bred); f('layer', S.layer); f('being', S.being === 5 ? 0 : S.being); f('fall', fall); f('near', Math.max(0, Math.log2(Math.max(vw, vh) / 640))); f('wide', 1.6 / 640); f('flip', target ? 0 : 1); f('mirror', S.mirror ? 1 : 0); f('plain', S.plain); f('cutout', cutout);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target); gl.viewport(0, 0, W, H); tri(); };
  // 堆：它没有“在哪里”，只有“有多少”。世界碎成一粒粒，少见的在中心，多的一圈圈围在外面
  let N = 0, gx = 0, gy = 0, spot, goal, buf, keys, order, still = -1;
  const heap = (S, dt) => { const src = S.grid; if (!src) return; const n = src.w * src.h; if (n !== N || gx !== src.w) { N = n; gx = src.w; gy = src.h; spot = new Float32Array(N * 2); goal = new Float32Array(N * 2); buf = new Float32Array(N * 5); keys = new Float32Array(N); order = Array.from({ length: N }, (_, i) => i); for (let i = 0; i < N; i++) { spot[i * 2] = ((i % gx) + 0.5) / gx - 0.5; spot[i * 2 + 1] = ((((i / gx) | 0) + 0.5) / gy - 0.5) * (gy / gx); } still = -1; }
    if (still < 0 || (still -= dt) < 0) { still = 0.22; const d = src.data, B = 78, count = new Float32Array(B), bin = new Uint8Array(N); for (let i = 0; i < N; i++) { const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2], hi = Math.max(r, g, b), lo = Math.min(r, g, b), c = hi - lo; let k; if (c < 26) k = 72 + Math.min(5, ((hi / 256) * 6) | 0); else { const t = hi === r ? ((g - b) / c + 6) % 6 : hi === g ? (b - r) / c + 2 : (r - g) / c + 4; k = Math.min(23, (t * 4) | 0) * 3 + Math.min(2, ((hi / 256) * 4) | 0); } bin[i] = k; count[k]++; keys[i] = ((i * 0.7548777) % 1) * 900; }
      const rank = Array.from(count, (c, i) => [c, i]).sort((a, b) => a[0] - b[0]), place = []; rank.forEach(([, i], j) => (place[i] = j)); for (let i = 0; i < N; i++) keys[i] += place[bin[i]] * 1000; order.sort((a, b) => keys[a] - keys[b]); for (let j = 0; j < N; j++) { const i = order[j], a = i * 3.5804121, q = Math.sqrt((j + 0.5) / N) * 0.5; goal[i * 2] = Math.cos(a) * q; goal[i * 2 + 1] = Math.sin(a) * q; } }
    for (let i = 0; i < N; i++) { const k = 1 - Math.exp(-dt * (0.7 + ((i * 0.618) % 1) * 1.5)), x = spot[i * 2], y = spot[i * 2 + 1], dx = goal[i * 2] - x, dy = goal[i * 2 + 1] - y; spot[i * 2] = x + (dx - dy * 0.55) * k; spot[i * 2 + 1] = y + (dy + dx * 0.55) * k; } };
  const pile = (S, W, H, target, cutout) => { const k = Math.min(1, 900 / Math.max(vw, vh)), a = Math.round(vw * k), b = Math.round(vh * k); if (!px || a !== pw || b !== ph) { if (px) gl.deleteTexture(px); px = tex(gl.LINEAR, gl.CLAMP_TO_EDGE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, a, b, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); pw = a; ph = b; } gl.bindFramebuffer(gl.FRAMEBUFFER, pf2); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, px, 0); flat({ ...S, mirror: false }, a, b, pf2, 1);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target); gl.viewport(0, 0, W, H); gl.clearColor(...(S.layer === 1 && !S.raw ? [0.035, 0.037, 0.045] : [0.914, 0.914, 0.914]), cutout ? 0 : 1); gl.clear(gl.COLOR_BUFFER_BIT); if (!N) return; const R = Math.min(W, H) * 0.96, big = Math.max(1, Math.max(W, H) / R * 0.82); for (let i = 0; i < N; i++) { const o = i * 5, x = spot[i * 2] * (W > H ? big : 1), y = spot[i * 2 + 1] * (H > W ? big : 1); buf[o] = W / 2 + x * R; buf[o + 1] = H / 2 + y * R; buf[o + 2] = ((i % gx) + 0.5) / gx; buf[o + 3] = (((i / gx) | 0) + 0.5) / gy; buf[o + 4] = 0.75 + ((i * 0.377) % 1) * 0.65; }
    gl.useProgram(crumb.p); gl.bindBuffer(gl.ARRAY_BUFFER, cb); gl.bufferData(gl.ARRAY_BUFFER, buf, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 20, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 20, 16); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, px); gl.uniform1i(crumb.u.pic, 0); gl.uniform2f(crumb.u.out_, W, H); gl.uniform1f(crumb.u.flip, target ? 0 : 1); gl.uniform1f(crumb.u.dot_, R / Math.sqrt(N) * 1.5 * Math.sqrt(big)); gl.uniform2f(crumb.u.bit, 2.6 / gx, 2.6 / gy); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.POINTS, 0, N); gl.disable(gl.BLEND); gl.disableVertexAttribArray(0); gl.disableVertexAttribArray(1); };
  const draw = (S, W, H, target = null, cutout = 0) => { if (!vw) return; if (S.being === 5 && S.plain < 0.5) pile(S, W, H, target, cutout); else flat(S, W, H, target, cutout); };
  const shot = (S, W, H, cutout) => { // 按原来的清晰度重画一遍
    const c = crop(W, H), k = Math.min(3, Math.max(1, (vw * c[0]) / W)), a = Math.round(W * k), b = Math.round(H * k), t = tex(gl.LINEAR, gl.CLAMP_TO_EDGE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, a, b, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); draw(S, a, b, f, cutout ? 1 : 0);
    const d = new Uint8ClampedArray(a * b * 4); gl.readPixels(0, 0, a, b, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(d.buffer)); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); gl.deleteTexture(t); const o = document.createElement('canvas'); o.width = a; o.height = b; o.getContext('2d').putImageData(new ImageData(d, a, b), 0, 0); return o; };
  return { heap, feed, learn, draw, shot, shrink: () => (vw = vh = 0), wipe: () => { fresh = true; warm = 0.5; }, get ready() { return !!vw; }, gl };
};

// 把“稳住画面、找最少见的东西”（steady.js）和“画”接在一起
const Engine = canvas => {
  const eye = Sense(canvas); if (!eye) return null; const steady = Steady(), touch = matchMedia('(pointer:coarse)').matches; let side = touch ? 480 : 560, core = [0.5, 0.5, 0], wait = 0, L = null, odd = 0, gap = 0, rough = 0;
  const extra = S => ({ ...S, edge: steady.edge, prey: steady.prey, bred: steady.bred, core, plain: S.plain ? 1 : 0, grid: steady.grid });
  return { rich: true,
    feed(src, dt, S) {
      gap += dt; const need = S.layer || S.being === 3; if (!L || need || S.being === 5 || ++odd % 3 === 0) { if (!L || !(rough && need && ++odd % 2)) { L = steady.look(src, gap); wait += gap; gap = 0; } } // 用不到的时候少算
      if (wait > 0.12 && (S.being === 2 || S.being === 4 || L.cut)) { steady.learn(wait, L.cut); eye.learn(steady.tex, steady.N); wait = 0; } eye.feed(src, dt, L, side); L = { ...L, cut: false };
      const k = 1 - Math.exp(-dt * 2.2); core[0] += (steady.prey[0] - core[0]) * k; core[1] += (steady.prey[1] - core[1]) * k; if (S.being === 5) eye.heap(extra(S), dt); },
    draw(S, w, h) { eye.draw(extra(S), w, h); }, shot(S, w, h, clear) { return eye.shot(extra(S), w, h, clear); },
    source(own) { steady.source(own); eye.wipe(); core = [0.5, 0.5, 0]; L = null; }, wipe() { eye.wipe(); }, forget() { steady.forget(); eye.wipe(); }, shrink() { rough = 1; if (side > 260) { side = Math.round(side * 0.72); eye.shrink(); } }, get ready() { return eye.ready; } };
};
