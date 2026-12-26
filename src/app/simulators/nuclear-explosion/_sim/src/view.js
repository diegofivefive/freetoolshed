// The 3D model: ground, buildings, blast front, fireball and cloud. 1 unit = 1 km, y up, north = -z.
(function () {
"use strict";
const T = THREE, E = Engine, FXW = 1024, RM = 150; // effects table: reach in km
const COMMON = `
precision highp float; precision highp sampler2D; precision highp sampler3D;
uniform sampler2D uFx; uniform vec3 uGz; uniform float uT, uFlash, uFront, uHeat, uFire, uDay; uniform vec3 uBall;
vec4 fx(float r){ return texture(uFx, vec2(sqrt(clamp(r/${RM}.0,0.,1.)),.5)); }
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vnoise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ return .5*vnoise(p)+.3*vnoise(p*2.1+7.)+.2*vnoise(p*4.3+3.); }
vec3 tone(vec3 c){ c=max(c,0.); return pow(c/(c+.62)*1.12, vec3(1./1.9)); }
float dust(vec4 f,float t,vec2 p){ float a=t-f.y; if(a<0.) return 0.; float n=fbm(p*2.6+vec2(t*.03,0.)); return smoothstep(1.5,7.,f.x)*(1.-exp(-a*1.6))*exp(-a/110.)*smoothstep(.18,.75,n+.12); }
const vec3 DUST=vec3(.2,.165,.13);
uniform vec2 uDown,uDirty; uniform float uFallOn;
float plume(vec2 k){ // dirty bomb: a simple Gaussian plume, same formula as engine.js
  float x=dot(k,uDown)*1000., y=(k.x*uDown.y-k.y*uDown.x)*1000.; if(x<=20.) return 0.;
  float sy=.08*x/sqrt(1.+.0001*x), sz=.06*x/sqrt(1.+.0015*x);
  return (uDirty.x/uDirty.y)*exp(-.5*(y/sy)*(y/sy))/(sy*sz*uDirty.y)/1000.;
}
vec4 trace(vec2 g){ // dirty bomb dust that has arrived: colour and strength
  float t=uT/3600., ta=length(g)*1000./(uDirty.y/3.6)/3600., lv=log(max(plume(g)*step(.0003,t)*smoothstep(ta*.75,ta*1.05,t),1e-9))/2.302585+3.;
  return vec4(lv>3.?vec3(1.,.93,.78):lv>2.?vec3(.98,.62,.26):lv>1.?vec3(.78,.31,.16):vec3(.42,.17,.16), lv<0.?0.:.6*uFallOn); }
vec3 skyCol(vec3 bg,vec2 d,float h){ vec3 c=mix(bg,vec3(.012,.018,.032),smoothstep(0.,.5,h)); return c+vec3(.12,.06,.028)*exp(-h*10.)*(.55+.45*dot(normalize(d+1e-5),vec2(-.9,-.42))); }
`;
const GROUND_FS = COMMON + `
in vec3 vP; out vec4 o; uniform sampler2D uNear,uFar,uMid,uReg; uniform float uCam; uniform vec4 uRings[7]; uniform vec3 uRingCol[7]; uniform float uRingOn, uPx, uFog;
uniform vec4 uF1,uF2,uF3; uniform vec3 uBg;
float cdf(float x){ x=clamp(x,-4.,4.); return .5*(1.+tanh(.8*x+.0712*x*x*x)); }
float rate1(vec2 k){ // WSEG-10 dose rate at one hour, same formula as engine.js
  float x=dot(k,uDown)/1.609344, y=(k.x*uDown.y-k.y*uDown.x)/1.609344;
  float W=uF1.x,s02=uF1.y,sx=uF1.z,Tc=uF1.w,L0=uF2.x,L=uF2.y,n=uF2.z,P=uF2.w,a1=uF3.x,sh=uF3.y,shear=uF3.z,src=uF3.w;
  float u=x+2.*sx, au=abs(u), k1=sx*Tc*sh*shear, k2=u*L0*Tc*sh*shear/(L*L);
  float sy=sqrt(s02*min(1.+8.*au/L,4.)+2.*k1*k1/(L*L)+k2*k2);
  float a2=1./(1.+P*(1.-cdf(2.*x/W))), q=y/(a2*sy);
  return src*cdf(L0/L*x/(sx*a1))*exp(-pow(abs(x)/L,n))*exp(-.5*q*q)/(2.5066*sy);
}
float arrive(vec2 k){ float x=max(dot(k,uDown)/1.609344,-2.*uF1.z),sx2=uF1.z*uF1.z,L02=uF2.x*uF2.x,L=uF2.y,u=x+2.*uF1.z; float d=L02+.5*sx2; return sqrt(.25+L02*u*u*uF1.w*uF1.w/(L*L*d)+2.*sx2/d); }
float line(float d,float w){ float f=max(fwidth(d),1e-6); return 1.-smoothstep(w*.5,w*.5+1.,abs(d)/f); }
void main(){
  vec2 p=vP.xz, ll=vec2(p.x,-p.y); float a;
  vec3 c=texture(uReg,ll/3200.+.5).rgb; if(max(abs(ll.x),abs(ll.y))>1598.) c=vec3(.067,.118,.165);
  a=max(abs(ll.x),abs(ll.y)); c=mix(c,texture(uMid,ll/400.+.5).rgb,(1.-smoothstep(185.,199.,a))*(1.-smoothstep(900.,1500.,uCam))); c=mix(c,texture(uFar,ll/64.+.5).rgb,(1.-smoothstep(25.,31.5,length(ll)))*(1.-smoothstep(110.,260.,uCam))); c=mix(c,texture(uNear,ll/14.+.5).rgb,(1.-smoothstep(6.,7.,a))*(1.-smoothstep(45.,100.,uCam)));
  c=pow(c,vec3(2.05))*2.5; bool water=c.b>c.r*1.25; if(water) c*=vec3(.8,.72,.62); 
  vec2 g=p-uGz.xz; float r=length(g); vec4 f=fx(r); float hit=step(f.y,uT)*step(.0001,uT);
  // char from heat, then wreckage once the front has passed
  float ch=smoothstep(4.,22.,f.z*uHeat); float wr=hit*smoothstep(1.5,9.,f.x);
  float n=fbm(p*9.);
  if(!water){ c=mix(c,vec3(.035,.03,.027)*(1.+n),ch*.75); c=mix(c,vec3(.05,.042,.036)*(.3+1.4*n),wr*.88); c*=1.-.72*smoothstep(12.,60.,f.x)*hit; }
  vec3 L=uBall-vP; float ld=length(L); float lit=uFlash*(.2+max(L.y,0.)/ld)*smoothstep(.0,9.,f.z+uFlash*.02);
  vec3 col=c*(uDay+ (water?.1:0.)) + c*vec3(1.,.86,.66)*lit*7.;
  if(!water){ float em=smoothstep(8.,18.,f.z)*uFire*(1.-smoothstep(30.,90.,f.x)); float s=vnoise(p*34.+vec2(uT*.02,0.)); float s2=vnoise(p*7.); col+=vec3(1.1,.2,.02)*em*smoothstep(.62,.95,s)*(.35+s2); }
  if(uDirty.x>0.&&!water) c*=1.-.85*step(.0001,uT)*exp(-r*r/.0008)*(.6+.4*n); // soot where it went off
  float d=dust(f,uT,p); col=mix(col,DUST*(uDay+uFlash*2.+.12)*1.35*(.7+.6*n),d*.85);
  // the front on the ground
  float w=max(min(uFront*.035,.11),uPx*1.5); float b=(uFront-r)/w; if(uFront>0.&&uT<400.) col+=vec3(.95,.86,.74)*exp(-b*b*2.)*.6*smoothstep(.15,3.,f.x);
  if(uFallOn>.01){
    bool dy=uDirty.x>0.; float t=uT/3600., r1=dy?plume(g):rate1(g), ta=dy?length(g)*1000./(uDirty.y/3.6)/3600.:arrive(g);
    float now=t>.0003? r1*(dy?1.:pow(max(t,.5),-1.2))*smoothstep(ta*.75,ta*1.05,t):0.;
    float lv=log(max(now,1e-9))/2.302585+(uDirty.x>0.?3.:0.); // decades of R/h
    vec3 fc=lv>3.?vec3(1.,.93,.78):lv>2.?vec3(.98,.62,.26):lv>1.?vec3(.78,.31,.16):vec3(.42,.17,.16);
    float al=lv<0.?0.:.74; col=mix(col,fc*(water?.55:.7),al*.8*uFallOn);
    float h1=log(max(r1,1e-9))/2.302585-1.+(uDirty.x>0.?3.:0.); col=mix(col,vec3(.75,.88,1.),line(h1,1.6)*.9*(dy?step(ta,t)*uFallOn:1.));
  }
  col=mix(col,skyCol(uBg,vP.xz-cameraPosition.xz,0.)*(1.+uFlash*6.),smoothstep(.35,1.,length(vP-cameraPosition)/uFog));
  col=tone(col);
  for(int i=0;i<7;i++){ vec4 R=uRings[i]; if(R.x<=0.) continue; float k=line(r-R.x,R.y)*uRingOn; if(R.z>.5) k*=step(.45,fract(atan(g.y,g.x)*R.z)); col=mix(col,uRingCol[i],k); }
  o=vec4(col,1.);
}`;
const BLD_VS = COMMON + `
in vec3 position,normal; in vec2 iPos; in vec4 iDim; uniform mat4 modelViewMatrix,projectionMatrix; uniform float uBld;
out vec3 vC; out vec3 vW; flat out float vD;
void main(){
  float h=iDim.w*255./10.7; h=h*h/1000.; vec2 wd=iDim.xy*255./12.; wd=wd*wd/1000.; float a=iDim.z*255./256.*3.14159265;
  vec2 c=vec2(iPos.x,-iPos.y)/1000., g=c-uGz.xz; float r=length(g); vec4 f=fx(r); float rnd=hash(iPos);
  float strong=h>.035?14.:h>.014?9.:5.; float dm=smoothstep(.5,1.3,f.x/(strong*(.75+.5*rnd)));
  float age=max(uT-f.y,0.)*step(.0001,uT); float fall=1.-exp(-pow(age/(1.2+h*22.),2.)); float k=dm*fall;
  float H=h*(1.-k*(.8+.17*rnd))*uBld; 
  vec3 q=position; q.xz*=wd*(1.+.12*k); q.y=(q.y+.5)*H;
  float lean=k*(rnd-.3)*.35; q.xz+=normalize(g+1e-4)*q.y*lean*0.;
  float ca=cos(a),sa=sin(a); vec3 p=vec3(q.x*ca+q.z*sa,q.y,-q.x*sa+q.z*ca); vec3 n=vec3(normal.x*ca+normal.z*sa,normal.y,-normal.x*sa+normal.z*ca);
  p.x+=c.x; p.z+=c.y;
  vec3 base=mix(vec3(.30,.275,.25),vec3(.46,.43,.39),smoothstep(.02,.2,h))*(.82+.36*rnd);
  float up=position.y+.5; float ch=smoothstep(5.,20.,f.z*uHeat);
  base=mix(base,vec3(.03,.026,.023)*(.6+.9*rnd),max(ch*.55,k*.9)); base*=mix(.55,1.,up);
  vec3 sun=normalize(vec3(-.75,.5,-.35)); float sl=.34+.78*max(dot(n,sun),0.);
  vec3 L=uBall-p; float ld=length(L); float nl=max(dot(n,L)/ld,0.);
  vec3 col=base*vec3(1.02,.98,.94)*sl*uDay*1.3+base*vec3(1.,.86,.66)*(.12+nl)*uFlash*9.*smoothstep(0.,9.,f.z+uFlash*.02);
  float em=smoothstep(8.,18.,f.z)*uFire*(1.-smoothstep(30.,90.,f.x)); col+=vec3(1.,.19,.02)*em*step(.8,fract(rnd*7.3))*(.35+.4*sin(uT*.7+rnd*50.)*.5+.2)*(1.-up*.6);
  col=mix(col,DUST*(uDay+uFlash*2.+.12)*1.35,dust(f,uT,p.xz)*.85*(1.-.35*up));
  if(uDirty.x>0.&&uFallOn>.01){ vec4 q=trace(g); col=mix(col,q.rgb*.7*mix(.45,1.,up),q.a*.85); }
  vC=col; vW=p; vD=k; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`;
const BLD_FS = COMMON + `in vec3 vC,vW; flat in float vD; out vec4 o; uniform vec3 uBg; uniform float uFog; void main(){ o=vec4(tone(mix(vC,skyCol(uBg,vW.xz-cameraPosition.xz,0.)*(1.+uFlash*6.),smoothstep(.35,1.,length(vW-cameraPosition)/uFog))),1.); }`;
const SKY_FS = COMMON + `in vec3 vP; out vec4 o; uniform vec3 uBg; void main(){ vec3 d=normalize(vP-cameraPosition); float h=max(d.y,0.); vec3 c=skyCol(uBg,d.xz,h); vec3 L=normalize(uBall-cameraPosition); float g=max(dot(d,L),0.); c*=1.+uFlash*6.; c+=vec3(1.,.8,.55)*uFlash*(pow(g,6.)*.7+pow(g,60.)*2.5); o=vec4(tone(c),1.); }`;
const BALL_FS = COMMON + `in vec3 vP; out vec4 o; uniform float uHot,uBallR; void main(){ vec3 v=normalize(cameraPosition-vP), n=normalize(vP-uBall); float f=max(dot(v,n),0.); float k=uHot; vec3 c=mix(vec3(1.1,.22,.03),mix(vec3(2.6,1.5,.6),vec3(5.,4.7,4.3),smoothstep(.45,1.,k)),smoothstep(.0,.5,k)); float nn=fbm(vP.xy/uBallR*3.+uT*.1)*.6+fbm(vP.zy/uBallR*3.)*.4; c*=mix(.45+1.1*nn,1.,smoothstep(.2,.7,k)); float a=smoothstep(0.,.35,f)*clamp(k*6.,0.,1.); o=vec4(tone(c)*a,a); }`;
const DOME_FS = COMMON + `in vec3 vP; out vec4 o; uniform float uDomeA; uniform vec3 uDomeC; void main(){ if(vP.y<0.) discard; vec3 v=normalize(cameraPosition-vP), n=normalize(vP-uDomeC); float f=1.-abs(dot(v,n)); float a=(pow(f,5.)*.5+.02)*uDomeA; o=vec4(vec3(.86,.92,1.)*a,a); }`;
const CLOUD_FS = COMMON + `
in vec3 vP; out vec4 o; uniform sampler3D uN; uniform vec4 uC; uniform vec4 uC2; uniform vec3 uBox; uniform float uCloudA,uGlow,uSteps;
// uC: top height, head centre height, ring radius, tube radius; uC2: stem radius, vertical squash, roll, stem strength
float dens(vec3 p){
  vec3 q=p-vec3(uGz.x,0.,uGz.z); float rr=length(q.xz); float s=1./max(uC.w,.05);
  vec2 t=vec2(rr-uC.z,(q.y-uC.y)*uC2.y); float ang=uC2.z; float cs=cos(ang),sn=sin(ang);
  vec2 tr=mat2(cs,-sn,sn,cs)*t; vec2 dir=rr>1e-4?q.xz/rr:vec2(1,0);
  vec3 nq=vec3(dir*(uC.z+tr.x),tr.y).xzy*s*.23; 
  float n=texture(uN,nq).r*.55+texture(uN,nq*2.7+.3).r*.3+texture(uN,nq*6.1).r*.17;
  float d=length(t)/uC.w; float cy=(q.y-uC.y-uC.w*.12/uC2.y)*uC2.y/uC.w; float cap=length(vec2(rr/(uC.z+uC.w*.5),cy>0.?cy/1.3:cy/.75)); d=min(d,cap*1.04);
  float bg=texture(uN,vec3(q.x,q.y*1.3,q.z)*s*.11+.17).r;
  float head=smoothstep(1.08,.5,d+(n-.5)*1.25+(bg-.5)*.8);
  float hy=clamp(q.y/uC.y,0.,1.); float sr=uC2.x*(.8+2.6*pow(1.-hy,9.)+.5*(1.-hy)+1.1*pow(hy,5.)); vec3 sq=vec3(q.x,q.y-uT*.04,q.z)/uC2.x*.16;
  float sn2=texture(uN,sq).r*.65+texture(uN,sq*2.9).r*.35; float stem=smoothstep(1.05,.4,rr/sr+(sn2-.5)*1.7)*step(q.y,uC.y)*uC2.w*step(0.,q.y);
  return max(head,stem*.85);
}
void main(){
  vec3 ro=cameraPosition, rd=normalize(vP-ro); vec3 lo=vec3(uGz.x-uBox.x,0.,uGz.z-uBox.x), hi=vec3(uGz.x+uBox.x,uBox.y,uGz.z+uBox.x);
  vec3 a=(lo-ro)/rd,b=(hi-ro)/rd; vec3 mn=min(a,b),mx=max(a,b); float t0=max(max(mn.x,mn.y),max(mn.z,0.)),t1=min(mx.x,min(mx.y,mx.z)); if(t1<=t0) discard;
  float st=(t1-t0)/uSteps; float t=t0+st*hash(gl_FragCoord.xy); vec3 c=vec3(0.); float al=0.; vec3 sun=normalize(vec3(-.75,.5,-.35)); float k=6./max(uC.w,.05);
  for(int i=0;i<72;i++){ if(float(i)>=uSteps||al>.98) break; vec3 p=ro+rd*t; float d=dens(p);
    if(d>.01){ float s1=dens(p+sun*uC.w*.35), s2=dens(p+sun*uC.w*.9); float sh=exp(-(s1*1.5+s2*1.3)); float hy=clamp(p.y/uC.x,0.,1.);
      vec3 alb=mix(vec3(.34,.27,.21),vec3(.62,.57,.52),smoothstep(.1,.85,hy)); vec3 l=alb*(vec3(1.05,.88,.72)*sh*1.0+vec3(.12,.145,.185)*(.45+hy))*(uDay+.05);
      vec3 q=p-vec3(uGz.x,uC.y,uGz.z); float core=exp(-pow(length(vec2(length(q.xz)-uC.z*.8,q.y*uC2.y))/(uC.w*.7),2.)); l+=vec3(2.4,.75,.16)*uGlow*core*(.25+d);
      l+=alb*uFlash*1.2; float da=1.-exp(-d*k*st*.55); c+=l*da*(1.-al); al+=da*(1.-al); }
    t+=st; }
  al*=uCloudA; o=vec4(tone(c)*al*1.,al); if(al<.004) discard;
}`;
const PUFF_FS = COMMON + `
in vec3 vP; out vec4 o; uniform sampler3D uN; uniform vec4 uPf,uPf2; uniform vec3 uLo,uHi; // smoke from an ordinary explosion: no ring, no stem
float dens(vec3 p){
  float hy=clamp(p.y/uPf.w,0.,1.); vec2 c=uPf.xy+uDown*uPf2.z*(hy-.4); vec2 g=p.xz-c; float al=dot(g,uDown), ac=g.x*uDown.y-g.y*uDown.x;
  float w=uPf.z*(.7+.45*hy); vec3 s=vec3(p.x-uPf.x,p.y,p.z-uPf.y)/uPf.z; 
  float n=texture(uN,s*.21+vec3(0.,-uT*.004,0.)).r*.6+texture(uN,s*.6+.3).r*.3+texture(uN,s*1.5).r*.15;
  float d=length(vec3(al/(w*uPf2.w),ac/w,max(p.y-uPf.w*.45,0.)/(uPf.w*.55)));
  return smoothstep(1.05,.35,d+(n-.52)*1.7);
}
void main(){
  vec3 ro=cameraPosition, rd=normalize(vP-ro); vec3 a=(uLo-ro)/rd,b=(uHi-ro)/rd; vec3 mn=min(a,b),mx=max(a,b); float t0=max(max(mn.x,mn.y),max(mn.z,0.)),t1=min(mx.x,min(mx.y,mx.z)); if(t1<=t0) discard;
  float st=(t1-t0)/36.; float t=t0+st*hash(gl_FragCoord.xy); vec3 c=vec3(0.); float al=0.; vec3 sun=normalize(vec3(-.75,.5,-.35)); float k=uPf2.x*4.5/uPf.z;
  for(int i=0;i<36;i++){ if(al>.98) break; vec3 p=ro+rd*t; float d=dens(p);
    if(d>.01){ float sh=exp(-dens(p+sun*uPf.z*.45)*1.6); vec3 l=mix(vec3(.2,.18,.165),vec3(.42,.385,.35),clamp(p.y/uPf.w,0.,1.))*(vec3(1.05,.92,.8)*sh+vec3(.16,.17,.19))*(uDay+.1); l+=vec3(2.6,.9,.2)*uPf2.y*exp(-length(vec3(p.x-uGz.x,p.y,p.z-uGz.z))/.022);
      float da=1.-exp(-d*k*st); c+=l*da*(1.-al); al+=da*(1.-al); }
    t+=st; }
  if(al<.004) discard; o=vec4(tone(c)*al,al);
}`;
const VS = `in vec3 position; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; out vec3 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;

function noise3(N) { // tiling fractal noise
  const out = new Uint8Array(N * N * N); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const oct = [4, 8, 16].map((m) => { const g = new Float32Array(m * m * m); for (let i = 0; i < g.length; i++) g[i] = rnd(); return [m, g]; }), sm = (f) => f * f * (3 - 2 * f), v = new Float32Array(out.length); let lo = 9, hi = 0;
  for (let z = 0, i = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, i++) { let s = 0, w = 0.55;
    for (const [m, g] of oct) { const X = x / N * m, Y = y / N * m, Z = z / N * m, a = X | 0, b = Y | 0, c = Z | 0, u = sm(X - a), t = sm(Y - b), q = sm(Z - c), G = (i, j, k) => g[((k % m) * m + (j % m)) * m + (i % m)], L = (a, b, k) => a + (b - a) * k;
      s += w * L(L(L(G(a, b, c), G(a + 1, b, c), u), L(G(a, b + 1, c), G(a + 1, b + 1, c), u), t), L(L(G(a, b, c + 1), G(a + 1, b, c + 1), u), L(G(a, b + 1, c + 1), G(a + 1, b + 1, c + 1), u), t), q); w *= 0.5; }
    v[i] = s; lo = Math.min(lo, s); hi = Math.max(hi, s); }
  for (let i = 0; i < v.length; i++) out[i] = 255 * (v[i] - lo) / (hi - lo); return out;
}

window.makeView = function (canvas) {
  const gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" }); gl.outputColorSpace = T.LinearSRGBColorSpace; gl.toneMapping = T.NoToneMapping; gl.sortObjects = true; gl.setClearColor(0x0b0a09);
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(42, 1, 0.01, 1000), ctl = new T.OrbitControls(cam, canvas);
  ctl.enableDamping = true; ctl.dampingFactor = 0.12; ctl.maxPolarAngle = 1.545; ctl.minDistance = 0.4; ctl.maxDistance = 3600; ctl.zoomToCursor = false;
  const fxData = new Uint16Array(FXW * 4), fxTex = new T.DataTexture(fxData, FXW, 1, T.RGBAFormat, T.HalfFloatType); fxTex.minFilter = fxTex.magFilter = T.LinearFilter; fxTex.needsUpdate = true;
  const blank = new T.DataTexture(new Uint8Array([58, 53, 48, 255]), 1, 1); blank.needsUpdate = true;
  const n3 = new T.Data3DTexture(noise3(40), 40, 40, 40); n3.format = T.RedFormat; n3.minFilter = n3.magFilter = T.LinearFilter; n3.wrapS = n3.wrapT = n3.wrapR = T.RepeatWrapping; n3.unpackAlignment = 1; n3.needsUpdate = true;
  const V3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), V4 = (...a) => new T.Vector4(...a);
  const U = { uFx: fxTex, uGz: V3(), uT: 0, uFlash: 0, uFront: 0, uHeat: 0, uFire: 0, uDay: 0.62, uBall: V3(0, 1, 0), uNear: blank, uFar: blank, uReg: blank, uMid: blank, uCam: 5, uBld: 1, uRings: Array.from({ length: 7 }, () => V4()), uRingCol: Array.from({ length: 7 }, () => V3(1, 1, 1)), uRingOn: 0, uFallOn: 0, uPx: 0.01, uFog: 200, uF1: V4(1, 1, 1, 1), uF2: V4(1, 1, 1, 1), uF3: V4(1, 1, 1, 0), uDirty: new T.Vector2(0, 16), uDown: new T.Vector2(1, 0), uBg: V3(0.05, 0.047, 0.052), uHot: 0, uBallR: 1, uDomeA: 0, uDomeC: V3(), uN: n3, uC: V4(1, 1, 1, 1), uC2: V4(1, 1, 0, 1), uBox: V3(1, 1, 1), uCloudA: 0, uGlow: 0, uSteps: 44, uGrow: 1, uPf: V4(0, 0, 0.05, 0.1), uPf2: V4(0, 0, 0, 1), uLo: V3(), uHi: V3() };
  const uni = {}; for (const k in U) uni[k] = { value: U[k] };
  const mat = (vs, fs, o = {}) => new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: vs, fragmentShader: fs.replace("precision highp sampler3D;", "precision highp sampler3D; uniform vec3 cameraPosition;"), uniforms: uni, ...o });
  const pre = { transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor };
  const sky = new T.Mesh(new T.SphereGeometry(1, 32, 24), mat(VS, SKY_FS, { side: T.BackSide, depthWrite: false, depthTest: false })); sky.renderOrder = -5; sky.frustumCulled = false; scene.add(sky);
  const pg = new T.PlaneGeometry(9000, 9000); pg.rotateX(-Math.PI / 2); const ground = new T.Mesh(pg, mat(VS, GROUND_FS)); ground.frustumCulled = false; scene.add(ground);
  const bmat = mat(BLD_VS, BLD_FS); let blds = null;
  const ball = new T.Mesh(new T.SphereGeometry(1, 48, 32), mat(VS, BALL_FS, pre)); ball.renderOrder = 4; scene.add(ball);
  const dome = new T.Mesh(new T.SphereGeometry(1, 64, 40), mat(VS, DOME_FS, { ...pre, side: T.DoubleSide })); dome.renderOrder = 3; scene.add(dome);
  const cloud = new T.Mesh(new T.BoxGeometry(1, 1, 1), mat(VS, CLOUD_FS, { ...pre, side: T.BackSide, depthTest: false })); cloud.renderOrder = 5; cloud.frustumCulled = false; scene.add(cloud);
  const puff = new T.Mesh(new T.BoxGeometry(1, 1, 1), mat(VS, PUFF_FS, { ...pre, side: T.BackSide, depthTest: false })); puff.renderOrder = 5; puff.frustumCulled = false; puff.visible = false; scene.add(puff);
  let recs = null, front = null, bomb = null, ratio = Math.min(devicePixelRatio || 1, 1.75);

  const view = { cam, ctl, scene, uni, gl, dirty: true, steps: 44,
    clear() { for (const k of ["uNear", "uFar", "uMid", "uReg"]) { if (uni[k].value !== blank) uni[k].value.dispose(); uni[k].value = blank; } view.setBuildings({ pos: new Int16Array(2), dim: new Uint8Array(4), n: 0 }); },
    setGround(k, source) { const t = new T.Texture(source); t.colorSpace = T.NoColorSpace; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.anisotropy = 8; t.needsUpdate = true; if (uni[k].value !== blank) uni[k].value.dispose(); uni[k].value = t; view.dirty = true; },
    setBuildings({ pos, dim, n }) {
      if (blds) { scene.remove(blds); blds.geometry.dispose(); }
      const box = new T.BoxGeometry(1, 1, 1), g = new T.InstancedBufferGeometry(); g.index = box.index; g.setAttribute("position", box.attributes.position); g.setAttribute("normal", box.attributes.normal);
      g.setAttribute("iPos", new T.InstancedBufferAttribute(pos, 2, false)); g.setAttribute("iDim", new T.InstancedBufferAttribute(dim, 4, true)); g.instanceCount = n;
      blds = new T.Mesh(g, bmat); blds.frustumCulled = false; blds.visible = n > 0; scene.add(blds); recs = { pos, dim, n }; view.dirty = true;
    },
    // tallest roof near a point, metres
    roof(x, y, rad = 0.12) { let m = 0; for (let i = 0; i < recs.n; i++) if (Math.abs(recs.pos[i * 2] / 1000 - x) < rad && Math.abs(recs.pos[i * 2 + 1] / 1000 - y) < rad) { const h = recs.dim[i * 4 + 3] / 10.7; m = Math.max(m, h * h); } return m; },
    setBomb(b, gx, gy) {
      bomb = b; front = [];
      for (let i = 0; i < FXW; i++) { const u = (i + 0.5) / FXW, r = u * u * RM * 1000, p = b.dirty ? Math.min(E.psiAt(b, r), 2) : E.psiAt(b, r), // an ordinary bomb breaks windows and walls but does not level blocks
         a = E.arrival(b, r), q = b.dirty ? 0 : E.fluence(b, r); [Math.min(p, 9000), Math.min(a, 6e4), Math.min(q, 9000), 0].forEach((v, k) => fxData[i * 4 + k] = T.DataUtils.toHalfFloat(v)); front.push([a, r]); }
      fxTex.needsUpdate = true; uni.uGz.value.set(gx, 0, -gy); view.dirty = true;
    },
    frontAt(t) { if (!front || t <= front[0][0]) return 0; for (let i = 1; i < front.length; i++) if (front[i][0] >= t) { const a = front[i - 1], b = front[i]; return a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0] || 1); } return RM * 1000; },
    setRings(list) { for (let i = 0; i < 7; i++) { const r = list[i]; uni.uRings.value[i].set(r ? r.km : 0, r ? r.w || 2 : 0, r && r.dash ? 24 : 0, 0); if (r) { const n = parseInt(r.color.slice(1), 16); uni.uRingCol.value[i].set((n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255); } } view.dirty = true; },
    setFallout(m, dir) { uni.uDirty.value.set(m.dirty ? m.k : 0, m.W || 16); if (m.dirty) { uni.uDown.value.set(Math.sin(dir), -Math.cos(dir)); view.dirty = true; return; }
      uni.uF1.value.set(m.W, m.s02, m.sx, m.Tc); uni.uF2.value.set(m.L0, m.L, m.n, m.P); uni.uF3.value.set(m.a1, m.sh, m.shear, m.src); uni.uDown.value.set(Math.sin(dir), -Math.cos(dir)); view.dirty = true; },
    setDirty(t, o) { // an ordinary explosion: a brief local fireball and smoke that blows away. No flash over the city, shock front, stem or cap
      const s = (k, v) => uni[k].value = v, gz = uni.uGz.value, w = uni.uDown.value, W = uni.uDirty.value.y, p = E.puff(Math.max(t, 0.01), W), k = p.drift / 1000 * 0.85;
      for (const n of ["uFlash", "uHeat", "uFire", "uFront", "uCloudA", "uGlow", "uDomeA"]) s(n, 0); s("uDay", o.day || 0.62); dome.visible = cloud.visible = false;
      const hot = t <= 0 ? 0 : 0.62 * Math.exp(-t / 0.9), br = 0.02 * Math.min(1, (t / 0.25) ** 0.4); ball.visible = hot > 0.05; ball.position.set(gz.x, br * 0.5, gz.z); ball.scale.setScalar(Math.max(br, 1e-3)); uni.uBall.value.copy(ball.position); s("uBallR", Math.max(br, 1e-3)); s("uHot", hot);
      const top = p.top / 1000, r = p.wide / 1000, lean = Math.min(k * 0.5, 0.35), long = 1 + Math.min(k * 0.5, 0.8), cx = gz.x + w.x * k, cz = gz.z + w.y * k, half = r * 1.6 * long + lean;
      uni.uPf.value.set(cx, cz, r, top); uni.uPf2.value.set(p.thick, Math.exp(-t / 2.5), lean, long); uni.uLo.value.set(cx - half, 0, cz - half); uni.uHi.value.set(cx + half, top * 1.25, cz + half);
      puff.visible = t > 0 && p.thick > 0.02 && !o.rings && !o.noCloud; puff.position.set(cx, top * 0.625, cz); puff.scale.set(half * 2, top * 1.25, half * 2);
      s("uFallOn", o.fallout || 0); s("uRingOn", o.rings ? 1 : 0); view.dirty = true; view.cloudTop = top; view.front = 0;
    },
    setTime(t, o = {}) {
      const b = bomb, s = (k, v) => uni[k].value = v, gz = uni.uGz.value; s("uT", t); puff.visible = false; if (b.dirty) return view.setDirty(t, o);
      const H = Math.max(b.h, 0) / 1000, rs = E.rise(t), top = Math.max(E.cloudTop(b.kt) / 1000, H * 1.3), fr = E.fireball(b, t) / 1000, fm = E.fireballMax(b) / 1000;
      const pw = t > 0 ? E.brightness(t, b.kt) : 0; s("uFlash", Math.min(1, pw) * (o.calm ? 0.45 : 1)); s("uHeat", t > 0 ? E.heatDelivered(t, b.kt) : 0);
      const hrs = t / 3600; s("uFire", t <= 0 || o.noFire ? 0 : Math.min(1, Math.max(0, t - 3) / 45) * Math.exp(-hrs / 9)); s("uDay", o.day || 0.62);
      const F = view.frontAt(t) / 1000; s("uFront", F); const yc = H + (top - H) * rs * 0.8;
      ball.position.set(gz.x, Math.max(yc, 0), gz.z); uni.uBall.value.set(gz.x, Math.max(yc, 0.15 * fm + 0.02), gz.z); const br = Math.max(fr, 1e-3) * (H < 0.01 ? 1.2 : 1); ball.scale.setScalar(br); s("uBallR", br);
      const tm = E.tMax(b.kt), hot = t <= 0 ? 0 : Math.exp(-t / (tm * 9)); ball.userData.hot = hot;
      const a0 = E.arrival(b, 1), Rs = F > 0 ? Math.hypot(F, H) : H * Math.min(1, (t / a0)) ** 0.6; dome.position.set(gz.x, H, gz.z); dome.scale.setScalar(Math.max(Rs, 1e-3)); uni.uDomeC.value.copy(dome.position); s("uDomeA", t > 0 ? 1.1 * Math.exp(-t / (12 * Math.cbrt(b.kt / 20))) : 0); dome.visible = t > 0 && uni.uDomeA.value > 0.01;
      // cloud
      const gr = Math.min(1, rs), late = Math.min(1, Math.max(0, (t - 150) / 450)), RC = E.cloudRadius(b.kt) / 1000, R = Math.max(fm * 0.95, fm + (RC * 0.72 - fm) * gr ** 1.15 + RC * 0.28 * late), tube = R * (0.5 - 0.1 * late), ring = R - tube, sq = 1 + 1.1 * late + 0.25 * gr, capEnd = RC * 0.4 / 2.35, topNow = H + (Math.max(top - capEnd, H * 1.1) - H) * rs + tube / sq, cy = Math.max(topNow - tube / sq * 1.05, tube * 0.6);
      uni.uC.value.set(topNow, cy, ring, tube); const lift = Math.min(1, Math.max(0, (t - 4 - H * 3) / 14)); uni.uC2.value.set(Math.max(fm * 0.5, R * 0.2), sq, -Math.min(t * 0.09, 14), lift * (E.touchesGround(b) ? 1 : 0.8));
      const bx = Math.max(R * 1.35, 0.1), by = topNow + tube * 0.4; uni.uBox.value.set(bx, by, 0); cloud.position.set(gz.x, by / 2, gz.z); cloud.scale.set(bx * 2, by, bx * 2);
      const ca = t <= 0 ? 0 : Math.min(1, Math.max(0, (t - tm * 3) / (tm * 6))) * Math.max(0, 1 - (t - 900) / 2400) * (o.noCloud ? 0 : 1); s("uCloudA", ca); s("uHot", hot * (1 - 0.0 * ca)); ball.visible = t > 0 && hot > 0.03 && ca < 0.97; if (ca > 0) { ball.position.y = Math.max(cy, 0); } cloud.visible = ca > 0.01; s("uGlow", Math.exp(-t / (14 * (b.kt / 100) ** 0.3)) * 1.6);
      s("uFallOn", o.fallout ? 1 : 0); s("uRingOn", o.rings ? 1 : 0); view.dirty = true; view.cloudTop = topNow; view.front = F;
    },
    resize(w, h) { gl.setPixelRatio(ratio); gl.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); view.dirty = true; },
    slow() { if (ratio > 0.8) { ratio *= 0.8; const s = gl.getSize(new T.Vector2()); view.resize(s.x, s.y); } else if (view.steps > 24) view.steps -= 6; },
    render() {
      const d = cam.position.distanceTo(ctl.target); cam.near = Math.max(0.002, Math.min(d, cam.position.y * 3 + 0.02) * 0.02); cam.far = 9000; cam.updateProjectionMatrix(); sky.position.copy(cam.position); sky.scale.setScalar(cam.near * 5);
      uni.uCam.value = d; uni.uBld.value = 1 - Math.min(1, Math.max(0, (d - 40) / 60)); if (blds) blds.visible = recs.n > 0 && uni.uBld.value > 0.01; uni.uSteps.value = view.steps; uni.uFog.value = Math.max(90, d * 5, cam.position.y * 9); uni.uPx.value = d * 2 * Math.tan(cam.fov * Math.PI / 360) / canvas.clientHeight; gl.render(scene, cam); view.dirty = false;
    },
    project(x, y, h = 0) { const v = V3(x, h, -y).project(cam); return { x: (v.x + 1) / 2, y: (1 - v.y) / 2, ok: v.z < 1 && v.z > -1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1 }; },
    pick(px, py) { const rc = new T.Raycaster(); rc.setFromCamera(new T.Vector2(px * 2 - 1, 1 - py * 2), cam); const p = rc.ray.intersectPlane(new T.Plane(V3(0, 1, 0), 0), V3()); return p ? { x: p.x, y: -p.z } : null; } };
  return view;
};
})();
