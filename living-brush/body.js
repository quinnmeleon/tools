// 身体：原画是一张贴图，从来不被改掉。显卡上另有一张“变形图”记着每一点被挪到哪里、烂到什么程度，它会自己慢慢归零，所以原画总会回来。
const Body = canvas => {
  const g = canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true });
  if (!g || !g.getExtension('EXT_color_buffer_float')) return null;
  g.getExtension('OES_texture_float_linear');
  const AG = 14, PA = 10, HEAD = '#version 300 es\nprecision highp float;precision highp int;\n';
  const VS = HEAD + 'out vec2 u;void main(){u=vec2(gl_VertexID&1,gl_VertexID>>1);gl_Position=vec4(u*2.-1.,0,1);}';
  // field: xy = 去原画哪里取颜色，z = 正在烂，w = 烂过还没长好
  const SIM = HEAD + `in vec2 u;out vec4 o;uniform sampler2D field,ink,grain;uniform vec2 R,G;uniform float dt,back;uniform vec4 A[${AG}],B[${AG}];uniform vec4 seed;
void main(){
  vec2 p=u*R,v=vec2(0);
  for(int i=0;i<${AG};i++){ if(A[i].z<=0.) continue; vec2 d=p-A[i].xy;float k=dot(d,d)/(A[i].z*A[i].z);if(k>1.) continue;k=(1.-k)*(1.-k);
    float g=1.-dot(d,d)/(A[i].z*A[i].z),x=(B[i].x*d.y-B[i].y*d.x)*4.*g/(A[i].z*A[i].z);
    v+=k*(B[i].xy+B[i].z*vec2(-d.y,d.x))+x*vec2(-d.y,d.x); }
  vec4 f=texture(field,(p-v*dt)/R);
  vec2 D=f.xy-v*dt;
  vec2 e=1./G;vec4 n=texture(field,u+vec2(e.x,0)),s=texture(field,u-vec2(e.x,0)),a=texture(field,u+vec2(0,e.y)),b=texture(field,u-vec2(0,e.y));
  D+=((n+s+a+b).xy*.25-texture(field,u).xy)*.16;
  D*=1.-back*dt;
  float m=clamp((1.-textureLod(ink,(p+D)/R,3.).g)*2.4+(1.-textureLod(ink,(p+D)/R,5.).g)*1.2,0.,1.);
  vec2 e2=e*2.;float lap=(texture(field,u+vec2(e2.x,0)).z+texture(field,u-vec2(e2.x,0)).z+texture(field,u+vec2(0,e2.y)).z+texture(field,u-vec2(0,e2.y)).z)*.25-f.z;
  float r=f.z,w=f.w,q=dt*.32,no=texture(grain,p*.0041).b;
  r+=lap*q*13.*m+q*24.*r*(1.-r)*(r-(w+.03+.22*(1.-m)+.09*smoothstep(.45,.62,no))/.76);
  w+=q*(r-w)*(r>w?1.:.62);
  if(seed.z>0.) r=max(r,smoothstep(seed.z,seed.z*.4,length(p-seed.xy)));
  o=vec4(D,clamp(r,0.,1.),clamp(w,0.,1.)); }`;
  const OUT = HEAD + `in vec2 u;out vec4 o;uniform sampler2D field,ink,grain;uniform vec2 R;uniform float T,calm;uniform vec3 M,coat[3];uniform vec4 box,fold;uniform vec4 V[8];uniform vec2 S0,box2;uniform vec4 P[${PA}],Q[${PA}];
vec3 skin(vec2 p){ float n=texture(grain,p*.0013+vec2(T*.0012,0)).b,m=texture(grain,p*.0029-vec2(0,T*.0014)).b;
  return mix(mix(coat[0],coat[1],smoothstep(.36,.64,n)),coat[2],smoothstep(.46,.7,m)); }
// 对折和开花：先把纸折起来，再看画。fold = 模式、折线、缩放、转角
vec2 crease(vec2 p){ if(fold.x<.5) return p;
  if(fold.x<1.5) return vec2(fold.y-abs(p.x-R.x*.5)*fold.z,S0.y+(p.y-S0.x)*fold.z);
  vec2 d=p-vec2(R.x*.5,S0.x);float n=3.14159265/fold.y,a=mod(atan(d.y,d.x)+1.5707963,2.*n);a=abs(a-n)+fold.w;return vec2(box2.x,box2.y)+length(d)*fold.z*vec2(cos(a),sin(a)); }
vec3 at(vec2 q){ if(box.z>0.) q=clamp(q,box.xy+1.,box.zw-1.);vec2 s=q/R; if(s.x<0.||s.y<0.||s.x>1.||s.y>1.) return vec3(1); return textureLod(ink,s,max(0.,log2(max(1.,fold.z)))).rgb; }
// 细胞分裂：P = 中心、细胞半径、分开多远（以半径计）；Q = 方向。整片是连着的一张皮：先拉长，再收腰，外面的笔触流进腰里，最后成两个。
vec2 divide(vec2 q,vec4 c,vec2 ax){
  float h=c.w;vec2 l=(q-c.xy)/c.z;l=vec2(dot(l,ax),dot(l,vec2(-ax.y,ax.x)));
  float U=max(2.7,h*2.1+.9),k=dot(l,l)/(U*U);if(k>=1.) return q;
  float f=(1.-k)*(1.-k),w=mix(.8,.2,smoothstep(0.,.9,h));
  float m=1.3*smoothstep(.35,1.15,h)*exp(-l.x*l.x/(.05+.16*h*h))*f; // 腰：两边的东西合拢过来
  float s=l.x/sqrt(l.x*l.x+w*w);
  l.x-=h*s*f*(1.+.35*k);l.y*=sqrt(1.+m*m/(l.y*l.y+.012));
  return c.xy+(l.x*ax+l.y*vec2(-ax.y,ax.x))*c.z; }
void main(){
  vec2 scr=vec2(u.x,1.-u.y)*R,p=crease(scr);
  float disc=1.;if(fold.x>1.5){ if(box.z>0.){ disc=smoothstep(S0.y,S0.y-1.5,length(scr-vec2(R.x*.5,S0.x))); vec2 b=box.zw-box.xy-4.;p=box.xy+2.+b-abs(mod(p-box.xy-2.,2.*b)-b); } }
  vec4 f=texture(field,p/R);
  float out0=box.z>0.&&fold.x>.5&&(p.x<box.x||p.y<box.y||p.x>box.z||p.y>box.w)?1.:0.;
  vec2 br=vec2(sin(p.y*.0085+T*.33)+.5*sin(p.y*.017-T*.21+2.),.7*sin(p.x*.0075-T*.27)+.4*sin(p.x*.015+T*.19))*3.6*calm; // 整幅一起慢慢晃，像水草
  vec2 d=p-M.xy;br+=vec2(-d.y,d.x)*M.z*.16*exp(-dot(d,d)/9000.);
  // 眼睛和漩涡来回转
  vec2 tw=vec2(0);for(int i=0;i<8;i++){ if(V[i].z<=0.) continue;vec2 l=p-V[i].xy;float k=dot(l,l)/(V[i].z*V[i].z);if(k>=1.) continue;float a=V[i].w*(1.-k)*(1.-k),c=cos(a),s=sin(a);tw+=vec2(c*l.x+s*l.y,-s*l.x+c*l.y)-l; }
  // 照片和满幅的画：画框不动，只有里面动
  float pin=1.;if(box.z>0.){ vec2 e=min(p-box.xy,box.zw-p);float m=min(e.x,e.y);pin=m<=0.?0.:smoothstep(0.,1.,m/min(110.,(box.z-box.x)*.16)); if(m<=0.) f=vec4(0); }
  vec2 g0=p+tw*step(P[0].w,0.);for(int i=${PA}-1;i>=0;i--) if(P[i].w>0.) g0=divide(g0,P[i],Q[i].xy); // 后分的先算，分出来的还能再分
  if(P[0].w>0.) f=texture(field,mix(p,g0,pin)/R);
  vec2 q=mix(p,g0,pin)+(f.xy+br)*pin;
  float n1=texture(grain,p*.0058).b*.55+texture(grain,p*.019).g*.45;n1=clamp((n1-.25)*2.,0.,1.);
  float run=max(f.z*.35,f.w);
  q.y-=pin*run*run*(4.+20.*texture(grain,vec2(q.x*.006,q.y*.0008)).b); // 往下淌
  vec3 c=out0>.5||disc<=0.?vec3(1):box.z>0.&&(p.x<box.x||p.y<box.y||p.x>box.z||p.y>box.w)?vec3(1):at(q);
  // 腐烂：墨先化开，晕成一片灰紫灰绿，再淡下去；边缘是软的
  float bad=smoothstep(.06,.62,max(f.z,f.w*1.25)*(.5+.85*n1)),lost=smoothstep(n1*.7-.05,n1*.7+.55,f.w),dark=1.-dot(c,vec3(.3,.59,.11));
  if(bad>.002){
    vec2 s=q/R;vec3 soft=textureLod(ink,s,3.2).rgb*.55+textureLod(ink,s,4.6).rgb*.45;float sd=1.-dot(soft,vec3(.3,.59,.11));
    vec3 k=skin(p);float spot=smoothstep(.56,.74,texture(grain,p*.013).g);
    if(box.z>0.){ float lum=1.-mix(dark,sd,.55);c=mix(c,mix(vec3(lum),k*(.35+1.25*lum),.7)+.05,bad*(.55+.3*lost)); }
    else { float body=mix(dark,max(dark*.86,sd*.5),bad)*(1.-.55*lost);
      vec3 stain=1.-body*(1.-k)*1.12-sd*(1.-k)*.22*(1.-lost*.5);
      c=mix(c,stain-spot*sd*.1,bad); }
  }
  c=mix(vec3(1),c,disc);
  float gr=texture(grain,scr*.0085).r;
  o=vec4(c*(vec3(.914)+(gr-.5)*.014),1); }`;
  const prog = f => {
    const p = g.createProgram();
    for (const [t, s] of [[g.VERTEX_SHADER, VS], [g.FRAGMENT_SHADER, f]]) { const h = g.createShader(t); g.shaderSource(h, s); g.compileShader(h); if (!g.getShaderParameter(h, g.COMPILE_STATUS)) throw Error(g.getShaderInfoLog(h)); g.attachShader(p, h); }
    g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw Error(g.getProgramInfoLog(p));
    const u = {}; for (let i = 0; i < g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i++) { const n = g.getActiveUniform(p, i).name; u[n.replace('[0]', '')] = g.getUniformLocation(p, n); }
    g.useProgram(p); for (const [n, k] of [['field', 0], ['ink', 1], ['grain', 2]]) if (u[n]) g.uniform1i(u[n], k);
    return { p, u };
  };
  const sim = prog(SIM), out = prog(OUT);
  g.bindVertexArray(g.createVertexArray());
  const tex = (unit, wrap, min = g.LINEAR) => { const t = g.createTexture(); g.activeTexture(g.TEXTURE0 + unit); g.bindTexture(g.TEXTURE_2D, t); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, wrap); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, wrap); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, min); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR); return t; };
  { // 噪声：r 纸纹，g 中等，b 大块
    const n = 256, px = new Uint8Array(n * n * 4), layer = (ch, sizes) => {
      const v = new Float32Array(n * n);
      for (const [c, amp] of sizes) { const m = Float32Array.from({ length: c * c }, Math.random), q = (i, j) => m[(j % c) * c + (i % c)];
        for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const X = x * c / n, Y = y * c / n, i = X | 0, j = Y | 0, u = X - i, w = Y - j, a = u * u * (3 - 2 * u), b = w * w * (3 - 2 * w);
          v[y * n + x] += amp * ((q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b); } }
      v.forEach((k, i) => (px[i * 4 + ch] = 255 * k)); };
    layer(0, [[128, 0.6], [256, 0.4]]); layer(1, [[24, 0.45], [64, 0.35], [128, 0.2]]); layer(2, [[5, 0.6], [12, 0.28], [32, 0.12]]);
    tex(2, g.REPEAT, g.LINEAR_MIPMAP_LINEAR); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, n, n, 0, g.RGBA, g.UNSIGNED_BYTE, px); g.generateMipmap(g.TEXTURE_2D);
  }
  const ink = tex(1, g.CLAMP_TO_EDGE, g.LINEAR_MIPMAP_LINEAR), F = [0, 1].map(() => ({ t: tex(0, g.CLAMP_TO_EDGE), f: g.createFramebuffer() }));
  let W = 1, H = 1, gw = 1, gh = 1, k = 0;
  const COATS = [['#64796f', '#6d6480', '#566c79'], ['#6b6078', '#5c746f', '#80696f'], ['#55696f', '#75667f', '#6e7462'], ['#5d6880', '#697b72', '#7a6673']].map(c => c.flatMap(h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16) / 255)));
  let coat = COATS[0].slice(), next = 0;
  const clear = () => { g.clearColor(0, 0, 0, 0); for (const b of F) { g.bindFramebuffer(g.FRAMEBUFFER, b.f); g.clear(g.COLOR_BUFFER_BIT); } };
  const a4 = Array.from({ length: 6 }, () => new Float32Array(56));
  return {
    AG, PA, clear,
    size(w, h, D) {
      W = w; H = h; canvas.width = Math.round(w * D); canvas.height = Math.round(h * D); const s = Math.max(2, Math.max(w, h) / 640); gw = Math.ceil(w / s); gh = Math.ceil(h / s);
      for (const b of F) { g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, b.t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA16F, gw, gh, 0, g.RGBA, g.HALF_FLOAT, null); g.bindFramebuffer(g.FRAMEBUFFER, b.f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, b.t, 0); }
      clear();
    },
    ink(stage) { g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, ink); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, stage); g.generateMipmap(g.TEXTURE_2D); },
    where(x, y) { // 屏幕上这一点，现在露出来的是原画的哪一点
      const v = new Float32Array(4); g.bindFramebuffer(g.FRAMEBUFFER, F[k].f); g.readPixels(Math.min(gw - 1, Math.max(0, (x / W * gw) | 0)), Math.min(gh - 1, Math.max(0, (y / H * gh) | 0)), 1, 1, g.RGBA, g.FLOAT, v); return [x + v[0], y + v[1]];
    },
    /** 变形图存成一份能带走的：位移乘 16，烂的程度乘 32767。 */
    pack() { const v = new Float32Array(gw * gh * 4), o = new Int16Array(gw * gh * 4); g.bindFramebuffer(g.FRAMEBUFFER, F[k].f); g.readPixels(0, 0, gw, gh, g.RGBA, g.FLOAT, v); if (g.isContextLost()) return null; for (let i = 0; i < v.length; i++) o[i] = i % 4 < 2 ? Math.max(-32767, Math.min(32767, v[i] * 16)) : v[i] * 32767; return { o, gw, gh, W, H }; },
    /** 放回来。窗口大小变过时，map 说新的一点对应旧的哪一点，s 是放大多少。 */
    load(f, map = (x, y) => [x, y], s = 1) { const v = new Float32Array(gw * gh * 4); for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const [x, y] = map(((i + 0.5) / gw) * W, ((j + 0.5) / gh) * H), a = Math.floor((x / f.W) * f.gw), b = Math.floor((y / f.H) * f.gh); if (a < 0 || b < 0 || a >= f.gw || b >= f.gh) continue; const p = (b * f.gw + a) * 4, q = (j * gw + i) * 4; v[q] = (f.o[p] / 16) * s; v[q + 1] = (f.o[p + 1] / 16) * s; v[q + 2] = f.o[p + 2] / 32767; v[q + 3] = f.o[p + 3] / 32767; }
      g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, F[k].t); g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, gw, gh, g.RGBA, g.FLOAT, v); },
    turn() { next = (next + 1) % COATS.length; },
    step(dt, agents, seed, back) {
      const [A, B] = a4; A.fill(0);
      agents.slice(0, AG).forEach((a, i) => { A.set([a.x, a.y, a.r, 0], i * 4); B.set([a.vx || 0, a.vy || 0, a.spin || 0, a.swell || 0], i * 4); });
      g.useProgram(sim.p); g.uniform2f(sim.u.R, W, H); g.uniform2f(sim.u.G, gw, gh); g.uniform1f(sim.u.dt, dt); g.uniform1f(sim.u.back, back);
      g.uniform4fv(sim.u.A, A.subarray(0, AG * 4)); g.uniform4fv(sim.u.B, B.subarray(0, AG * 4)); g.uniform4f(sim.u.seed, ...(seed || [0, 0, 0, 0]));
      g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, F[k].t); k ^= 1;
      g.bindFramebuffer(g.FRAMEBUFFER, F[k].f); g.viewport(0, 0, gw, gh); g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
    },
    draw(t, mouse, buds, calm, box, spins, fold) {
      coat = coat.map((c, i) => c + (COATS[next][i] - c) * 0.02);
      const P = a4[2], Q = a4[3]; P.fill(0);
      buds.slice(0, PA).forEach((b, i) => { P.set([b.x, b.y, b.r, b.h], i * 4); Q.set([Math.cos(b.a), Math.sin(b.a), 0, 0], i * 4); });
      g.useProgram(out.p); g.uniform2f(out.u.R, W, H); g.uniform1f(out.u.T, t); g.uniform1f(out.u.calm, calm); { const v = a4[4]; v.fill(0); spins.slice(0, 8).forEach((e, i) => v.set([e.x, e.y, e.R, e.w], i * 4)); g.uniform4fv(out.u.V, v.subarray(0, 32)); }
      g.uniform4f(out.u.fold, fold.mode, fold.a, fold.z, fold.w); g.uniform2f(out.u.S0, fold.cy, fold.mode === 2 ? fold.R : fold.sy); g.uniform2f(out.u.box2, fold.sx, fold.sy);
      g.uniform4f(out.u.box, ...(box || [0, 0, 0, 0])); g.uniform3f(out.u.M, ...mouse); g.uniform3fv(out.u.coat, coat);
      g.uniform4fv(out.u.P, P.subarray(0, PA * 4)); g.uniform4fv(out.u.Q, Q.subarray(0, PA * 4));
      g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, F[k].t);
      g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, canvas.width, canvas.height); g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
    },
  };
};
