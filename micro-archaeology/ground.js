// 地表：一张照片，可以一直放大。放大到照片的像素不够用时，细节从同一张照片里再取：
// 每放大 8 倍，就把照片自己的纹理缩小、转个方向，叠在上一层的明暗上面。没有外来的图。
const Ground = canvas => {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: false });
  if (!gl) return null;
  const LAYERS = 5, STEP = 8;
  const vs = `#version 300 es
in vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;
  const fs = `#version 300 es
precision highp float;
uniform sampler2D img;uniform vec2 size;uniform float px,flip,asp,relief;uniform vec2 lamp;uniform vec2 at[${LAYERS}];uniform vec4 turn[${LAYERS}];uniform float show[${LAYERS}];
out vec4 o;const vec3 Y=vec3(.3,.59,.11);
vec3 look(vec2 d){
  vec3 c=texture(img,at[0]+vec2(d.x,d.y/asp)).rgb;float l=dot(c,Y);
  for(int i=1;i<${LAYERS};i++){
    if(show[i]<=0.)break;
    mat2 m=mat2(turn[i].xy,turn[i].zw);vec2 q=m*d;q=at[i]+vec2(q.x,q.y/asp)+vec2(l,-l)*.5;
    vec3 hi=texture(img,q).rgb-textureLod(img,q,5.5).rgb;
    c+=hi*(.5+.6*l)*show[i];l=dot(c,Y);
  }
  return c;}
void main(){
  vec2 s=gl_FragCoord.xy;if(flip>.5)s.y=size.y-s.y;vec2 d=(s-size*.5)*px;vec3 c=look(d);
  if(relief>0.){float e=1.3*px,l=dot(c,Y);vec2 g=vec2(dot(look(d+vec2(e,0.)),Y)-l,dot(look(d+vec2(0.,e)),Y)-l);
    vec2 to=(lamp-s)/size.y;float far=length(to);c*=1.+clamp(dot(g,to/(far+.15))*relief,-.45,.6);c*=1.1-.34*smoothstep(.1,1.1,far);}
  o=vec4(clamp(c,0.,1.),1.);}`;
  const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); return s; };
  const p = gl.createProgram(); gl.attachShader(p, make(gl.VERTEX_SHADER, vs)); gl.attachShader(p, make(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p); gl.useProgram(p);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(p, 0, 'a'); gl.vertexAttribPointer(gl.getAttribLocation(p, 'a'), 2, gl.FLOAT, false, 0, 0);
  const U = Object.fromEntries(['size', 'px', 'flip', 'asp', 'relief', 'lamp', 'at', 'turn', 'show'].map(n => [n, gl.getUniformLocation(p, n)]));
  let asp = 1, wide = 1, tex = null, fbo = null, fboTex = null, fboN = 0;
  const mod = v => ((v % 2) + 2) % 2;
  // x、y：看的是照片的哪里（照片宽 = 1）；px：屏幕上一个像素等于照片的多少
  const set = (x, y, px, w, h, flip, relief, lamp) => {
    gl.viewport(0, 0, w, h); gl.uniform2f(U.size, w, h); gl.uniform1f(U.px, px); gl.uniform1f(U.flip, flip); gl.uniform1f(U.asp, asp); gl.uniform1f(U.relief, relief); gl.uniform2f(U.lamp, lamp[0], lamp[1]);
    const at = [], turn = [], show = [];
    for (let i = 0; i < LAYERS; i++) { const k = STEP ** i, r = i * 1.9, c = Math.cos(r) * k, s = Math.sin(r) * k; at.push(mod(c * x - s * y), mod((s * x + c * y) / asp)); turn.push(c, s, -s, c); const z = i ? 1 / (px * wide * STEP ** (i - 1)) : 1, u = Math.min(1, Math.max(0, (z - 1.2) / 4)); show.push(u * u * (3 - 2 * u)); } // 上一层的像素开始看得见，下一层才出来
    gl.uniform2fv(U.at, at); gl.uniform4fv(U.turn, turn); gl.uniform1fv(U.show, show); gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  return {
    get asp() { return asp; },
    load(img) {
      if (tex) gl.deleteTexture(tex);
      tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); asp = img.height / img.width; wide = img.width;
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
      for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT], [gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT], [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    },
    draw(v, lamp) { if (tex) set(v.x, v.y, 1 / v.z, canvas.width, canvas.height, 1, 1.5, lamp); },
    // 取样：把 (x, y) 周围 side 宽的一块原样取出来，N×N 像素
    take(x, y, side, N) {
      if (fboN !== N) { fboN = N; fbo = fbo || gl.createFramebuffer(); fboTex = gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, fboTex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, N, N); gl.activeTexture(gl.TEXTURE0); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, fboTex, 0);
      set(x, y, side / N, N, N, 0, 0, [0, 0]); const out = new Uint8ClampedArray(N * N * 4); gl.readPixels(0, 0, N, N, gl.RGBA, gl.UNSIGNED_BYTE, out); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return out;
    },
  };
};
