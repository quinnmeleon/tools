// 四种感官共用一份记忆，所以随时换，记忆不会断。
const Sense = canvas => {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }); if (!gl) return null;
  const half = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
  const V = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}`;
  const UP = `#version 300 es
precision highp float;
uniform sampler2D cam,B,G,F,M;uniform vec2 size,off,was;uniform float dt,gain,speed,cut,span;
layout(location=0) out vec4 oB;layout(location=1) out vec4 oG;layout(location=2) out vec4 oF;layout(location=3) out vec4 oM;
vec3 eye(vec2 s,float l){return textureLod(cam,s,l).rgb*gain;}
float far(vec3 a,vec3 b){vec3 d=a-b;return length(d)*.6+abs(dot(d,vec3(.3,.59,.11)))*.5;}
vec3 soft(sampler2D t,vec2 w){vec2 e=1.5/size;return(texture(t,w+e).rgb+texture(t,w-e).rgb+texture(t,w+vec2(e.x,-e.y)).rgb+texture(t,w+vec2(-e.x,e.y)).rgb+texture(t,w).rgb*2.)/6.;}
void main(){
  vec2 w=gl_FragCoord.xy/size,s=fract(w-off),q=fract(w-was);vec3 c=eye(s,max(0.,span-1.)),c2=eye(s,span+1.);
  if(cut>.5||any(greaterThan(abs(s-q),vec2(.5)))){oB=vec4(c,0.);oG=vec4(c,0.);oF=vec4(c2,0.);oM=vec4(0.);return;} // 刚进画面的地方，还没有记忆
  vec4 b=texture(B,w),g=texture(G,w),f=texture(F,w),m=texture(M,w);
  vec2 e=2.5/size;vec3 gx=eye(s+vec2(e.x,0.),span+1.)-eye(s-vec2(e.x,0.),span+1.),gy=eye(s+vec2(0.,e.y),span+1.)-eye(s-vec2(0.,e.y),span+1.);
  float slope=length(gx)+length(gy),dark=.012/(.12+dot(c2,vec3(.333))),slack=(.024+dark)+slope*(.14+min(.5,speed*30.))+speed*1.2;
  // 变化
  float jump=far(c2,f.rgb),move=smoothstep(slack,slack*2.1,jump);
  oF=vec4(mix(f.rgb,c2,1.-exp(-dt/.28)),max(move,f.a-dt/1.7));
  // 有东西在这里吗：和记住的样子比
  float gap=far(c2,soft(B,w)),loose=slack*1.25*(1.+m.a*2.6),here=smoothstep(loose,loose*1.7,gap),on=step(.5,here);
  float still=1.-smoothstep(slack*.7,slack*1.3,jump),wait=on*(m.r+dt*still)*mix(.86,1.,still);
  float stir=abs(on-step(.001,m.r));m.a+=stir*.11-m.a*dt/9.; // 老在晃的地方（树叶），要求放宽
  // 来了一样东西，还是露出了原来的底？和四周更不像的那个，才是“东西”
  vec3 round=(eye(s+vec2(.17,.1),span+5.)+eye(s+vec2(-.17,-.1),span+5.)+eye(s+vec2(-.1,.17),span+5.)+eye(s+vec2(.1,-.17),span+5.))*.25;
  float left=b.a>.5?1.:smoothstep(.06,.12,far(soft(B,w),round)-far(c2,round)); // b.a=1：这里是后来的东西，它不见了就一定是走了
  float a=g.a,news=dt*2.6*on;vec3 k=mix(g.rgb,mix(c,b.rgb,left),on*max(1.-exp(-dt/.9),news/(a+news+1e-4)));a=min(1.,a+news)*exp(-dt/100.);
  float gone=on>.5?0.:min(1.,m.b+dt/1.4); // 走了以后，影子才慢慢浮出来
  b.rgb=mix(b.rgb,c,(1.-smoothstep(loose*.7,loose,gap))*(1.-exp(-dt/5.)));
  if(wait>2.2){float l=step(.5,left);if(l>.5)k=b.rgb;a=l;gone=0.;b=vec4(c,1.-l);wait=0.;} // 停稳了，记成新的样子
  float known=clamp(m.g+dt/16.*(1.-move)-dt*2.*move,0.,1.);
  oB=b;oG=vec4(k,a);oM=vec4(wait,known,gone,min(m.a,1.));}`;
  const SHOW = `#version 300 es
