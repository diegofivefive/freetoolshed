// WebGL 2 renderer. One scene in real brightness units feeds two "eyes": a person (log response) and a
// camera (exposure, clipping, drift, noise). Pass 1 writes light times exposure; pass 2 develops it.
"use strict";
var GL = (function () {
  var D = Math.PI / 180, NSTAR = 24, RE = 6378.137;
  var gl, canvas, prog = {}, tex = {}, fbo = null, fw = 0, fh = 0, quad, lost = false, ready = false;
  var LUT = 2048, LIMB = 2048;

  var VS = "#version 300 es\nin vec2 a; out vec2 v; void main(){ v=a; gl_Position=vec4(a,0.,1.); }";
  var SCENE = `#version 300 es
precision highp float; precision highp sampler2D;
in vec2 v; out vec4 o;
uniform vec3 uR,uU,uF,uSun,uE1,uE2,uTsun; uniform vec2 uTan,uMoon,uP,uBead,uA0,uAx,uAy;
uniform float uStereo,uK,uSd,uSum,uScale,uPix,uUnc,uActivity,uSeed,uSunUp,uSpikes,uFHere,uTilt,uEye;
uniform sampler2D uLut,uLimb; uniform vec4 uStar[${NSTAR}]; uniform vec3 uStarC[${NSTAR}]; uniform int uN;
const float PI=3.14159265;
float h1(float n){ return fract(sin(n*127.1+uSeed*3.7)*43758.5453); }
float h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n1(float x,float per){ float i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(h1(mod(i,per)),h1(mod(i+1.,per)),f); }
float n2(vec2 x){ vec2 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*n2(p); p=p*2.03+7.1; a*=.5; } return s; }
// Share of the Sun showing at a spot whose axis offset is q, in Earth radii.
float unc(vec2 q){ float s=clamp(2.*length(q)/uSum/2.3,0.,1.); float x=sqrt(s)*${LUT - 1}.; float i=min(floor(x),${LUT - 2}.);
  return mix(texelFetch(uLut,ivec2(int(i),0),0).r,texelFetch(uLut,ivec2(int(i)+1,0),0).r,x-i); }
float coronaL(float r){ float x=clamp(log2(max(r,.01)/.01)/11.,0.,1.)*${LUT - 1}.; float i=min(floor(x),${LUT - 2}.);
  return mix(texelFetch(uLut,ivec2(int(i),1),0).r,texelFetch(uLut,ivec2(int(i)+1,1),0).r,x-i); }
float limb(float a){ float x=fract(a/(2.*PI))*${LIMB}.; float i=floor(x); return mix(texelFetch(uLimb,ivec2(int(i),0),0).r,texelFetch(uLimb,ivec2(int(mod(i+1.,${LIMB}.)),0),0).r,x-i); }
const vec3 BR=vec3(.0058,.0135,.0331); const float BM=.0045;
// Light scattered toward us by air that may be inside or outside the Moon's shadow.
vec3 sky(vec3 d){
  float sa=max(d.z,.004), smax=min(55./sa,620.); vec2 dir=vec2(dot(d,uE1),dot(d,uE2))/${RE};
  float c=dot(d,uSun), pr=.0597*(1.+c*c), g=.76, pm=.0796*(1.-g*g)/pow(1.+g*g-2.*g*c,1.5);
  vec3 sum=vec3(0.), tau=vec3(0.); float s0=0.;
  for(int i=0;i<18;i++){ float u=(float(i)+1.)/18.; float s1=smax*u*u*u, ds=s1-s0, s=.5*(s0+s1); s0=s1;
    float h=s*sa+s*s/${2 * RE}; float a=exp(-h/8.), m=exp(-h/1.5);
    vec3 ext=(BR*a+vec3(BM*m*1.1))*ds; float f=unc(uP-s*dir);
    sum+=f*exp(-tau-.5*ext)*(BR*a*pr+vec3(BM*m*pm))*ds; tau+=ext; }
  vec3 L=sum*uTsun*7200.;
  float all=uFHere; float hz=pow(1.-clamp(d.z,0.,1.),3.);
  L+=vec3(.30,.42,1.)*(.020+.05*hz)*uSunUp + vec3(.55,.75,1.)*7.*all*uSunUp;
  L.g=min(L.g,.5*(L.r+L.b)*.99); // no green band where orange meets blue
  return L; }
float ridge(float az,float s){ float x=az/(2.*PI)*48.; return n1(x+s,48.)*.6+n1(x*3.+s,144.)*.28+n1(x*9.+s,432.)*.12; }
float span(float a,float b){ return clamp((min(a,.5*uPix)+min(b,.5*uPix))/uPix,0.,1.); } // uPix here: pixel in Sun radii
void main(){
  vec2 t=v*uTan; vec3 d; vec2 p; float r2=dot(t,t);
  if(uStereo>.5){ d=(uF*(1.-r2)+2.*(t.x*uR+t.y*uU))/(1.+r2); p=(uA0*(1.-r2)+2.*(t.x*uAx+t.y*uAy))/(1.+r2); }
  else { float n=1./sqrt(1.+r2); d=(uF+t.x*uR+t.y*uU)*n; p=(uA0+t.x*uAx+t.y*uAy)*n; }
  p/=uSd; bool front=dot(d,uSun)>0.;
  vec3 L=vec3(0.);
  float alt=asin(clamp(d.z,-1.,1.))/${D}, az=atan(d.x,d.y);
  float far=.35+2.6*ridge(az,3.), near=-1.6+1.3*ridge(az,17.);
  float aa=max(uPix*uSd/${D},.0004);
  float cf=smoothstep(far-aa,far+aa,alt), cn=smoothstep(near-aa,near+aa,alt);
  vec3 air=alt>-.2?sky(d):sky(normalize(vec3(d.xy,.004)));
  L=air;
  if(front && cf>0.){
    float r=length(p), ang=atan(p.x,p.y); vec2 q=p-uMoon; float rm=length(q), am=atan(q.x,q.y);
    float K=uK+limb(am), dm=rm-K;
    float out_=clamp(dm/uPix+.5,0.,1.);
    // bare Sun
    float cov=span(1.-r,dm); float mu=sqrt(max(0.,1.-min(r*r,1.)));
    L+=uTsun*cov*exp2(24.5)*(.42+.58*mu)*vec3(1.,.95,.86);
    // chromosphere and prominences
    float cc=clamp((min(1.010-r,.5*uPix)+min(min(r-1.,dm),.5*uPix))/uPix,0.,1.);
    vec3 pink=vec3(1.,.22,.30);
    L+=uTsun*cc*pink*exp2(11.)*(.7+.6*n2(vec2(ang*60.,r*300.)));
    if(r<1.25&&r>.98&&out_>0.){ float pr=0.;
      for(int i=0;i<9;i++){ float fi=float(i); if(fi>3.+6.*uActivity) break;
        float a0=h1(fi+31.)*2.*PI, hh=.035+.09*pow(h1(fi+51.),2.), ww=.015+.05*h1(fi+71.);
        float da=mod(ang-a0+PI,2.*PI)-PI, y=(r-1.)/hh, x=da/ww;
        if(abs(x)<1.6&&y<1.5&&y>-.2){ float e=1.-smoothstep(.35,1.,length(vec2(x*(.7+.5*y),y*.9))); float w=n2(vec2(da*220.+fi*9.,r*170.)); float loop_=smoothstep(.12,.5,abs(length(vec2(x*.9,y))-.55)+.25*w); pr+=e*(.25+1.2*w*w)*(1.3-.7*loop_); } }
      L+=uTsun*out_*pink*vec3(1.,.9,1.05)*exp2(9.7)*pr; }
    // corona: brightness falls off as in the exposure table; the streamers are illustrative
    if(out_>0.){ float R=max(r-1.,.0), base=coronaL(R); float la=ang-uTilt; float eq=abs(sin(la)); float lr=log2(1.+R);
      float warp=(fbm(vec2(la*1.3+20.,lr*.9))-.5)*.35; float a1=la+warp*min(lr,1.6);
      float wide=0.; for(int i=0;i<9;i++){ float fi=float(i); float side=mod(fi,2.)<.5?1.:-1.; float spread=mix(.36,1.6,uActivity); float c0=side*PI*.5+(h1(fi+5.)-.5)*2.*spread; float da=mod(a1-c0+PI,2.*PI)-PI; float w=(.13+.26*h1(fi+15.))*(.42+.75/(1.+R*1.1)); float len=1.2+3.*h1(fi+45.); wide+=(.55+.75*h1(fi+35.))*exp(-da*da/(w*w))*exp(-R/len*.35); }
      float rays=n1((a1/(2.*PI)+1.)*70.,70.)*.6+n1((a1/(2.*PI)+1.)*190.,190.)*.4; float loops=fbm(vec2(a1*5.,R*6.));
      float polar=(1.-uActivity)*smoothstep(.6,.1,eq);
      float st=(min(wide,1.9)*1.5-1.05)*smoothstep(.02,.9,R)+(rays-.5)*(.45+1.*polar)*smoothstep(.0,.4,R)*exp(-R*.25)+(loops-.5)*1.2*exp(-R*1.8)-polar*1.1*smoothstep(.05,.9,R)-R*.10;
      L+=uTsun*out_*step(1.,r)*vec3(1.,.985,.95)*base*exp2(st)*(1.-smoothstep(6.,14.,R)); }
    // glare around whatever is left of the bare Sun
    vec2 b=p-uBead; float th2=dot(b,b); float glare=.0045/(1.+20.*uUnc)/(th2+.004)/(1.+sqrt(th2)*.35);
    float spk=1.+uSpikes*2.2*pow(abs(cos(7.*atan(b.x,b.y)+.4)),50.)*smoothstep(.0,.3,th2)*exp(-th2*.12);
    L+=uTsun*exp2(24.5)*uUnc*glare*spk*vec3(1.,.97,.92);
  }
  if(cf>.99) for(int i=0;i<uN;i++){ vec2 q=(v-uStar[i].xy)/uStar[i].w*vec2(uTan.x/uTan.y,1.); L+=uStarC[i]*uStar[i].z*exp(-dot(q,q)); }
  if(cf<1.){ // distant hills, lit or shaded by the shadow where they stand
    float ff=unc(uP-28.*vec2(dot(d,uE1),dot(d,uE2))/${RE}); vec3 amb=vec3(.42,.55,1.)*.022*uSunUp;
    vec3 hill=vec3(.50,.43,.36)*(uTsun*150.*ff*max(uSun.z,.06)+amb+vec3(.6,.75,1.)*20.*ff); hill=mix(hill,sky(normalize(vec3(d.xy,.01))),.42);
    float gn=fbm(vec2(az*160.,alt*22.)); vec3 grd=vec3(.55,.46,.35)*(.72+.5*gn)*(uTsun*190.*uFHere*max(uSun.z,.06)+amb*.9+vec3(.6,.75,1.)*24.*uFHere);
    vec3 land=mix(grd,hill,cn); L=mix(land,L,cf); }
  o=vec4(min(max(L,vec3(0.))*uScale,vec3(3.e4)),1.);
}`;
  var DEVELOP = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D uT; uniform vec2 uDrift; uniform float uMode,uNoise,uRound,uSeedT; uniform int uTaps; uniform vec3 uTint; uniform vec2 uPx;
float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){ vec2 uv=v*.5+.5; vec3 c=vec3(0.); 
  if(uRound>.5&&dot(v,v)>1.) discard;
  for(int i=0;i<uTaps;i++){ float f=uTaps>1?float(i)/float(uTaps-1)-.5:0.; c+=texture(uT,uv+uDrift*f).rgb; } c/=float(uTaps);
  if(uMode>.5&&uMode<1.5){ vec3 b=vec3(0.); for(int i=0;i<16;i++){ float a=float(i)*2.4,rr=1.2+float(i)*.55; b+=min(texture(uT,uv+uPx*rr*vec2(cos(a),sin(a))).rgb,vec3(2.e3))*exp(-rr*.45); } c+=b*.012; }
  c*=uTint;
  if(uMode<.5){ // a person: roughly logarithmic, color fades in dim light
    float m=max(max(c.r,c.g),max(c.b,1.e-5)), q=log2(m); float b=clamp(.115+.0635*(q+5.),0.,1.); vec3 k=pow(c/m,vec3(.62)); float lum=dot(k,vec3(.3,.55,.15));
    k=mix(vec3(lum),k,smoothstep(-8.,1.,q)*.55+.45); k=mix(k,vec3(1.),smoothstep(9.5,14.,q)); c=k*b; }
  else if(uMode<1.5){ c=1.-exp(-.33*c); float g1=h(gl_FragCoord.xy+uSeedT),g2=h(gl_FragCoord.yx+3.1+uSeedT); float n=sqrt(-2.*log(clamp(g1,.004,1.)))*cos(6.2832*g2); vec3 n3=n*vec3(1.,.9,1.1)+(vec3(h(gl_FragCoord.xy+9.),h(gl_FragCoord.xy+19.),h(gl_FragCoord.xy+29.))-.5)*1.2;
    c+=n3*uNoise*sqrt(c+.004); c=clamp(c,0.,1.); c=mix(12.92*c,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c)); }
  else { float m=max(max(c.r,c.g),max(c.b,1.e-6)); float b=clamp((log2(m)+4.6)/14.5,0.,1.); vec3 k=pow(c/m,vec3(.8)); k=mix(k,vec3(1.),smoothstep(11.,15.,log2(m))); c=k*pow(b,1.25); }
  c+=(h(gl_FragCoord.xy+77.)-.5)/255.; o=vec4(c,1.); }`;

  function compile(fs) {
    var p = gl.createProgram();
    [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]].forEach(function (x) {
      var s = gl.createShader(x[0]); gl.shaderSource(s, x[1]); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    });
    gl.bindAttribLocation(p, 0, "a"); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
    var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (var i = 0; i < n; i++) { var nm = gl.getActiveUniform(p, i).name.replace("[0]", ""); u[nm] = gl.getUniformLocation(p, nm); }
    return { p: p, u: u };
  }
  function floatTex(w, h, data) {
    var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, w, h, 0, gl.RED, gl.FLOAT, data);
    [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(function (f) { gl.texParameteri(gl.TEXTURE_2D, f, gl.NEAREST); });
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(function (f) { gl.texParameteri(gl.TEXTURE_2D, f, gl.CLAMP_TO_EDGE); });
    return t;
  }

  // Rough, illustrative profile of the Moon's edge in Sun radii (peaks and valleys of about 2 arcseconds).
  var limbData = (function () {
    var a = new Float32Array(LIMB), s = 11, rnd = function () { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (var o = 0; o < 6; o++) {
      var n = [9, 23, 61, 127, 251, 509][o], amp = [0.0006, 0.0008, 0.0009, 0.0007, 0.0005, 0.0003][o], v = [];
      for (var i = 0; i < n; i++) v.push(rnd() * 2 - 1);
      for (var j = 0; j < LIMB; j++) { var x = j / LIMB * n, k = Math.floor(x), f = x - k; f = f * f * (3 - 2 * f); a[j] += amp * (v[k % n] * (1 - f) + v[(k + 1) % n] * f); }
    }
    return a;
  })();
  // What is left of the Sun around the Moon's rough edge: share of the disc, and its center.
  function slivers(mx, my, k) {
    var sep = Math.hypot(mx, my);
    if (sep > k + 0.2 - 1 + 0.02 && sep > 0.12) return { f: ENGINE.uncovered(sep, k), x: -mx / sep * (sep > 1.9 ? 0 : 1 - ENGINE.uncovered(sep, k)), y: -my / sep * (sep > 1.9 ? 0 : 1 - ENGINE.uncovered(sep, k)) };
    var sum = 0, sx = 0, sy = 0, n = LIMB;
    for (var i = 0; i < n; i++) {
      var a = i / n * 2 * Math.PI, ux = Math.sin(a), uy = Math.cos(a);
      var px = mx + (k + limbData[i]) * ux, py = my + (k + limbData[i]) * uy, r = Math.hypot(px, py);
      if (r < 1) { var g = (1 - r), w = g * 2 * Math.PI / n / Math.PI; sum += w; var w2 = w * w; sx += px / r * w2; sy += py / r * w2; }
    }
    var l = Math.hypot(sx, sy) || 1;
    return { f: Math.min(sum, 1), x: sum ? sx / l : 0, y: sum ? sy / l : 0 };
  }

  function build() {
    quad = gl.createVertexArray(); gl.bindVertexArray(quad);
    var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    prog.scene = compile(SCENE); prog.dev = compile(DEVELOP);
    tex.limb = floatTex(LIMB, 1, limbData); tex.lut = null; fbo = null; fw = fh = 0; tex.k = -1;
  }
  function setLut(k) {
    if (tex.lut && Math.abs(tex.k - k) < 2e-5) return;
    var a = new Float32Array(LUT * 2);
    for (var i = 0; i < LUT; i++) { var s = i / (LUT - 1); a[i] = ENGINE.uncovered(s * s * 2.3, k); a[LUT + i] = Math.pow(2, PHOTO.coronaQ(0.01 * Math.pow(2, s * 11))); }
    if (tex.lut) gl.deleteTexture(tex.lut);
    tex.lut = floatTex(LUT, 2, a); tex.k = k;
  }
  function target(w, h) {
    if (fbo && fw === w && fh === h) return;
    if (fbo) { gl.deleteFramebuffer(fbo); gl.deleteTexture(tex.hdr); }
    tex.hdr = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex.hdr);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h);
    [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(function (f) { gl.texParameteri(gl.TEXTURE_2D, f, gl.LINEAR); });
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(function (f) { gl.texParameteri(gl.TEXTURE_2D, f, gl.CLAMP_TO_EDGE); });
    fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex.hdr, 0); fw = w; fh = h;
  }

  function init(cv) {
    canvas = cv;
    gl = cv.getContext("webgl2", { antialias: false, alpha: false, preserveDrawingBuffer: true });
    if (!gl || !(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"))) return false;
    gl.getExtension("OES_texture_float_linear");
    build(); ready = true;
    cv.addEventListener("webglcontextlost", function (e) { e.preventDefault(); lost = true; });
    cv.addEventListener("webglcontextrestored", function () { build(); lost = false; });
    return true;
  }

  // ---- Camera ---------------------------------------------------------------------------------------
  function dirOf(az, alt) { return [Math.cos(alt * D) * Math.sin(az * D), Math.cos(alt * D) * Math.cos(az * D), Math.sin(alt * D)]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function norm(a) { var l = Math.hypot(a[0], a[1], a[2]); return [a[0] / l, a[1] / l, a[2] / l]; }
  // az, alt: where it points; fovy in degrees; stereo for the wide view of the sky.
  function camera(az, alt, fovy, aspect, stereo) {
    var F = dirOf(az, alt), R = [Math.cos(az * D), -Math.sin(az * D), 0], U = cross(R, F), ty = Math.tan(fovy * D / (stereo ? 4 : 2));
    return { F: F, R: R, U: U, tx: ty * aspect, ty: ty, stereo: !!stereo };
  }
  // Direction to normalized screen position, or null behind the camera.
  function project(c, d) {
    var z = dot(d, c.F), x = dot(d, c.R), y = dot(d, c.U);
    if (c.stereo) { if (z < -0.6) return null; return [x / (1 + z) / c.tx, y / (1 + z) / c.ty]; }
    if (z <= 0.01) return null; return [x / z / c.tx, y / z / c.ty];
  }

  // s: scene from SKY.scene(); cam; v: {x,y,w,h} viewport; dev: {mode, scale, noise, drift, taps, round, spikes}
  function render(s, cam, v, dev) {
    if (!ready || lost) return;
    setLut(s.k); target(v.w, v.h);
    var P = prog.scene, u = P.u, up = [0, Math.cos(s.lat * D), Math.sin(s.lat * D)], S = s.sun;
    var E1 = norm(cross(up, S)), E2 = cross(S, E1);
    gl.bindVertexArray(quad); gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, v.w, v.h); gl.useProgram(P.p);
    gl.uniform3fv(u.uR, cam.R); gl.uniform3fv(u.uU, cam.U); gl.uniform3fv(u.uF, cam.F); gl.uniform3fv(u.uSun, S); gl.uniform3fv(u.uE1, E1); gl.uniform3fv(u.uE2, E2);
    gl.uniform2f(u.uTan, cam.tx, cam.ty); gl.uniform1f(u.uStereo, cam.stereo ? 1 : 0);
    gl.uniform2f(u.uA0, dot(cam.F, E1), dot(cam.F, E2)); gl.uniform2f(u.uAx, dot(cam.R, E1), dot(cam.R, E2)); gl.uniform2f(u.uAy, dot(cam.U, E1), dot(cam.U, E2));
    gl.uniform2f(u.uMoon, s.mx, s.my); gl.uniform2f(u.uP, s.px, s.py); gl.uniform2f(u.uBead, s.left.x, s.left.y);
    gl.uniform1f(u.uK, s.k); gl.uniform1f(u.uSd, s.sd * D); gl.uniform1f(u.uSum, s.sum); gl.uniform1f(u.uUnc, s.left.f); gl.uniform1f(u.uFHere, s.unc);
    var pixRad = (cam.stereo ? 4 : 2) * cam.ty / v.h; gl.uniform1f(u.uPix, pixRad / (s.sd * D));
    gl.uniform1f(u.uScale, dev.scale); gl.uniform1f(u.uActivity, s.look.activity); gl.uniform1f(u.uSeed, s.look.seed % 97); gl.uniform1f(u.uTilt, s.look.tilt * D);
    gl.uniform1f(u.uSunUp, s.sunUp); gl.uniform1f(u.uSpikes, dev.spikes || 0); gl.uniform3fv(u.uTsun, s.tsun);
    // stars and planets as small spots carrying their real share of light
    var sp = [], sc = [], n = 0, eye = dev.mode === 0, spot = Math.max((eye && cam.stereo || eye && cam.ty > 0.3 ? 1.6 * v.h / 700 : 1.15) * pixRad, 1.5 / 3600 * D);
    for (var i = 0; i < s.stars.length && n < NSTAR; i++) {
      var st = s.stars[i], q = project(cam, st.d); if (!q || Math.abs(q[0]) > 1.05 || Math.abs(q[1]) > 1.05) continue;
      var L = Math.pow(2, 24.5) * Math.pow(10, -0.4 * (st.mag + 26.74)) * Math.pow(s.sd * D, 2) / (spot * spot) * st.ext * (eye ? 90 : 1);
      sp.push(q[0], q[1], L, spot / pixRad * 2 / v.h); sc.push(st.c[0], st.c[1], st.c[2]); n++;
    }
    if (n) { gl.uniform4fv(u.uStar, sp); gl.uniform3fv(u.uStarC, sc); }
    gl.uniform1i(u.uN, n);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex.lut); gl.uniform1i(u.uLut, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex.limb); gl.uniform1i(u.uLimb, 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(v.x, v.y, v.w, v.h); gl.useProgram(prog.dev.p); u = prog.dev.u;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex.hdr); gl.uniform1i(u.uT, 0);
    gl.uniform1f(u.uMode, dev.mode); gl.uniform1f(u.uNoise, dev.noise || 0); gl.uniform1f(u.uRound, dev.round ? 1 : 0); gl.uniform1f(u.uSeedT, 0.5);
    gl.uniform2f(u.uDrift, dev.drift ? dev.drift[0] : 0, dev.drift ? dev.drift[1] : 0); gl.uniform1i(u.uTaps, dev.taps || 1); gl.uniform3fv(u.uTint, dev.tint || [1, 1, 1]); gl.uniform2f(u.uPx, 1 / v.w, 1 / v.h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  return { init: init, camera: camera, project: project, dirOf: dirOf, render: render, slivers: slivers };
})();
