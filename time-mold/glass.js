// 显卡上的画面。过去的画面一张张叠在一摞纹理里：前 RING 张轮着用，后面是霉自己留下的，不会被冲掉。
const Glass = canvas => {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' }); if (!gl) return null;
  const RING = 72, ONE = 6, LOOP = 8, LOOPS = 3, ALL = RING + ONE + LOOP * LOOPS;
  const vs = `#version 300 es
  out vec2 uv; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); uv=p; gl_Position=vec4(p*2.-1.,0,1); }`;
  const copy = `#version 300 es
  precision highp float; in vec2 uv; out vec4 o; uniform sampler2D v; uniform vec2 flip; void main(){ o=vec4(texture(v,vec2(flip.x>0.?1.-uv.x:uv.x,uv.y)).rgb,1); }`;
  const move = `#version 300 es
  precision highp float; precision highp sampler2DArray; in vec2 uv; out vec4 o; uniform sampler2DArray s; uniform float layer; uniform vec2 k; void main(){ o=vec4(texture(s,vec3((uv-.5)*k+.5,layer)).rgb,1); }`;
  const main = `#version 300 es
  precision highp float; precision highp sampler2DArray; in vec2 uv; out vec4 o;
  uniform sampler2D v, cells; uniform sampler2DArray past; uniform vec4 A[16], B[16], C[16]; uniform vec2 grid, flip; uniform float head, first, deep, tint, size, alone;
  const float R=${RING}.;
  float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
  vec3 live(vec2 p){ return texture(v,vec2(flip.x>0.?1.-p.x:p.x,p.y)).rgb; }
  vec3 back(vec2 p,float d){ float t=max(head-max(d,1.),first),f=fract(t); t=floor(t); return mix(texture(past,vec3(p,mod(t,R))).rgb,texture(past,vec3(p,mod(min(t+1.,floor(head)),R))).rgb,f); }
  float fold(float x,float m){ x=mod(x,2.*m); return x>m?2.*m-x:x; }
  float fbm(vec2 p){ return n(p)*.55+n(p*2.1+9.)*.3+n(p*4.3+31.)*.15; }
  // 颜色：苔、孔雀蓝、紫、灰。只染亮处以外的地方，原来的画面一直看得见
const vec3 T[4]=vec3[4](vec3(.42,.74,.72),vec3(.47,.57,.84),vec3(.68,.53,.82),vec3(.55,.70,.55)); // 不用肉色和米色，那样会像皮肤
  vec3 hue(float x){ x=fract(x)*4.; int i=int(x); float f=fract(x); return mix(T[i],T[(i+1)%4],f*f*(3.-2.*f)); }
  vec4 at4(ivec2 q){ return texelFetch(cells,clamp(q,ivec2(0),ivec2(grid)-1),0); }
  // 某一点：厚薄、年纪、是谁
  vec3 look(vec2 p,vec2 wob){ vec2 q=p-.5,b=floor(q),f=q-b; f=f*f*(3.-2.*f); float m=0.,a=0.; for(int i=0;i<4;i++){ vec4 c=at4(ivec2(b)+ivec2(i&1,i>>1)); float w=((i&1)>0?f.x:1.-f.x)*((i>>1)>0?f.y:1.-f.y); m+=w*c.r; a+=w*c.r*(c.g*65280.+c.a*255.); } vec2 z=p+wob-.5,y=floor(z),e=z-y; float id=0.,top=0.; vec4 g=vec4((1.-e.x)*(1.-e.y),e.x*(1.-e.y),(1.-e.x)*e.y,e.x*e.y); float o[4]; for(int i=0;i<4;i++) o[i]=at4(ivec2(y)+ivec2(i&1,i>>1)).b; for(int i=0;i<4;i++){ float w=0.; for(int j=0;j<4;j++) if(o[j]==o[i]) w+=g[j]; if(o[i]>0.&&w>top){top=w;id=o[i];} } if(id==0.) id=at4(ivec2(floor(p))).b; return vec3(m,a/max(m,1e-4)/1092.,id*255.); }
  float band(float x,float e){ float w=fwidth(x)*.8+1e-4; return smoothstep(e-w,e+w,x); }
  void main(){
    vec2 at=vec2(uv.x,1.-uv.y); vec3 now=live(at); vec2 P=at*grid; vec3 c=look(P,(vec2(n(P*.16),n(P*.16+40.))-.5)*7.+(vec2(n(P*.5),n(P*.5+40.))-.5)*1.6);
    float M=c.x, rel=c.y; int id=int(c.z+.5); vec4 a=A[id],b=B[id],s=C[id]; vec2 d=at-s.xy; d.x*=grid.x/grid.y; float r=length(d), an=atan(d.y,d.x);
    float slow=fbm(P*.045+s.w), cover=0., dl=0., ink=0., ph=0., glow=0., fur=0.; int k=int(s.z+.5); // ink 是花纹自己的暗处，dl 是这一道比旁边早多少
    if(k==0){ // 菌褶：一片一片，越往外分得越多
      float z=an+(slow-.5)*1.1+.35*sin(r*9.+s.w), oct=max(0.,floor(log2(r*9.+1.))), nn=floor(18./size+.5)*exp2(oct), nx=fract(log2(r*9.+1.)); float g=z*nn/6.2832, w1=abs(fract(g)-.5)*2., w2=abs(fract(g*2.)-.5)*2., w=mix(w1,min(w1,1.)*0.+w2,smoothstep(.55,1.,nx));
      float th=mix(.96,.10,smoothstep(.10,.62,M)); cover=smoothstep(th-.10-fwidth(g)*1.2,th+.10+fwidth(g)*1.2,1.-w)*smoothstep(.05,.16,M); cover=1.-(1.-cover)*(1.-smoothstep(.55,.95,M)*.55); dl=w*5.+h(vec2(floor(g),oct))*9.; ink=pow(w,3.)*.5; ph=r*3.+w*.25; }
    else if(k==1){ // 年轮：玛瑙那样的圈，每一圈是另一个时刻
      float z=(rel*.40+r*5.+(slow-.5)*2.6)/size+(n(P*.11+s.w)-.5)*.5, f=fract(z), l=floor(z), wide=h(vec2(l,s.w)), w=fwidth(z)*1.2+.03; cover=smoothstep(.16,.34,M+(n(P*.10)-.5)*.14); float gap=smoothstep(0.,.5,min(f,1.-f)); dl=l*3.5*size+wide*7.; cover*=mix(1.,1.-smoothstep(.0,w,f)*(1.-smoothstep(1.-w,1.,f))*.82,step(.66,wide)); ink=(1.-smoothstep(0.,.34,f))*.30+.05*sin(z*40.); ph=l*.13+f*.10; }
    else if(k==2){ // 云芝：一层压一层的扇边
      float l0=(rel*.26+r*4.+(slow-.5)*2.)/size; float big=an*floor(4./size+1.5)*.5+(slow-.5)*4./size, sm=smoothstep(.0,.16,r); float lob=sm*(.42*abs(sin(big+s.w))+.14*abs(sin(an*floor(12./size+1.)*.5+slow*6./size))); float z=l0+lob, f=fract(z), l=floor(z); cover=smoothstep(.18,.30,M+lob*.12); dl=l*6.*size; ink=smoothstep(.55,1.,f)*.42+.06*sin(f*30.); ph=l*.21+f*.45; }
    else if(k==3){ // 迷宫：斑纹鱼皮那样弯弯绕绕，缝里一直是现在
      vec2 q=P*.88/size+(vec2(n(P*.07/size+s.w),n(P*.07/size+50.))-.5)*20.; float f=0.; for(int i=0;i<7;i++){ float t=float(i)*.8976+s.w; f+=cos(dot(q,vec2(cos(t),sin(t)))+float(i*i)*2.4+s.w*3.); } f=f/3.6; float e=mix(1.4,-.34,smoothstep(.06,.55,M)), w=fwidth(f)+.09; cover=smoothstep(e-w,e+w,f); dl=(f+1.)*5.; ink=(1.-smoothstep(e,e+.55,f))*.42; ph=f*.18+slow*.8; }
    else if(k==4){ // 细胞：一格一格，每格停在自己的时刻
      vec2 q=P*.115/size+(vec2(n(P*.2/size),n(P*.2/size+9.))-.5)*.35, g=floor(q); float d1=9.,d2=9.; vec2 who=g; for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 o=g+vec2(x,y); vec2 z=o+.5+.42*sin(6.28*vec2(h(o+s.w),h(o+s.w+77.))+b.w*.03); float t=distance(q,z); if(t<d1){d2=d1;d1=t;who=o;}else if(t<d2)d2=t; }
      float e=d2-d1, grow=smoothstep(.10,.72,M+(h(who)-.5)*.22), w=fwidth(e)+.03; float gap=mix(.95,.07,grow); cover=smoothstep(gap-w,gap+w,e)*step(.02,grow); dl=h(who+3.)*mix(8.,30.,smoothstep(.4,1.4,size)); ink=(1.-smoothstep(gap,gap+.30,e))*.45; ph=h(who+5.)*.5+e*.2; }
    else { // 霉：细细的孢子粉，一圈浓一圈淡，边上一层白绒
      float zone=.5+.5*sin((rel*.55+r*16.+(slow-.5)*5.)/sqrt(size)), dens=smoothstep(.12,.75,M)*(.40+.60*zone); vec2 q=P*.42/size; float dots=0., seed=0.;
      for(int o=0;o<2;o++){ vec2 u=q*(o==0?1.:2.1)+float(o)*17.+s.w, g=floor(u); for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 e=g+vec2(x,y); vec3 z=vec3(h(e),h(e+31.),h(e+73.)); float t=length(u-e-.5-(z.xy-.5)*.9), R=(.16+.42*z.z)*dens*1.25, w=length(fwidth(u))*.7+.04; float v=smoothstep(R+w,R-w,t)*step(.05,R); if(v>dots){dots=v;seed=z.z;} } }
      float down=smoothstep(.05,.28,M)*(1.-smoothstep(.34,.70,M)), hair=pow(1.-abs(2.*n(vec2(an*floor(30./size)/3.1416+slow*9./size,r*26./size))-1.),3.); cover=max(dots,smoothstep(.45,.95,M)*.42); dl=seed*7.+zone*5.; ink=dots*(.34+.42*seed); fur=1.; glow=down*(.34+.60*hair)*(.6+.4*n(P*2.)); ph=zone*.3+seed*.12; }
    if(id==0||M<.02||cover+glow<.002){ o=alone>.5?vec4(0):vec4(now,1); return; }
    vec2 p=at; vec3 q; float far=max(3.,deep*R); dl+=b.z; // b.z 是手拨过去的时间
    if(a.x<.5) q=back(p,1.+fold(a.y*far+dl+rel*a.w*.7,far-2.));
    else if(a.x<1.5) q=b.x<0.||abs(b.z)>.5?back(p,1.+fold(a.y*far+dl,far-2.)):mix(texture(past,vec3(p,b.x)).rgb,back(p,2.+dl),.0);
    else if(a.x<2.5) q=back(p,1.+fold(b.w*2.+dl+rel,far*.6));
    else if(a.x<3.5) q=b.x<0.?back(p,1.+fold(b.w*2.+dl,far*.3)):texture(past,vec3(p,b.x+floor(fold(b.w*.7+dl*.6,b.y-1.)+.5))).rgb;
    else if(a.x<5.5){ dl=fold(dl,far*.5); q=back(p,1.+dl*.4); for(int j=1;j<7;j++){ vec3 z=back(p,1.+dl*.4+float(j)*far*.13); q=a.x<4.5?min(q,z):max(q,z); } }
    else { float u=an/6.2832; q=back(p,1.+(far-3.)*abs(2.*fract(u+dl*.012+b.w*.004)-1.)); }
    float l=dot(q,vec3(.3,.59,.11)); vec3 t=hue(a.z*2.3+ph); t=mix(vec3(dot(t,vec3(.333))),t,.72); vec3 dyed=t*(.30+l*.95)+l*l*.22; // 深处有颜色，亮处还亮
    float rim=1.-smoothstep(.25,.85,M); q=mix(q,dyed,min(.9,tint*(.24+.34*rim+.75*fur))); q*=1.-ink*(.35+.65*tint)*smoothstep(.02,.22,l); q+=t*(ink*.85+.09)*(1.-smoothstep(.03,.30,l))*(.25+.75*tint); // 画面太暗时，花纹自己发一点光
    o=vec4(mix(mix(now,q,cover),mix(vec3(.86),t+.25,.35)*(.45+.6*l),glow),1); if(alone>.5) o=vec4(mix(q,mix(vec3(.86),t+.25,.35)*(.45+.6*l),glow/max(glow+cover,1e-3)),1.-(1.-cover)*(1.-glow));
  }`;
  const build = f => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, f]]) { const q = gl.createShader(t); gl.shaderSource(q, s); gl.compileShader(q); if (!gl.getShaderParameter(q, gl.COMPILE_STATUS) && !gl.isContextLost()) throw Error(gl.getShaderInfoLog(q)); gl.attachShader(p, q); } gl.linkProgram(p); const u = {}; return { p, u: n => (u[n] ??= gl.getUniformLocation(p, n)) }; };
  const pc = build(copy), pm = build(move), pz = build(main); gl.bindVertexArray(gl.createVertexArray());
  const flat = (filter = gl.LINEAR) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
  const video = flat(), cells = flat(gl.NEAREST), fb = gl.createFramebuffer(), rb = gl.createFramebuffer();
  let past = null, w = 0, h = 0, head = 0, first = 0, sized = '', flip = 0, one = 0, loop = 0;
  const go = (P, W, H) => { gl.useProgram(P.p); gl.viewport(0, 0, W, H); };
  const target = l => { gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, past, 0, l); };
  const size = (W, H) => { // 画面比例变了：旧的过去搬到新的里，裁掉多的
    if (W === w && H === h) return; const old = past, ow = w, oh = h; past = gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, past); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, W, H, ALL); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, v); w = W; h = H;
    if (old) { go(pm, w, h); gl.bindTexture(gl.TEXTURE_2D_ARRAY, old); gl.uniform1i(pm.u('s'), 1); const a = w / h / (ow / oh); gl.uniform2f(pm.u('k'), a < 1 ? a : 1, a > 1 ? 1 / a : 1); for (let l = 0; l < ALL; l++) { target(l); gl.uniform1f(pm.u('layer'), l); gl.drawArrays(gl.TRIANGLES, 0, 3); } gl.bindTexture(gl.TEXTURE_2D_ARRAY, past); gl.deleteTexture(old); } };
  const show = (el, mirror) => { flip = mirror ? 1 : 0; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, video); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, el); };
  const keep = () => { head++; go(pc, w, h); target(head % RING); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, video); gl.uniform1i(pc.u('v'), 0); gl.uniform2f(pc.u('flip'), flip, 0); gl.drawArrays(gl.TRIANGLES, 0, 3); if (!first) first = head; first = Math.max(first, head - RING + 2); };
  const clone = (from, to) => { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, rb); gl.framebufferTextureLayer(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, past, 0, from); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, past); gl.copyTexSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, to, 0, 0, w, h); };
  const pin = (c, list) => { // 有的霉要把自己那一刻留下来。位置不够，最早的就忘掉
    if (c.kind === 1) { const l = RING + (one++ % ONE); list.forEach(o => o.slot === l && (o.slot = -1)); clone(head % RING, l); c.slot = l; c.len = 1; c.pin = Date.now() + '-' + c.id; }
    if (c.kind === 3 && head - first >= LOOP) { const l = RING + ONE + (loop++ % LOOPS) * LOOP; list.forEach(o => o.slot === l && (o.slot = -1)); for (let i = 0; i < LOOP; i++) clone((head - LOOP + 1 + i) % RING, l + i); c.slot = l; c.len = LOOP; c.pin = Date.now() + '-' + c.id; } };
  const draw = (mold, part, deep, tint, fps, grain, still = 0, out = null) => {
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, cells); if (sized !== mold.W + 'x' + mold.H) { sized = mold.W + 'x' + mold.H; gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, mold.W, mold.H, 0, gl.RGBA, gl.UNSIGNED_BYTE, mold.pack()); } else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, mold.W, mold.H, gl.RGBA, gl.UNSIGNED_BYTE, mold.pack());
    const A = new Float32Array(64), B = new Float32Array(64), C = new Float32Array(64); for (const c of mold.list) { A.set([c.kind, c.a, c.tone, c.b * (0.8 + c.g.wild)], c.id * 4); B.set([c.slot, c.len, c.turn || 0, (mold.now - c.start) * fps], c.id * 4); C.set([c.x, c.y, c.skin, c.salt], c.id * 4); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, out ? out.fb : null); go(pz, out ? out.w : canvas.width, out ? out.h : canvas.height); gl.uniform1f(pz.u('alone'), out?.alone ? 1 : 0); const len = Math.max(1, head - first - 1), at = still % (len * 2), now = still ? first + (at > len ? len * 2 - at : at) : head + Math.min(0.99, part); // 照片没有过去，就让上一段视频的过去来回放 gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, video); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, past);
    gl.uniform1i(pz.u('v'), 0); gl.uniform1i(pz.u('past'), 1); gl.uniform1i(pz.u('cells'), 2); gl.uniform4fv(pz.u('A'), A); gl.uniform4fv(pz.u('B'), B); gl.uniform4fv(pz.u('C'), C); gl.uniform2f(pz.u('grid'), mold.W, mold.H); gl.uniform2f(pz.u('flip'), flip, 0);
    gl.uniform1f(pz.u('head'), now); gl.uniform1f(pz.u('first'), first); gl.uniform1f(pz.u('deep'), deep); gl.uniform1f(pz.u('tint'), tint); gl.uniform1f(pz.u('size'), grain); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  const shot = (side, alone, ...a) => { // 存图：另外画一张大的，不动屏幕上那张。alone 只要霉，背景透明
    const k = Math.min(side, gl.getParameter(gl.MAX_TEXTURE_SIZE)) / Math.max(canvas.width, canvas.height), W = Math.round(canvas.width * k), H = Math.round(canvas.height * k), f = gl.createFramebuffer(); gl.activeTexture(gl.TEXTURE3); const t = flat(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    draw(...a, { fb: f, w: W, h: H, alone }); const d = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); gl.deleteTexture(t);
    const c = document.createElement('canvas'), x = c.getContext('2d'), I = x.createImageData(c.width = W, c.height = H); for (let y = 0; y < H; y++) I.data.set(d.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4); x.putImageData(I, 0, 0); return c; };
  // —— 自动存用。grab 把几层读成一张竖着叠的图；sheet 把整圈过去缩一半拼成一张；load 放回来
  const read = (W, H) => { const c = document.createElement('canvas'), x = c.getContext('2d'), I = x.createImageData(c.width = W, c.height = H); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(I.data.buffer)); x.putImageData(I, 0, 0); return c; };
  const grab = (l, n) => { const o = document.createElement('canvas'), x = o.getContext('2d'); o.width = w; o.height = h * n; for (let i = 0; i < n; i++) { target(l + i); x.drawImage(read(w, h), 0, i * h); } gl.bindFramebuffer(gl.FRAMEBUFFER, null); return o; };
  let board = null; const COLS = 9, sheet = () => { const a = w >> 1, b = h >> 1, W = a * COLS, H = b * (RING / COLS); if (board?.key !== W + 'x' + H) { if (board) { gl.deleteTexture(board.t); gl.deleteFramebuffer(board.f); } gl.activeTexture(gl.TEXTURE3); board = { key: W + 'x' + H, t: flat(), f: gl.createFramebuffer() }; gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.bindFramebuffer(gl.FRAMEBUFFER, board.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, board.t, 0); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, board.f); gl.useProgram(pm.p); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, past); gl.uniform1i(pm.u('s'), 1); gl.uniform2f(pm.u('k'), 1, 1); for (let l = 0; l < RING; l++) { gl.viewport((l % COLS) * a, ((l / COLS) | 0) * b, a, b); gl.uniform1f(pm.u('layer'), l); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    const c = read(W, H); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return gl.isContextLost() ? null : c; };
  const load = (d, ring, pins) => { const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = w; c.height = h; const put = l => { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, past); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, l, w, h, 1, gl.RGBA, gl.UNSIGNED_BYTE, c); };
    if (ring) { const a = ring.width / COLS, b = ring.height / (RING / COLS); for (let l = 0; l < RING; l++) { x.drawImage(ring, (l % COLS) * a, ((l / COLS) | 0) * b, a, b, 0, 0, w, h); put(l); } } for (const { img, slot, len } of pins) for (let i = 0; i < len; i++) { x.drawImage(img, 0, (i * img.height) / len, img.width, img.height / len, 0, 0, w, h); put(slot + i); } ({ head, first, one, loop } = d); };
  return { grab, sheet, load, get state() { return { head, first, one, loop }; }, shot, gl, size, show, keep, pin, draw, RING, get head() { return head; } };
};