precision highp float;precision highp sampler3D;precision highp sampler2DArray;
uniform sampler2D cam,B,G,F,M;uniform sampler3D seen;uniform sampler2DArray past;uniform float head,held;uniform vec2 size,off,out_,crop,edge;uniform float gain,flip,mirror,sense,plain,cutout,span,deep,near,wide,age,tick;out vec4 o;
float r(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}
float grain(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(r(i),r(i+vec2(1,0)),f.x),mix(r(i+vec2(0,1)),r(i+vec2(1,1)),f.x),f.y);}
vec3 ago(vec2 w,float n){n=min(n,held);float i=floor(n),f=n-i;return mix(texture(past,vec3(w,mod(head-i+48.,24.))).rgb,texture(past,vec3(w,mod(head-min(i+1.,held)+48.,24.))).rgb,f);}
void main(){
  vec2 p=gl_FragCoord.xy/out_;if(flip>.5)p.y=1.-p.y;if(mirror>.5)p.x=1.-p.x;
  vec2 s=(p-.5)*crop+.5,w=s+off;vec3 c=textureLod(cam,s,0.).rgb,col=c;float a=1.;
  if(plain<.99){vec4 f=texture(F,w),m=texture(M,w);float n=grain(w*size*.35)*.6+grain(w*size*.09)*.4;
    if(sense<.5){ // 失明：先糊，再褪色，最后没有
      vec2 e=wide*vec2(1.,.45);vec3 z=clamp((textureLod(cam,s+e,near).rgb+textureLod(cam,s-e,near).rgb+textureLod(cam,s+vec2(-e.y,e.x),near).rgb+textureLod(cam,s+vec2(e.y,-e.x),near).rgb+textureLod(cam,s,near).rgb*2.)/6.,0.,1.);float v=texture(seen,z).r+f.a*.3-(m.g-.5)*.05+(n-.5)*.07;
      a=smoothstep(edge.x-.02,edge.y+.02,v);float d=1.-a;col=textureLod(cam,s,d*4.5).rgb;col=mix(col,vec3(dot(col,vec3(.3,.59,.11))),d*.8*deep);a=mix(1.,smoothstep(.0,.62,a),deep);}
    else if(sense<1.5){ // 缺席：越旧的影子越站不稳，慢慢走样
      vec4 g=texture(G,w);float old=1.-g.a;vec2 y=w*vec2(size.x/size.y,1.);vec2 sway=vec2(grain(y*7.+age*.11)-.5,grain(y*7.+9.-age*.09)-.5)*min(.09,old*.12);w+=sway;g=texture(G,w);m=texture(M,w);col=clamp(g.rgb/gain,0.,1.);a=smoothstep(.12,.75,g.a+(n-.5)*.2)*smoothstep(0.,1.,m.b);}
    else if(sense<2.5)a=smoothstep(.04,.8,f.a+(n-.5)*.22*step(.02,f.a));
    else{ // 迟到：红的马上到，绿的晚一点，蓝的最晚
      vec3 z=textureLod(cam,s,span).rgb*gain,g=ago(w,9.+tick),b=ago(w,20.+tick);vec2 d=vec2(g.g,b.b);vec2 k=smoothstep(.03,.10,abs(z.gb-d));col.gb=mix(c.gb,clamp(d/gain,0.,1.),k);}}
  a=mix(a,1.,plain);col=mix(col,c,plain);
  o=cutout>.5?vec4(col,a):vec4(mix(vec3(.914),col,a),1.);}`;
  const prog = src => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, V], [gl.FRAGMENT_SHADER, src]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
  const KEEP = `#version 300 es
