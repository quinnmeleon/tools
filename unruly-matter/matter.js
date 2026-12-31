/* 材料本身：全部在显卡上算。坐标以“格”为单位，左上角是 (0,0)。
   R 底材（没变形时的样子）：黏土、干膜、裂、是不是图片
   U 底材被推歪了多少      P 两种颜料的量 + 是不是图片    M 颜料走了多远
   N 新来的四种：墨、霜、锈、泡（泡小于 0 是刚破过）
   V 寄生：养分、身体、年纪    B 颜料的模糊版（互相“闻到”对方用）  E 哪里能寄生   H 高低 */
const Matter = (() => {
  const HEAD = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
uniform vec2 S;uniform sampler2D R,U,P,M,V,B,E,H,PB,PP,U0,N;uniform vec3 knob;uniform float t,z_;uniform vec4 k1,k2,k3;out vec4 o;
#define at(T,p) texture(T,(p)/S)
uint hs(uvec2 q){q=1103515245u*((q>>1u)^(q.yx));return 1103515245u*((q.x)^(q.y>>3u));}
float hash(vec2 p){return float(hs(uvec2(ivec2(floor(p))+40000))>>8)/16777216.;}
float noise(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fbm(vec2 p){return noise(p)*.55+noise(p*2.1+17.)*.3+noise(p*4.3+41.)*.15;}
vec4 bi(sampler2D T,vec2 p){vec2 q=p-.5,i=floor(q),f=q-i,g=1.-f;vec2 w0=g*g*g/6.,w1=2./3.-.5*f*f*(2.-f),w3=f*f*f/6.,w2=1.-w0-w1-w3;
 vec2 s0=w0+w1,s1=w2+w3,a=i-.5+w1/s0,b=i+1.5+w3/s1;return s0.y*(s0.x*at(T,a)+s1.x*at(T,vec2(b.x,a.y)))+s1.y*(s0.x*at(T,vec2(a.x,b.y))+s1.x*at(T,b));}
vec2 vD;vec3 vor(vec2 p){vec2 i=floor(p),f=p-i;float a=9.,b=9.,id=0.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y),h=vec2(hash(i+g),hash(i+g+71.)),d=g+.1+.8*h-f;float l=dot(d,d);if(l<a){b=a;a=l;vD=d;id=hash(i+g+37.);}else if(l<b)b=l;}return vec3(sqrt(a),sqrt(b)-sqrt(a),id);} // 泡的格子
float needle(vec2 p){float a=0.;for(int i=0;i<3;i++){float t0=float(i)*1.0472+.35+.9*noise(p/50.);vec2 d=vec2(cos(t0),sin(t0));vec2 q=vec2(dot(p,d)*.06,dot(p,vec2(-d.y,d.x))*.62);a=max(a,noise(q+float(i)*40.)*.74+noise(q*vec2(2.,2.6)+9.)*.26);}return a;} // 霜的针叶
float seg(vec2 p,vec2 a,vec2 b){vec2 d=b-a;return length(p-a-d*clamp(dot(p-a,d)/max(dot(d,d),1e-4),0.,1.));}
`;
  const PASS = {
    copy: `uniform sampler2D T;void main(){o=texelFetch(T,ivec2(gl_FragCoord.xy),0);}`,
    // —— 手 ——
    lay: `uniform vec4 ln;uniform vec3 pen;uniform int what,to; // pen: 半径, 随机, 强弱
void main(){vec2 p=gl_FragCoord.xy/z_,x=p;if(to==0){for(int i=0;i<4;i++)x=p+at(U,x).xy;}
 float d=seg(x,ln.xy,ln.zw),r=pen.x*(.82+.36*fbm(x/(pen.x*.55+3.)+pen.y)),m=clamp((r-d)/2.2+.5,0.,1.);
 if(to==0){vec4 c=texelFetch(R,ivec2(p),0);float dome=sqrt(clamp(1.-d*d/(r*r),0.,1.));
  if(what==0){c.x=max(c.x,dome*(.62+r/110.));c.y*=1.-m;c.z*=1.-m;c.w*=1.-m;}
  else if(what==1){c.y=max(c.y,m);c.x*=1.-m;c.z*=1.-m;c.w*=1.-m;}
  else if(what==5){c.xy*=1.-m*pen.z;c.z=mix(c.z,0.,m*pen.z);}
  else if(what==6)c.z=max(c.z,clamp(1.1+1.1*noise(x/8.)-d,0.,1.));
  o=c;}
 else if(to==1){vec4 c=texelFetch(P,ivec2(p),0);
  if(what==2){c.x=max(c.x,m);c.y*=1.-m;c.z*=1.-m;}
  else if(what==3){c.y=max(c.y,m);c.x*=1.-m;c.w*=1.-m;}
  else if(what==7){vec2 y=x/27.+pen.y;y+=1.7*vec2(fbm(y*.6),fbm(y*.6+31.));float n=fbm(y),e=.035+.07*noise(x/40.);m*=step(.5,m);c.x=max(c.x*(1.-m),m*smoothstep(.0,.03,n-.5-e));c.y=max(c.y*(1.-m),m*smoothstep(.0,.03,.5-e-n));c.zw*=1.-m;}
  else if(what==5)c.xy*=1.-m*pen.z;
  else if(what==6)c.xy*=smoothstep(.6,2.4,d);
  o=c;}
 else if(to==3){vec4 c=texelFetch(N,ivec2(p),0);
  if(what==11)c.x=max(c.x,m);
  else if(what==12)c.y=max(c.y,m*smoothstep(.35,.6,noise(x/3.+pen.y*5.)));
  else if(what==13)c.z=max(c.z,m*smoothstep(.4,.62,noise(x/3.4+pen.y*3.)));
  else if(what==14)c.w=m>.4?1.:c.w;
  else if(what==5)c*=1.-m*pen.z;
  else if(what==6)c.x*=smoothstep(.6,2.4,d);
  o=c;}
 else{vec4 c=texelFetch(V,ivec2(gl_FragCoord.xy),0);
  if(what==4){float n=m*step(.72,noise(x/2.2+pen.y*7.));c.y=max(c.y,n*.6);c.x=mix(c.x,.4,n);c.z*=1.-n;}
  else if(what==5)c.yz*=1.-m*pen.z;
  o=c;}}`,
    push: `uniform sampler2D T;uniform vec4 ln,add;uniform vec3 pen;uniform int cut;uniform float melt;
void main(){vec2 p=gl_FragCoord.xy/z_,v;float d=seg(p,ln.xy,ln.zw),r=pen.x;
 if(cut==1){vec2 e=normalize(ln.zw-ln.xy+1e-4),n=vec2(-e.y,e.x);v=n*sign(dot(p-ln.xy,n))*pen.z*exp(-d/7.);}
 else if(cut==2){vec2 e=ln.zw,n=normalize(vec2(-e.y,e.x));float q=dot(p,n)/17.+pen.y,w=pow(noise(vec2(q,3.5))*.86+noise(vec2(q*2.3,8.5))*.14,2.4);v=e*(.22+2.2*w);}
 else{float w=smoothstep(r*1.35,r*.2,length(p-ln.zw));v=(ln.zw-ln.xy)*w*min(1.,.35+.65*knob.x);}
 o=at(T,p-v)+vec4(v,v)*add;if(melt>0.&&cut==0)o.y*=1.-.3*smoothstep(r*1.1,r*.3,length(p-ln.zw));}`,
    // —— 闻 ——
    down: `void main(){vec2 p=gl_FragCoord.xy*4.;vec4 a=at(P,p+vec2(-1,-1)),b=at(P,p+vec2(1,-1)),c=at(P,p+vec2(-1,1)),d=at(P,p+vec2(1,1));vec4 n=at(N,p);o=vec4((a+b+c+d).xy*.25,max(n.w,0.),n.x);}`,
    blur: `uniform sampler2D T;uniform vec2 dir;void main(){vec2 p=gl_FragCoord.xy,z=vec2(textureSize(T,0));o=vec4(0);float s=0.;for(int i=-5;i<=5;i++){float w=exp(-float(i*i)/9.);o+=w*texture(T,(p+dir*float(i))/z);s+=w;}o/=s;}`,
    // 哪里能寄生：颜料的边；有的台面，裂缝和图的轮廓也算
    edge: `uniform float stitch,picHost;void main(){vec2 p=gl_FragCoord.xy*2.;vec4 b=at(B,p);float s=b.x+b.y+b.w,h=smoothstep(.05,.18,s)*(1.-smoothstep(.72,.93,s));
 h=max(h,smoothstep(.02,.1,b.x)*smoothstep(.02,.1,b.y));
 vec2 X=p-at(U,p).xy;vec4 r=at(R,X);if(stitch>0.){float c=0.;for(int i=0;i<4;i++){vec2 e=vec2(i<2?-2:2,(i&1)==0?-2:2);c=max(c,at(R,X+e).z);}h=max(h,c*stitch*step(.2,r.x+r.y));}
 if(picHost>0.&&r.w>.5){vec3 a=textureLod(PB,X/S,3.).rgb,c=textureLod(PB,X/S,5.5).rgb;h=max(h,smoothstep(.05,.15,length(a-c))*picHost);}
 o=vec4(h);}`,
    // —— 底材的弹性 ——
    relax: `uniform float dry,recall,tick;
float solid(vec4 r){return max(r.x,r.y)*(1.-r.z)*(1.-r.z);}
void main(){vec2 p=gl_FragCoord.xy;vec2 u=texelFetch(U,ivec2(p),0).xy;vec4 r=at(R,p-u);float m=solid(r);bool in_=m>.25;
 vec2 sum=vec2(0),gr=vec2(0);const vec2 D[4]=vec2[4](vec2(1,0),vec2(-1,0),vec2(0,1),vec2(0,-1));
 for(int i=0;i<4;i++){vec2 q=p+D[i],uq=at(U,q).xy;vec4 rq=at(R,q-uq);float mq=solid(rq);sum+=(uq-u)*(in_?smoothstep(.05,.4,mq):1.);gr+=D[i]*mq*step(rq.x,rq.y);}
 float film=in_&&r.y>r.x?1.:0.,clay=in_&&r.x>=r.y?1.:0.;vec4 pa=at(P,p);float v=at(V,p).y;
 vec4 nn=at(N,p);vec2 fo=vec2(at(B,p+vec2(4,0)).z-at(B,p-vec2(4,0)).z,at(B,p+vec2(0,4)).z-at(B,p-vec2(0,4)).z);
 vec2 w=sum*mix(.23,.12,clay)*(film>0.?clamp(1.7-.7*knob.x,.3,1.):1.)+gr*.5*dry*knob.z*film*(1.+k3.x*pa.x+k3.y*pa.y);
 float patch_=smoothstep(.35,.7,noise(p/46.+vec2(t*.21,-t*.13)));
 float back=film*.0009+clay*recall*pow(5.,1.-knob.x)*(.15+1.7*patch_)*(1.-smoothstep(.05,.22,v))+(in_?0.:.004);
 w-=u*back;w*=mix(1.,.22,film*smoothstep(2.,8.,length(u)));
 if(clay>0.&&v>.08){float a=6.283*fbm(p/38.+t*.03)*2.;w+=vec2(cos(a),sin(a))*.035*smoothstep(.08,.25,v);} // 长了寄生的黏土，忘了自己
 if(in_)w-=fo*.22;w*=1.-.96*smoothstep(.25,.6,nn.y); // 泡把底材顶开；结了霜就不动
 w+=(vec2(hash(p+tick*7.),hash(p+tick*3.+99.))-.5)*.002;
 o=vec4(u+w,0,0);}`,
    tear: `uniform float dry,stitch,tick;
vec2 side(vec2 x,vec2 u,vec2 e){vec2 p=at(U,x+e).xy,m=at(U,x-e).xy;vec4 rp=at(R,x+e-p),rm=at(R,x-e-m);float a=step(rp.z,.5)*step(.4,rp.y),b=step(rm.z,.5)*step(.4,rm.y);return a+b>0.?((p-u)*a+(u-m)*b)/(1.5*(a+b)):vec2(0);} // 裂开的那一边不算拉力
void main(){vec2 X=gl_FragCoord.xy,x=X;ivec2 I=ivec2(X);vec4 c=texelFetch(R,I,0);for(int i=0;i<4;i++)x=X+at(U,x).xy;
 vec4 pa=at(P,x),nn=at(N,x);float v=at(V,x).y;
 if(c.y>.4&&c.z<.98){
  vec2 u0=at(U,x).xy,a=side(x,u0,vec2(1.5,0)),b=side(x,u0,vec2(0,1.5));
  float q=.5*(a.y+b.x),h=.5*(a.x-b.y),e=.5*(a.x+b.y)+sqrt(h*h+q*q)+dry*knob.z;
  float n=0.;for(int j=-1;j<2;j++)for(int i=-1;i<2;i++)if(i!=0||j!=0)n+=step(.6,texelFetch(R,clamp(I+ivec2(i,j),ivec2(0),ivec2(S)-1),0).z);
  float th=k3.z*(.62+.8*fbm(X/11.+k3.w))*(1.-.5*k3.x*pa.x-.5*k3.y*pa.y)*(1.-.5*nn.y)*pow(3.2,1.-knob.z);
  if(n<.5){th*=1.5;if(hash(X+tick*13.)>.0009*clamp((e-th)*14.,0.,2.5))th=1e3;}float near=0.;for(int i=0;i<12;i++){float g=float(i)*2.4;near+=step(.5,at(R,X+vec2(cos(g),sin(g))*(2.5+float(i)*.6)).z);}
  if(n>2.5||near>1.5||length(x-at(U,x).xy-X)>1.5)th=1e3; // 裂缝只从尖端往前走，所以是线，不是洞
  c.z=clamp(c.z+clamp((e-th)*20.,0.,.9),0.,1.);
 }
 if(c.x>.2)c.z=max(0.,c.z-.004);
 if(c.y>.4)c.z=min(1.,c.z+.02*smoothstep(.70,.95,nn.z*.62+.5*fbm(X/7.+9.))); // 锈透了就掉渣
 c.z=max(0.,c.z-stitch*.02*smoothstep(.15,.3,v));
 o=c;}`,
    // —— 颜料：互相躲（或者一个追一个），面积不变 ——
    flow: `uniform int maps;uniform float mood;
vec4 grad(vec2 p,vec2 e){return (at(B,p+e*3.)-at(B,p-e*3.))/6.;}
vec2 sp(vec4 g,vec2 own){vec2 k=vec2(k1.x,k1.y)*mood,s=mix(vec2(1),.7*smoothstep(.25,.7,own),step(k,vec2(0)));return (-k*s*g.yx+k1.z*g.xy-vec2(9.*g.z))*knob.y;} // 追的时候整块一起动，不会被扯成渣
vec2 soft(vec2 v){float l=length(v);return v*(max(l-.012,0.)/(l+1e-5));}
void main(){vec2 p=gl_FragCoord.xy;const vec2 X=vec2(1,0),Y=vec2(0,1);
 vec2 X0=p-at(U,p).xy;vec4 base=at(R,X0);vec2 carry=(at(U,p).xy-at(U0,p).xy)*min(1.,base.x+base.y);float mob=(1.-.65*min(1.,base.x))*(1.-smoothstep(.25,.55,at(N,p).y));
 vec2 ow=at(B,p).xy,gx=sp(grad(p,X),ow),gy=sp(grad(p,Y),ow);
 vec2 va=clamp(soft(vec2(gx.x,gy.x))*mob+carry,-.27,.27),vb=clamp(soft(vec2(gx.y,gy.y))*mob+carry,-.27,.27);
 if(maps==1){vec4 a=at(M,p-va),b=at(M,p-vb);o=vec4(a.xy+va,b.zw+vb);return;}
 vec2 n[9];for(int j=0;j<3;j++)for(int i=0;i<3;i++)n[j*3+i]=dot(carry,carry)<1e-6?texelFetch(P,clamp(ivec2(p)+ivec2(i-1,j-1),ivec2(0),ivec2(S)-1),0).xy:at(P,p+vec2(i-1,j-1)-carry).xy; // 底下的泥带着走的那段，整块挪
 vec2 c=n[4],f=vec2(0);
 #define FACE(q,e,avg,cr) {vec2 z=p+e*.5,oz=at(B,z).xy,vx=sp(grad(z,X),oz),vy=sp(grad(z,Y),oz);vec2 v=clamp(vec2(dot(soft(vec2(vx.x,vy.x)),e),dot(soft(vec2(vx.y,vy.y)),e))*mob,-.27,.27);vec2 g=q-c,l=sqrt(g*g+cr*cr)+1e-3,m=.5*(q+c);f+=(max(v,0.)*c+min(v,0.)*q)*(1.-smoothstep(.92,1.15,avg))-max(vec2(.19)-.5*abs(v),0.)*g+.21*m*max(1.-m,0.)*g/l;} // 跑得快时少扩散一点，不然会起棋盘格
 FACE(n[5],X,(n[1]+c+n[7]+n[2]+n[5]+n[8])/6.,(.25*(n[8]+n[7]-n[2]-n[1])))
 FACE(n[3],-X,(n[1]+c+n[7]+n[0]+n[3]+n[6])/6.,(.25*(n[6]+n[7]-n[0]-n[1])))
 FACE(n[7],Y,(n[3]+c+n[5]+n[6]+n[7]+n[8])/6.,(.25*(n[8]+n[5]-n[6]-n[3])))
 FACE(n[1],-Y,(n[3]+c+n[5]+n[0]+n[1]+n[2])/6.,(.25*(n[2]+n[5]-n[0]-n[3])))
 vec2 a=c-f;a-=.12*a.x*a.y*step(a,a.yx);vec4 v=at(V,p);a-=vec2(k2.x,k2.y)*smoothstep(.12,.3,v.y)*a;a*=1.-.02*smoothstep(.42,.1,a)*smoothstep(.3,.1,at(B,p).xy); // 被寄生慢慢吃掉
 vec2 fl=vec2(at(P,p-va).z,at(P,p-vb).w);o=vec4(clamp(a,0.,1.6),fl);}`,
    grow: `uniform float first;void main(){vec2 p=gl_FragCoord.xy/z_,q=first>.5?at(U,p).xy-at(U0,p).xy:vec2(0);vec2 y=p-q;
 float e=1./z_;vec4 c=first>.5?at(V,y):texelFetch(V,ivec2(gl_FragCoord.xy),0);const vec2 X=vec2(1,0),Y=vec2(0,1);
 vec2 l=(at(V,y+X*e)+at(V,y-X*e)+at(V,y+Y*e)+at(V,y-Y*e)).xy*.2+(at(V,y+(X+Y)*e)+at(V,y-(X+Y)*e)+at(V,y+(X-Y)*e)+at(V,y-(X-Y)*e)).xy*.05-c.xy;
 float h=at(E,p).x,F=k2.z*(.88+.24*noise(p/17.)),K=k2.w+(1.-h)*.028+.02*smoothstep(.2,.6,at(N,p).y),r=c.x*c.y*c.y;
 c.x+=.25*l.x-r+F*(1.-c.x);c.y+=.125*l.y+r-(F+K)*c.y;
 if(first>.5)c.z=c.y>.12?min(c.z+.004,4.):c.z*.97;
 o=clamp(c,0.,5.);}`,
    // —— 墨往上走，霜和锈往外爬，泡先胀后破 ——
    more: `uniform float tick;
float blk(vec2 q){vec4 r=at(R,q-at(U,q).xy);return q.y<3.||at(N,q).y>.45?1.:max(step(.22,r.x)*.985,step(.5,r.y)*step(r.z,.35)*.97);}
float sp(vec2 q){return .46*min(knob.y,1.3)*(.3+.8*noise(q*vec2(.042,.014)+7.));}
void main(){vec2 p=gl_FragCoord.xy;vec4 r=at(R,p-at(U,p).xy);float cover=min(1.,r.x+r.y);vec2 ca=(at(U,p).xy-at(U0,p).xy)*cover;
 vec4 c=texelFetch(N,ivec2(p),0);if(dot(ca,ca)>1e-4){vec4 k=at(N,p-ca);c.xyz=k.xyz;c.w=c.w<0.?c.w:k.w;}
 const vec2 D[4]=vec2[4](vec2(0,-1),vec2(0,1),vec2(1,0),vec2(-1,0));float b0=blk(p),f=0.;vec3 top=vec3(-9);
 for(int j=-1;j<2;j++)for(int i=-1;i<2;i++)if(i!=0||j!=0){vec2 d=vec2(i,j);vec4 q=texelFetch(N,clamp(ivec2(p)+ivec2(i,j),ivec2(0),ivec2(S)-1),0);float e=length(d);if(e>1.1&&hash(p+vec2(i,j)*31.+tick*5.)>.45)continue;
  vec3 sl=vec3(.011,.005,.036)*(.35+1.3*vec3(noise(p/4.+3.),1.5*noise(p/19.+60.)-.2,noise(p/6.+90.)))*e;
  if(cover<.3&&at(P,p).x+at(P,p).y+c.x<.4)sl.x*=4.;if(r.y<.4)sl.y*=6.;
  top=max(top,q.yzw-sl);}
 for(int i=0;i<4;i++){vec2 q=p+D[i];float a=at(N,q).x,b=blk(q),in1=1.-max(0.,b0-b),out1=1.-max(0.,b-b0),l=abs(a-c.x)+1e-3,m=.5*(a+c.x);
  float up=i==0?sp(p):0.,dn=i==1?sp(q):0.;
  f+=up*c.x*out1*(1.-smoothstep(.9,1.1,a))-dn*a*in1*(1.-smoothstep(.9,1.1,c.x));
  float g=(a-c.x);f-=(.12*g-.07*m*(1.-m)*g/l)*min(in1,out1)*min(1.,knob.y+.2);}
 if(c.y<.45)c.x=clamp(c.x-f,0.,1.5);c.x*=1.-.02*smoothstep(.25,.05,c.x);
 float film=step(.5,r.y);
 if(top.x>c.y)c.y+=(.025+.55*smoothstep(.62,.80,needle(p)))*(top.x-c.y);c.y=max(0.,c.y-.0007);
 if(top.y>c.z)c.z+=.11*(top.y-c.z);if(film<.5||r.z>.5)c.z=max(0.,c.z-(r.x>.2?.0015:.02));
 if(film>.5&&c.x>.35&&hash(p+tick*3.)<.00025)c.z=1.; // 墨碰到干膜，会生锈
 if(c.w<0.)c.w=min(0.,c.w+.004);
 else{if(top.z>c.w)c.w+=.13*(top.z-c.w);vec3 v=vor(p/8.);if(c.w>.02&&c.y<.4&&hash(vec2(v.z*9000.,tick))<.0024)c.w=-1.;}
 o=c;}`,
    // —— 高低，给光用 ——
    high: `void main(){vec2 p=gl_FragCoord.xy,u=at(U,p).xy;vec2 a=(at(U,p+vec2(1,0))-at(U,p-vec2(1,0))).xy*.5,b=(at(U,p+vec2(0,1))-at(U,p-vec2(0,1))).xy*.5;
 float J=(1.-a.x)*(1.-b.y)-a.y*b.x;vec4 r=at(R,p-u),q=at(P,p),g=at(B,p),v=at(V,p);
 q.xy=smoothstep(.15,.8,q.xy);float h=r.x*(r.w>.5?.5:.95)*clamp(J,.35,2.6)*(1.-.7*r.z)+r.y*(1.-r.z)*(.24+.35*clamp(J-1.,-.2,1.));
 h+=q.x*(.16+.5*g.x)+q.y*(.16+.5*g.y);h+=smoothstep(.05,.4,v.y)*.42;vec4 n=at(N,p);h+=smoothstep(.2,.8,n.x)*.2+n.y*.16+smoothstep(.2,.7,n.z)*(.06+.22*noise(p*.8));
 if(n.w>.02){vec3 vo=vor(p/8.);h+=smoothstep(.02,.2,n.w)*(.25+1.05*sqrt(clamp(1.-vo.x*vo.x*1.7,0.,1.)))*(.55+.45*vo.z)*(.5+.6*smoothstep(0.,.8,g.z));}
 float h2=.5*(a.x-b.y),qq=.5*(a.y+b.x),e=.5*(a.x+b.y)+sqrt(h2*h2+qq*qq);o=vec4(h,clamp(e,0.,2.),J,1);}`,
    // —— 看 ——
    show: `uniform vec4 view;uniform vec2 out_;uniform float flip,ground,seed;uniform vec3 cg,cc,cf,ca,cb,cp,cq,cn,cr,cm;uniform sampler2D G;uniform vec4 glass;uniform vec3 look; // 时间玻璃：里面是十几秒前
vec4 un(vec4 c){return vec4(c.rgb/max(c.a,.004),c.a);}
void main(){vec2 f=gl_FragCoord.xy;if(flip>.5)f.y=out_.y-f.y;vec2 p=view.xy+f*view.zw;float px=view.z;
 bool inside=all(greaterThan(p,vec2(0)))&&all(lessThan(p,S));
 vec2 u=bi(U,p).xy,X=p-u;vec4 r=bi(R,X),q=bi(P,p),v=bi(V,p),g=at(B,p),h=bi(H,p);
 {float z=0.;for(int i=0;i<6;i++){float g=float(i)*1.0472;z+=bi(R,X+vec2(cos(g),sin(g))*1.5).z;}r.z=(r.z+z)/7.*1.12+(noise(X*.45+7.)-.5)*.13*step(.03,z);}
 float d=.9;vec2 n2=vec2(bi(H,p+vec2(d,0)).x-bi(H,p-vec2(d,0)).x,bi(H,p+vec2(0,d)).x-bi(H,p-vec2(0,d)).x)/(2.*d);n2*=min(1.,.34/(length(n2)+1e-4));
 vec3 L=normalize(vec3(-.5,-.62,.72));float w=max(px*.9,.12);
 float grain=hash(f+seed)-.5;vec3 col=cg;float al=0.;
 vec2 e1=vec2(1,.7);
 // 底材
 float mc=smoothstep(.16-w*.1,.16+w*.1,r.x)*step(r.y,r.x+.001),mf=smoothstep(.5-w*.2,.5+w*.2,r.y)*(1.-smoothstep(.33-w*.09,.33+w*.09,r.z))*step(r.x,r.y);
 if(r.x>.05&&r.y>.05){mc=max(mc,smoothstep(.16,.3,r.x));}
 float cover=max(mc,mf);
 if(ground>.5){float sh=bi(H,p+vec2(-5.,-7.)).x*.5+bi(H,p+vec2(-9.,-12.)).x*.5;col=cg*(1.-.16*smoothstep(0.,.62,sh)*(1.-cover));}
 vec4 pic=un(textureLod(PB,X/S,0.));if(pic.a>0.)pic=un(texture(PB,X/S));
 float isP=smoothstep(.4,.6,r.w);
 {float nn=fbm(X*.16+3.)*.5+noise(X*1.7)*.5;vec2 m=n2*4.6+vec2(fbm(X*.05)-.5,fbm(X*.05+50.)-.5)*.3+vec2(noise(X*1.1)-.5,noise(X*1.1+50.)-.5)*.10;vec3 N=normalize(vec3(-m,1));float li=dot(N,L);
  vec3 c=cc*(.36+.86*li)*(.95+.1*nn);c=mix(c,cq,.10*smoothstep(3.,18.,length(u)));
  float gaps=1.-.45*smoothstep(.1,.6,r.z);vec3 pc=pic.rgb*(.62+.55*li+.0);c=mix(c,pc,isP)*gaps;
  col=mix(col,c,mc);al=max(al,mc);}
 if(mf>0.){float s=h.y;vec2 e=X*.22;float gr=noise(vec2(dot(X,vec2(.8,.6))*.10,dot(X,vec2(-.6,.8))*1.15)+fbm(e*.6)*2.);
  float wr=smoothstep(.02,.35,s);vec2 m=n2*3.+vec2(gr-.5,noise(X*.7+9.)-.5)*(.10+.5*wr);vec3 N=normalize(vec3(-m,1));float li=dot(N,L),sp=pow(max(dot(N,normalize(L+vec3(0,0,1))),0.),46.);
  vec3 c=cf*(.62+.6*li)*(.86+.28*gr)+vec3(.24,.25,.27)*sp+vec3(.10,.11,.13)*pow(max(li,0.),3.);c=mix(c,cf*2.1+.05,wr*.22*gr);
  float rim=smoothstep(.02,.4,r.z)+smoothstep(.95,.55,r.y);c=mix(c,mix(cf*1.9+.10,cf*.8,step(.4,cf.g)),min(rim,1.)*.5);
  vec3 pc=pic.rgb*(.66+.48*li)*(1.-.25*wr*gr)+sp*.12;c=mix(c,pc*(1.-.3*min(rim,1.)),isP);
  col=mix(col,c,mf);al=max(al,mf);}
 if(ground>.5){float gh=bi(R,p).x;float ln=1.-smoothstep(.0,w*.09+.012,abs(gh-.16));col=mix(col,col*.5,ln*.6*smoothstep(1.5,7.,length(u))*step(.02,at(R,p).x));} // 黏土原来的轮廓，它还记得
 // 颜料
 {vec4 mm=at(M,p);vec2 m=n2*3.4;vec3 N=normalize(vec3(-m,1));float li=dot(N,L),sp=pow(max(dot(N,normalize(L+vec3(0,0,1))),0.),40.);
  for(int i=0;i<2;i++){bool A=i==0;float a=A?q.x:q.y,k=smoothstep(.5-w*.22,.5+w*.22,a);if(k<=0.)continue;
   vec2 y=p-(A?mm.xy:mm.zw);vec3 c=A?ca:cb;float st=noise(vec2(y.x*.05+fbm(y*.05)*3.,y.y*.5));c*=.93+.14*st;c*=.52+.62*li;c+=sp*.10;
   vec4 pc=un(texture(PP,y/S));c=mix(c,pc.rgb*(.72+.39*li)+sp*.05,smoothstep(.4,.6,A?q.z:q.w)*step(.02,pc.a));
   c*=1.-.28*(1.-smoothstep(.5,.85,a));
   col=mix(col,c,k);al=max(al,k);}}
 // 寄生
 {float k=smoothstep(.13,.13+.05+w*.05,v.y);if(k>0.){vec2 m=n2*3.;vec3 N=normalize(vec3(-m,1));float li=dot(N,L);float a=v.z;
  float ring=.5+.5*sin(a*5.+v.y*9.+N.x*2.6-N.y*1.4);vec3 c=mix(cp,cq,smoothstep(.1,.9,ring)*smoothstep(.1,1.2,a));c=mix(c,cp*1.25+.08,smoothstep(.3,.5,v.y)*.5);
  c*=.5+.72*li;c*=mix(.55,1.,smoothstep(.13,.27,v.y));col=mix(col,c,k);al=max(al,k);}}
 // 墨、锈、霜、泡
 {vec4 n=bi(N,p);if(n.x+n.y+n.z+abs(n.w)>.02){vec3 N1=normalize(vec3(-n2*3.,1));float li=dot(N1,L),sp=pow(max(dot(N1,normalize(L+vec3(0,0,1))),0.),40.);
  if(n.z>.02){float g1=noise(p*.55)*.5+noise(p*1.7)*.3+noise(p*4.)*.2,k=smoothstep(.0,.13,n.z*1.35-g1*.8-.08)*max(cover,.0);vec3 c=mix(cr*.42,mix(cr,cr*1.35+.06,noise(p*.21)),smoothstep(.25,.75,g1))*(.45+.7*li);col=mix(col,c,k);}
  if(n.x>.02){float st=smoothstep(.03,.4,n.x),k=smoothstep(.5-w*.25,.5+w*.25,n.x);col*=mix(vec3(1),mix(vec3(1),cn,.4),st);vec3 c=cn*(.62+.5*li)*(.9+.2*noise(p*vec2(.35,.05)))+sp*.16;col=mix(col,c,k*.97);al=max(al,max(k,st*.3));}
  if(n.w>.01){vec3 vo=vor(p/8.);float k=smoothstep(.02,.02+w*.05+.02,n.w)*smoothstep(.05,.05+w*.12+.03,vo.y+.10*(1.-smoothstep(.45,.75,vo.x)));vec3 c=mix(cm*1.04,cm*.84+cq*.16,vo.z*vo.z)*(.42+.72*li);c*=mix(.7,1.,smoothstep(.78,.4,vo.x));
   if(vo.z>.80&&n.w>.2){vec2 e=-vD,ct=p+vD*8.,l=(look.xy-ct)/(length(look.xy-ct)+12.)*.13;float ph=fract(t*.13+vo.z*37.),op=.36*(1.-smoothstep(.0,.012,ph)*smoothstep(.045,.03,ph)),aa=.02+w*.1; // 有的泡会看你
    float ball=smoothstep(.36+aa,.36-aa,length(e))*smoothstep(-aa,aa,op-abs(e.y));vec2 q=e-l;vec3 ec=mix(vec3(.93,.92,.86),vec3(.93,.92,.86)*.7,smoothstep(.2,.38,length(e)));float ir=smoothstep(.24+aa,.24-aa,length(q));
    ec=mix(ec,mix(vec3(.80,.66,.26),cq*1.3+.1,smoothstep(.08,.24,length(q)))*(.85+.3*noise(vec2(atan(q.y,q.x)*7.,2.))),ir);ec=mix(ec,vec3(.05),smoothstep(aa,-aa,length(q*vec2(.5,1.5))-.085));ec+=smoothstep(.06,.03,length(q+vec2(.07,.08)))*.8;c=mix(c,ec,ball);}
   col=mix(col,c,k);al=max(al,k);}
  else if(n.w<-.02){vec3 vo=vor(p/8.);float k=smoothstep(.13,.03,vo.y)*min(1.,-n.w*1.6);col=mix(col,cm*(.55+.5*li),k*.9);al=max(al,k*.9);}
  if(n.y>.02){float a=needle(p);
   float k=smoothstep(-.02,.10,n.y*.75+a-1.03),hz=.20*smoothstep(.1,.8,n.y);vec3 ice=mix(vec3(.80,.83,.88),cp*.4+.6,.35);col=mix(col,ice*(.72+.34*li),hz);col=mix(col,vec3(.97,.98,1.)*(.70+.34*li+.3*(a-.6)),k*.92);al=max(al,max(k*.92,hz));}
 }}
 if(glass.w>.5){vec2 z=(p-glass.xy)/glass.z;float d=length(z);float in_=smoothstep(1.+px/glass.z,1.-px/glass.z,d);if(in_>0.){vec2 q=glass.xy+z*glass.z*(.80+.20*d*d*d);vec4 g=texture(G,q/S);
  float rim=smoothstep(.86,1.,d),hi=smoothstep(.90,.95,d)*smoothstep(1.,.96,d)*max(dot(normalize(z+1e-4),normalize(vec2(-.5,-.62))),0.);
  vec3 c=mix(cg*1.015,g.rgb,g.a)*(1.-.42*rim*rim)+hi*.55;float ga=max(g.a,max(rim*.5,.0));col=mix(col,c,in_);al=mix(al,ga,in_);}}
 col+=grain*.022;
 if(!inside){col=cg+grain*.022;al=0.;}
 o=ground>.5?vec4(col,1):vec4(col,al);}`,
    place: `uniform int what,to;uniform float th;void main(){vec2 p=gl_FragCoord.xy;vec2 q=p/S;
 if(to==0){vec4 c=textureLod(PB,q,1.);float l=dot(c.rgb/max(c.a,.01),vec3(.3,.59,.11));o=what==1||what==13?vec4(0,c.a,0,1):what==11?vec4(0,c.a*step(th*.85,l),0,1):vec4(c.a,0,0,1);}
 else if(to==1){vec4 c=textureLod(PP,q,1.);float l=dot(c.rgb/max(c.a,.01),vec3(.3,.59,.11)),m=smoothstep(th-.05,th+.05,l);o=vec4((1.-m)*c.a,m*c.a,1,1);}
 else if(to==3){vec4 n=texelFetch(N,ivec2(p),0),c=textureLod(PB,q,1.);float l=dot(c.rgb/max(c.a,.01),vec3(.3,.59,.11)),s=noise(p/13.+th*90.);
  if(what==11)n.x=max(n.x,c.a*(1.-step(th*.85,l)));if(what==12)n.y=max(n.y,step(.5,c.a)*smoothstep(.80,.84,s));if(what==13)n.z=max(n.z,step(.5,c.a)*smoothstep(.80,.84,s));if(what==14&&c.a>.5&&s>.80)n.w=1.;o=n;}
 else {q=p/z_/S;p/=z_;vec4 c=texelFetch(V,ivec2(gl_FragCoord.xy),0);float n=step(.93,hash(floor(p/3.)+th*900.))*step(.3,at(E,p).x);o=vec4(mix(c.x,.4,n),max(c.y,n*.6),c.z,0);}}`
  };
  const VS = `#version 300 es
void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0,1);}`;

  return function (canvas, W, Hh) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power', preserveDrawingBuffer: false });
    if (!gl) return null;
    const f32 = gl.getExtension('EXT_color_buffer_float'), half = f32 || gl.getExtension('EXT_color_buffer_half_float'), lin = gl.getExtension('OES_texture_float_linear');
    if (!half) return null;
    gl.getExtension('KHR_parallel_shader_compile');
    const fine = f32 && lin ? [gl.RGBA32F, gl.FLOAT] : [gl.RGBA16F, gl.HALF_FLOAT], coarse = [gl.RGBA16F, gl.HALF_FLOAT];
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const vs = sh(gl.VERTEX_SHADER, VS), prog = {};
    for (const n in PASS) { const p = gl.createProgram(), f = sh(gl.FRAGMENT_SHADER, HEAD + PASS[n]); gl.attachShader(p, vs); gl.attachShader(p, f); gl.linkProgram(p); prog[n] = { p, f, u: {} }; }
    for (const n in prog) { const q = prog[n]; if (!gl.getProgramParameter(q.p, gl.LINK_STATUS)) throw new Error(n + ': ' + (gl.getShaderInfoLog(q.f) || gl.getProgramInfoLog(q.p)));
      for (let i = 0, c = gl.getProgramParameter(q.p, gl.ACTIVE_UNIFORMS); i < c; i++) { const a = gl.getActiveUniform(q.p, i); q.u[a.name] = { l: gl.getUniformLocation(q.p, a.name), t: a.type }; } }
    gl.bindVertexArray(gl.createVertexArray());
    const tex = (w, h, [inner, type] = coarse) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texStorage2D(gl.TEXTURE_2D, 1, inner, w, h);
      for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
      const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, x, 0); return { x, fb, w, h }; };
    const KEEP = ['R', 'U', 'P', 'M', 'V', 'N'], kind = { U: fine, M: fine }, VZ = 1.5, wide = n => n === 'V' ? [W * VZ, Hh * VZ] : [W, Hh];
    const T = {}, spare = {};
    for (const n of KEEP) { T[n] = tex(...wide(n), kind[n]); spare[n] = tex(...wide(n), kind[n]); }
    const hw = W >> 2, hh = Hh >> 2; T.B = tex(hw, hh); spare.B = tex(hw, hh); T.E = tex(W >> 1, Hh >> 1); T.H = tex(W, Hh); T.U0 = tex(W, Hh, fine);
    let pics = Math.floor(Date.now() / 10); const LEN = { U: [0, 1, 2, 3], M: [0, 1, 2, 3] }; // 这两层记的是“挪了多远”，换尺寸时要跟着缩放
    const picture = src => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D);
      for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); return { x, src, id: ++pics }; };
    const none = document.createElement('canvas'); none.width = none.height = 1; const nopic = picture(none);
    T.PB = nopic; T.PP = nopic; const GZ = 2, olds = [0, 1].map(() => tex(W * GZ, Hh * GZ, [gl.RGBA8])); T.G = olds[0]; let glass = [0, 0, 1, 0], turn = 0;
    let U = { knob: [1, 1, 1] }; // 这块台面的脾气
    const run = (name, out, vals = {}, w, h) => { const q = prog[name]; gl.useProgram(q.p); gl.bindFramebuffer(gl.FRAMEBUFFER, out ? out.fb : null); gl.viewport(0, 0, w || out.w, h || out.h); let unit = 0;
      for (const n in q.u) { const { l, t } = q.u[n]; const v = n in vals ? vals[n] : n === 'S' ? [W, Hh] : n === 'glass' ? glass : n === 'z_' ? (out && (out === T.V || out === spare.V) ? VZ : 1) : n in T ? T[n] : U[n];
        if (t === gl.SAMPLER_2D) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v.x); gl.uniform1i(l, unit++); }
        else if (v === undefined) continue; else if (t === gl.FLOAT) gl.uniform1f(l, v); else if (t === gl.INT) gl.uniform1i(l, v); else gl['uniform' + v.length + 'fv'](l, v); }
      gl.drawArrays(gl.TRIANGLES, 0, 3); };
    const into = (n, pass, vals) => { run(pass, spare[n], vals); const a = T[n]; T[n] = spare[n]; spare[n] = a; };
    const wipe = (n, c = [0, 0, 0, 0]) => { gl.bindFramebuffer(gl.FRAMEBUFFER, T[n].fb); gl.clearColor(...c); gl.clear(gl.COLOR_BUFFER_BIT); };
    const smell = () => { run('down', T.B); run('blur', spare.B, { T: T.B, dir: [1, 0] }); run('blur', T.B, { T: spare.B, dir: [0, 1] }); run('edge', T.E); };
    const past = [], pool = [];
    let ticks = 0;
    const me = {
      gl, W, H: Hh, setTemper(x) { U = { ...U, ...x }; },
      clear() { wipe('R'); wipe('U'); wipe('P'); wipe('M'); wipe('N'); wipe('V', [1, 0, 0, 0]); wipe('B'); T.PB = T.PP = nopic; U.picHost = 0; },
      lay(what, ln, pen) { const to = what < 2 ? [0] : what < 4 || what === 7 ? [1] : what === 4 ? [2] : what > 10 ? [3] : what === 6 ? [0, 1, 3] : [0, 1, 2, 3]; for (const k of to) into('RPVN'[k], 'lay', { ln, pen, what, to: k }); },
      push(ln, pen, cut = 0) { const v = { ln, pen, cut }; for (const [n, add] of [['U', [1, 1, 0, 0]], ['M', [1, 1, 1, 1]], ['P', [0, 0, 0, 0]], ['V', [0, 0, 0, 0]], ['N', [0, 0, 0, 0]]]) into(n, 'push', { melt: n === 'N' ? 1 : 0, ...v, T: T[n], add }); },
      pour(dir, k) { const v = { ln: [0, 0, ...dir], pen: [1, k, 1], cut: 2 }; for (const [n, add] of [['M', [1, 1, 1, 1]], ['P', [0, 0, 0, 0]], ['V', [0, 0, 0, 0]], ['N', [0, 0, 0, 0]]]) into(n, 'push', { melt: n === 'N' ? 1 : 0, ...v, T: T[n], add }); },
      step() { ticks = (ticks + 1) % 997; U.t = (U.t || 0) + 1 / 30; U.tick = ticks; run('copy', T.U0, { T: T.U }); for (let i = 0; i < 5; i++) into('U', 'relax'); into('R', 'tear'); into('R', 'tear'); smell(); 
        run('flow', spare.M, { maps: 1 }); run('flow', spare.P, { maps: 0 }); for (const n of 'MP') { const a = T[n]; T[n] = spare[n]; spare[n] = a; }
        into('N', 'more');
        for (let i = 0; i < 5; i++) into('V', 'grow', { first: i ? 0 : 1 }); },
      draw(w, h, view) { run('high', T.H); run('show', null, { view, out_: [w, h], flip: 1, ground: 1, seed: ticks % 2 ? 0 : 0 }, w, h); },
      // 大图：一条一条画，显卡不会卡死
      picture(scale, ground) { const w = Math.round(W * scale), h = Math.round(Hh * scale), c = document.createElement('canvas'); c.width = w; c.height = h; const q = c.getContext('2d'), n = Math.min(h, 512); const x = gl.createTexture(), fb = gl.createFramebuffer();
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, x); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, n); run('high', T.H);
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, x, 0);
        for (let y = 0; y < h; y += n) { run('show', { fb, w, h: n }, { view: [0, y / scale, 1 / scale, 1 / scale], out_: [w, n], flip: 0, ground: ground ? 1 : 0, seed: 0 }); const im = q.createImageData(w, n); gl.readPixels(0, 0, w, n, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(im.data.buffer)); q.putImageData(im, 0, y); }
        gl.deleteFramebuffer(fb); gl.deleteTexture(x); return c; },
      remember() { turn ^= 1; run('high', T.H); run('show', olds[turn], { view: [0, 0, 1 / GZ, 1 / GZ], out_: [W * GZ, Hh * GZ], flip: 0, ground: 0, seed: 0, glass: [0, 0, 1, 0], G: nopic }); T.G = olds[turn ^ 1]; },
      set glass(g) { glass = g; }, get glass() { return glass; },
      place(src, what, th) { if (what === 2) { T.PP = picture(src); wipe('M'); into('P', 'place', { what, to: 1, th }); return; }
        T.PB = picture(src); wipe('U'); into('R', 'place', { what, to: 0, th }); if (what > 10) into('N', 'place', { what, to: 3, th }); if (what === 4) { U.picHost = 1; smell(); into('V', 'place', { what, to: 2, th }); } },
      mark() { const s = past.length >= 5 ? past.shift() : pool.pop() || Object.fromEntries(KEEP.map(n => [n, tex(...wide(n), kind[n])])); for (const n of KEEP) run('copy', s[n], { T: T[n] }); s.PB = T.PB; s.PP = T.PP; s.host = U.picHost; past.push(s); },
      back() { const s = past.pop(); if (!s) return false; for (const n of KEEP) run('copy', T[n], { T: s[n] }); T.PB = s.PB; T.PP = s.PP; U.picHost = s.host; pool.push(s); return true; },
      forget() { const s = past.pop(); if (s) pool.push(s); },
      get marks() { return past.length; },
      // 自动存用：台面上每一层都读下来，存成 16 位整数；放回来时尺寸可以不一样（手机转过来了）
      save() { const o = {}; for (const n of KEEP) { const a = me.peek(n); let m = 1e-6; for (let i = 0; i < a.length; i++) { const v = Math.abs(a[i]); if (v > m && v < 1e9) m = v; } const b = new Int16Array(a.length), k = 32767 / m; for (let i = 0; i < a.length; i++) b[i] = a[i] * k; o[n] = { b, m, w: T[n].w, h: T[n].h }; } return gl.isContextLost() ? null : { layers: o, W, H: Hh, t: U.t, ticks, host: U.picHost || 0, glass, pics: ['PB', 'PP'].map(n => (T[n] === nopic ? null : { id: T[n].id, src: T[n].src })) }; },
      load(d, pb, pp) { const s = Math.min(W / d.W, Hh / d.H); for (const n of KEEP) { const { b, m, w, h } = d.layers[n], t = T[n], z = n === 'V' ? VZ : 1, a = new Float32Array(t.w * t.h * 4), same = t.w === w && t.h === h, ox = (W - d.W * s) / 2 * z, oy = (Hh - d.H * s) / 2 * z;
          if (n === 'V') for (let i = 0; i < a.length; i += 4) a[i] = 1; for (let y = 0; y < t.h; y++) for (let x = 0; x < t.w; x++) { const X = same ? x : Math.floor((x + .5 - ox) / s), Y = same ? y : Math.floor((y + .5 - oy) / s); if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const p = (Y * w + X) * 4, q = (y * t.w + x) * 4; for (let c = 0; c < 4; c++) a[q + c] = b[p + c] / 32767 * m; if (!same && LEN[n]) for (const c of LEN[n]) a[q + c] *= s; }
          gl.bindTexture(gl.TEXTURE_2D, t.x); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, t.w, t.h, gl.RGBA, gl.FLOAT, a); }
        const move = i => { if (!i) return nopic; if (d.W === W && d.H === Hh && i.getContext) return picture(i); const k = 1792 / Math.max(W, Hh), c = document.createElement('canvas'), x = c.getContext('2d'); c.width = Math.round(W * k); c.height = Math.round(Hh * k); x.imageSmoothingQuality = 'high'; x.drawImage(i, (W - d.W * s) / 2 * k, (Hh - d.H * s) / 2 * k, d.W * s * k, d.H * s * k); return picture(c); };
        T.PB = move(pb); T.PP = move(pp); U.picHost = d.host; U.t = d.t; ticks = d.ticks; glass = [0, 0, 1, 0]; smell(); },
      peek(n) { const t = T[n], a = new Float32Array(t.w * t.h * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.readPixels(0, 0, t.w, t.h, gl.RGBA, gl.FLOAT, a); return a; }
    };
    me.clear(); return me;
  };
})();
