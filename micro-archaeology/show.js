// 展示台：先是你圈的那一块，每个像素再走到它在标本上的位置；长好以后轻轻动，手靠近会躲。
const Show = canvas => {
  const { N, M } = Grow, gl = canvas.getContext('webgl2', { premultipliedAlpha: false, antialias: false }); if (!gl) return null; canvas.width = canvas.height = M;
  const vs = `#version 300 es
in vec2 a;out vec2 v;void main(){v=vec2(a.x+1.,1.-a.y)*.5;gl_Position=vec4(a,0.,1.);}`;
  const fs = `#version 300 es
precision highp float;precision highp sampler2D;
uniform sampler2D body,patch_,map,mask;uniform float t,time,amp;uniform vec2 hand;in vec2 v;out vec4 o;
void main(){
  if(t>=1.){vec2 d=v-.5;float r=length(d),a=atan(d.y,d.x);vec2 q=v;
    q+=amp*r*r*.055*vec2(sin(time*1.1+d.y*7.),cos(time*.9+d.x*6.+a));
    vec2 h=v-hand;float n=length(h);q-=h/(n+.001)*.02*smoothstep(.17,.03,n)*smoothstep(0.,.03,n);
    o=texture(body,q);if(o.a>0.)o.rgb=o.rgb;return;}
  vec4 m=texture(map,v),b=texture(body,v);vec2 to=vec2(m.r*65280.+m.g*255.,m.b*65280.+m.a*255.)/65535.;
  float n=dot(texture(patch_,v).rgb,vec3(.33)),e=smoothstep(0.,1.,clamp(t*1.7-.7*n,0.,1.));
  vec4 was=vec4(texture(patch_,v).rgb,texture(mask,v).r);
  if(b.a<.01){o=vec4(was.rgb,was.a*(1.-smoothstep(.0,.55,e)));return;}
  vec2 s=mix(v,to,e);vec3 c=mix(texture(patch_,s).rgb,b.rgb,smoothstep(.35,1.,e));o=vec4(c,mix(was.a,b.a,smoothstep(.1,.7,e)));}`;
  const mk = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); return s; }, p = gl.createProgram();
  gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p); gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const a = gl.getAttribLocation(p, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0); gl.viewport(0, 0, M, M);
  const U = n => gl.getUniformLocation(p, n), u = { t: U('t'), time: U('time'), amp: U('amp'), hand: U('hand') }, tex = ['body', 'patch_', 'map', 'mask'].map((n, i) => { gl.uniform1i(U(n), i); const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); const f = i === 2 ? gl.NEAREST : gl.LINEAR; for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, f], [gl.TEXTURE_MAG_FILTER, f], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; });
  const put = (i, data, n) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex[i]); if (n) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(data.buffer)); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, data); };
  // 边缘外一圈也填上邻近的颜色，免得动起来时露出黑边
  const bleed = img => { const o = new Uint8Array(img); for (let r = 0; r < 3; r++) { const s = r ? o.slice() : img; for (let y = 1; y < M - 1; y++) for (let x = 1; x < M - 1; x++) { const i = (y * M + x) * 4; if (s[i] | s[i + 1] | s[i + 2] | s[i + 3]) continue; for (const d of [4, -4, M * 4, -M * 4]) if (s[i + d] | s[i + d + 1] | s[i + d + 2]) { o[i] = s[i + d]; o[i + 1] = s[i + d + 1]; o[i + 2] = s[i + d + 2]; break; } } } return o; };
  let raf = 0, t = 1, start = 0, last = 0, amp = 1, hand = [9, 9], want = [9, 9], done = null; const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const draw = now => { gl.uniform1f(u.t, t); gl.uniform1f(u.time, now / 1000); gl.uniform1f(u.amp, calm ? 0 : amp); gl.uniform2f(u.hand, hand[0], hand[1]); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  const loop = now => { raf = requestAnimationFrame(loop); if (t < 1) { t = Math.min(1, (now - start) / 1900); if (t === 1 && done) done(); } else if (now - last < 32) return; last = now; hand = want[0] > 5 ? [mix(hand[0], hand[0] > 5 ? 9 : hand[0] + (hand[0] > .5 ? .08 : -.08), .5), hand[1]] : hand[0] > 5 ? [...want] : [mix(hand[0], want[0], .2), mix(hand[1], want[1], .2)]; draw(now); };
  const mix = (a, b, k) => a + (b - a) * k, go = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); };
  canvas.addEventListener('pointermove', e => { const r = canvas.getBoundingClientRect(); want = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; }); canvas.addEventListener('pointerleave', () => { want = [9, 9]; });
  return {
    grow(r, rgba, mask, still, then) { const m = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) m[i * 4] = mask[i] ? 255 : 0; put(0, bleed(r.img), M); put(1, rgba, N); put(2, r.map, M); put(3, m, N); amp = still ? 0 : 1; t = calm ? .999 : 0; start = performance.now(); done = then; draw(start); go(); },
    place(img, still) { const c = document.createElement('canvas'); c.width = c.height = M; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, M, M); put(0, bleed(x.getImageData(0, 0, M, M).data), M); amp = still ? 0 : 1; t = 1; done = null; go(); },
    stop() { cancelAnimationFrame(raf); },
  };
};