precision highp float;uniform sampler2D cam;uniform vec2 size,off;uniform float gain,span;out vec4 o;void main(){vec2 s=fract(gl_FragCoord.xy/size-off);o=vec4(clamp(textureLod(cam,s,span).rgb*gain,0.,1.),1.);}`;
  const up = prog(UP), show = prog(SHOW), keep = prog(KEEP), LAY = 24; gl.bindVertexArray(gl.createVertexArray()); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  const tex = (min, wrap) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap); return t; };
  const cam = tex(gl.LINEAR_MIPMAP_LINEAR, gl.CLAMP_TO_EDGE), lut = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, lut); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_3D, k, v);
  let past = null, pf = gl.createFramebuffer(), head = 0, held = 0, tick = 0, age = 0, w = 0, h = 0, vw = 0, vh = 0, sets = [], now = 0, off = [0, 0], gain = 1, fresh = true, warm = 0.7;
  const room = (a, b, side) => { if (a === vw && b === vh) return; vw = a; vh = b; const k = Math.min(1, side / Math.max(a, b)); w = Math.round(a * k); h = Math.round(b * k); for (const s of sets) { s.t.forEach(t => gl.deleteTexture(t)); gl.deleteFramebuffer(s.f); }
    if (past) gl.deleteTexture(past); past = gl.createTexture(); gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D_ARRAY, past); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, w, h, LAY); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, v); held = -1; gl.activeTexture(gl.TEXTURE0);
    sets = [0, 1].map(() => { const t = [0, 1, 2, 3].map(() => { const x = tex(gl.LINEAR, gl.REPEAT); if (half) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); return x; }), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); t.forEach((x, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, x, 0)); gl.drawBuffers(t.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); return { t, f }; }); fresh = true; };
  const bind = P => { gl.useProgram(P.p); [cam, ...sets[now].t].forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(P.u[['cam', 'B', 'G', 'F', 'M'][i]], i); }); gl.uniform2f(P.u.size, w, h); gl.uniform2f(P.u.off, off[0], off[1]); gl.uniform1f(P.u.gain, gain); gl.uniform1f(P.u.span, Math.max(0, Math.log2(vw / w))); };
  const feed = (video, dt, L, side) => { // 看一眼，更新记忆
    room(video.videoWidth, video.videoHeight, side); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, cam); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, video); gl.generateMipmap(gl.TEXTURE_2D);
    const was = off; off = [L.off[0] % 1, L.off[1] % 1]; const pre = [was[0] + Math.round(off[0] - was[0]), was[1] + Math.round(off[1] - was[1])]; gain = L.gain; bind(up); gl.uniform2f(up.u.was, pre[0], pre[1]); gl.uniform1f(up.u.dt, dt); gl.uniform1f(up.u.speed, L.speed); const anew = fresh || L.cut || warm > 0; gl.uniform1f(up.u.cut, fresh || L.cut || warm > 0 ? 1 : 0); fresh = false; warm -= dt; // 镜头刚开时亮度还没稳，先不记
    gl.bindFramebuffer(gl.FRAMEBUFFER, sets[1 - now].f); gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.drawArrays(gl.TRIANGLES, 0, 3); now = 1 - now;
    age += dt; tick += dt * 10; if (anew) held = -1; if (tick >= 1 || held < 0) { // 每 0.1 秒留一张，留 2.4 秒
      tick = held < 0 ? 0 : tick % 1; head = (head + 1) % LAY; held = Math.min(LAY - 2, held + 1); bind(keep); gl.bindFramebuffer(gl.FRAMEBUFFER, pf); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, past, 0, head); gl.drawArrays(gl.TRIANGLES, 0, 3); } };
  const learn = (data, n) => { gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_3D, lut); gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, n, n, n, 0, gl.RED, gl.UNSIGNED_BYTE, data); };
  const crop = (W, H) => { const a = W / H, v = vw / vh; return a > v ? [1, v / a] : [a / v, 1]; };
  const draw = (S, W, H, target = null, cutout = 0) => { if (!w) return; bind(show); const u = show.u; gl.uniform1i(u.seen, 5); gl.uniform1i(u.past, 6); gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D_ARRAY, past); gl.uniform1f(u.head, head); gl.uniform1f(u.held, held); gl.uniform1f(u.tick, tick); gl.uniform1f(u.age, age); gl.uniform1f(u.near, Math.max(0, Math.log2(Math.max(vw, vh) / 640))); gl.uniform1f(u.wide, 1.6 / 640); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_3D, lut); gl.uniform2f(u.out_, W, H); gl.uniform2f(u.crop, ...crop(W, H)); gl.uniform2f(u.edge, S.edge[0], S.edge[1]); gl.uniform1f(u.flip, target ? 0 : 1); gl.uniform1f(u.mirror, S.mirror ? 1 : 0); gl.uniform1f(u.sense, S.sense); gl.uniform1f(u.plain, S.plain); gl.uniform1f(u.deep, Math.min(1, S.bored / 6)); gl.uniform1f(u.cutout, cutout); gl.bindFramebuffer(gl.FRAMEBUFFER, target); gl.viewport(0, 0, W, H); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  const shot = (S, W, H, cutout) => { // 按原来的清晰度重画一遍
    const c = crop(W, H), k = Math.min(3, Math.max(1, (vw * c[0]) / W)), a = Math.round(W * k), b = Math.round(H * k), t = tex(gl.LINEAR, gl.CLAMP_TO_EDGE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, a, b, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); draw(S, a, b, f, cutout ? 1 : 0);
    const d = new Uint8ClampedArray(a * b * 4); gl.readPixels(0, 0, a, b, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(d.buffer)); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); gl.deleteTexture(t); const o = document.createElement('canvas'); o.width = a; o.height = b; o.getContext('2d').putImageData(new ImageData(d, a, b), 0, 0); return o; };
  return { feed, learn, draw, shot, shrink: () => (vw = vh = 0), wipe: () => { fresh = true; warm = 0.7; }, get ready() { return !!w; }, gl };
};
