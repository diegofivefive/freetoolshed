// Views from space: Earth with the Moon's shadow on it, and a side view of the shadow cone to scale.
"use strict";
var SPACE = (function () {
  var D = Math.PI / 180, RE = 6378.137, FLAT = 0.99664719, RS = 696000, RM = 1737.4;
  var gl, cv, prog, u = {}, tex, texFor = "", ok = false, lost = false, land = null, cam = { lat: 20, lon: 20, dist: 3.2 }, drag = null;

  var FS = `#version 300 es
precision highp float; in vec2 v; out vec4 o;
uniform vec3 uC,uR,uU,uF,uX,uY,uZ; uniform vec2 uTan,uAxis; uniform vec4 uL; uniform sampler2D uT; uniform float uPx,uGrid,uSeed,uFix;
const float PI=3.14159265;
float h2(vec3 p){ p=fract(p*.1031); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); }
float n3(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(h2(i),h2(i+vec3(1,0,0)),f.x),mix(h2(i+vec3(0,1,0)),h2(i+vec3(1,1,0)),f.x),f.y),mix(mix(h2(i+vec3(0,0,1)),h2(i+vec3(1,0,1)),f.x),mix(h2(i+vec3(0,1,1)),h2(i+vec3(1)),f.x),f.y),f.z); }
// Point stars a pixel or two wide at any zoom. e: direction, pa: angle of one pixel, s: cells per radian.
float stars(vec3 e,float pa,float s){ vec3 g=floor(e*s); if(h2(g+3.)<.86) return 0.;
  vec3 w=normalize((g+.5+.5*(vec3(h2(g+11.),h2(g+23.),h2(g+37.))-.5))/s), f=fract(w*s);
  if(floor(w*s)!=g||min(min(f.x,f.y),f.z)<.1||max(max(f.x,f.y),f.z)>.9) return 0.;
  float q=length(e-w)/pa, b=h2(g+51.); return (.12+.75*b*b*b)*exp(-q*q/1.1); }
float fbm(vec3 p){ float s=0.,a=.5; for(int i=0;i<6;i++){ s+=a*n3(p); p=p*2.07+3.1; a*=.5; } return s; }
float uncovered(float s,float k){ if(s>=1.+k) return 1.; if(s<=abs(k-1.)) return k>=1.?0.:1.-k*k;
  float a=acos(clamp((s*s+1.-k*k)/(2.*s),-1.,1.)),b=acos(clamp((s*s+k*k-1.)/(2.*s*k),-1.,1.));
  return clamp(1.-(a+k*k*b-.5*sqrt(max(0.,(-s+1.+k)*(s+1.-k)*(s-1.+k)*(s+1.+k))))/PI,0.,1.); }
void main(){
  vec3 d=normalize(uF+v.x*uTan.x*uR+v.y*uTan.y*uU), c=vec3(0.);
  float b=dot(uC,d), q=dot(uC,uC)-b*b, r=sqrt(max(q,0.)), h=1.-q;
  if(b<0.){ float e=smoothstep(1.035,1.,max(r,1.)); vec3 m=normalize(uC-b*d); float s=smoothstep(-.12,.35,dot(m,uZ)); c+=vec3(.25,.42,.72)*pow(e,3.)*.55*s; }
  if(b<0.&&h>0.){
    vec3 n=normalize(uC+d*(-b-sqrt(h)));
    float lat=asin(clamp(n.z,-1.,1.)), lon=atan(n.y,n.x);
    vec4 t=textureLod(uT,vec2(lon/(2.*PI)+.5,.5-lat/PI),0.);
    // ellipsoid point under this spot, then its place in the shadow
    float C=1./sqrt(1.-${(1 - 0.99664719 * 0.99664719).toFixed(8)}*n.z*n.z); vec3 P=vec3(n.xy*C,n.z*C*${(0.99664719 * 0.99664719).toFixed(8)});
    float ze=dot(P,uZ); vec2 w=vec2(dot(P,uX),dot(P,uY)); float L1=uL.x-ze*uL.z, L2=uL.y-ze*uL.w, sum=L1+L2, mu=dot(n,uZ);
    float un=mu>-.05?uncovered(2.*length(w-uAxis)/sum,(L1-L2)/sum):1.;
    float day=smoothstep(-.10,.16,mu)*(.22+.78*max(mu,0.)), view=max(dot(n,-d),0.);
    vec3 sea=vec3(.008,.026,.058)+vec3(.010,.016,.022)*n3(n*9.);
    float dry=smoothstep(.12,.30,abs(lat))*smoothstep(.72,.42,abs(lat)), v1=fbm(n*11.+2.);
    vec3 ground=mix(vec3(.135,.125,.085),vec3(.42,.32,.20),dry*smoothstep(.36,.60,v1+.12)); ground=mix(ground,vec3(.62,.66,.70),smoothstep(1.08,1.28,abs(lat)+.12*(v1-.5)));
    ground*=.75+.5*n3(n*46.);
    vec3 a=mix(sea,ground,t.r);
    vec3 hv=normalize(uZ-d); a+=(1.-t.r)*vec3(1.,.9,.72)*pow(max(dot(n,hv),0.),70.)*.22;
    vec3 cp=n*vec3(3.2,3.2,5.2)+uSeed; float cw=fbm(cp+1.6*fbm(cp*1.3+5.)); float cl=smoothstep(.56,.80,cw)*(.75+.25*fbm(n*30.));
    a=mix(a,vec3(.80,.82,.84),cl*.82);
    vec3 lit=a*day*un*2.1+a*vec3(.10,.15,.26)*.10+vec3(.12,.20,.36)*pow(1.-view,3.)*day*(.25+.75*un);
    c=mix(c,lit,smoothstep(0.,uPx*2.,1.-r));
    c=mix(c,vec3(.72,.42,.10),t.g*(.55+.2*day)*uGrid); c=mix(c,vec3(.85,.50,.12),t.b*.45*uGrid);
  } else if(b>0.||r>1.04) c+=vec3(stars(uFix>.5?normalize(vec3(v*uTan,1.)):d,uPx/length(uC),12./uTan.y));
  c=1.-exp(-c*1.9); c=pow(c,vec3(1./2.2)); o=vec4(c+(h2(vec3(gl_FragCoord.xy,1.))-.5)/255.,1.);
}`;
  var VS = "#version 300 es\nin vec2 a; out vec2 v; void main(){ v=a; gl_Position=vec4(a,0.,1.); }";

  function init(canvas, onMove) {
    cv = canvas; gl = cv.getContext("webgl2", { antialias: false, alpha: false }); if (!gl) return false;
    build(); ok = true;
    cv.addEventListener("webglcontextlost", function (e) { e.preventDefault(); lost = true; });
    cv.addEventListener("webglcontextrestored", function () { build(); lost = false; onMove(); });
    GLOBE.gestures(cv, function (f) { var was = cam.dist; cam.dist = ENGINE.clamp(1 + (cam.dist - 1) / f, 1.35, 7); onMove(); return cam.dist !== was; }, function () { drag = null; });
    cv.addEventListener("pointerdown", function (e) { if (!e.isPrimary) return; drag = { x: e.clientX, y: e.clientY, lat: cam.lat, lon: cam.lon }; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener("pointermove", function (e) { if (!drag) return; var k = 180 / Math.PI * (cam.dist - 1) * 2 * Math.tan(17 * D) / cv.clientHeight; turn(drag.lat + (e.clientY - drag.y) * k, drag.lon - (e.clientX - drag.x) * k / Math.max(0.3, Math.cos(drag.lat * D))); onMove(true); });
    ["pointerup", "pointercancel"].forEach(function (n) { cv.addEventListener(n, function () { drag = null; }); });
    cv.addEventListener("keydown", function (e) { var m = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [1, 0], ArrowDown: [-1, 0] }[e.key]; if (!m) return; e.preventDefault(); turn(cam.lat + m[0] * 5, cam.lon + m[1] * 5); onMove(true); });
    return true;
  }
  function turn(lat, lon) { cam.lat = ENGINE.clamp(lat, -85, 85); cam.lon = ENGINE.wrap(lon); }
  function build() {
    prog = gl.createProgram();
    [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]].forEach(function (x) { var s = gl.createShader(x[0]); gl.shaderSource(s, x[1]); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(prog, s); });
    gl.bindAttribLocation(prog, 0, "a"); gl.linkProgram(prog); u = {};
    for (var i = 0, n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS); i < n; i++) { var nm = gl.getActiveUniform(prog, i).name; u[nm] = gl.getUniformLocation(prog, nm); }
    gl.bindVertexArray(gl.createVertexArray()); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    tex = gl.createTexture(); texFor = "";
  }
  // Red: land. Green: the path's edges. Blue: the center line.
  function paint(e) {
    if (texFor === e.id) return; texFor = e.id;
    var W = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE)), H = W / 2, c = document.createElement("canvas"), g = c.getContext("2d"); c.width = W; c.height = H;
    var X = function (l) { return (l + 180) / 360 * W; }, Y = function (l) { return (90 - l) / 180 * H; };
    land = land || GLOBE.decode(DATA.land);
    g.fillStyle = "#000"; g.fillRect(0, 0, W, H); g.fillStyle = "#f00"; land.forEach(function (l) { g.beginPath(); l.forEach(function (p, i) { if (i) g.lineTo(X(p[0]), Y(p[1])); else g.moveTo(X(p[0]), Y(p[1])); }); g.fill(); });
    g.globalCompositeOperation = "lighter"; var P = GLOBE.pathOf(e);
    var line = function (key, color, w) { g.strokeStyle = color; g.lineWidth = w; [-360, 0, 360].forEach(function (s) { g.beginPath(); var last = null; P.forEach(function (q) { var p = key ? q[key] : q.c, lo = p.lon; if (last !== null) { while (lo - last > 180) lo -= 360; while (lo - last < -180) lo += 360; g.lineTo(X(lo + s), Y(p.lat)); } else g.moveTo(X(lo + s), Y(p.lat)); last = lo; }); g.stroke(); }); };
    line("l", "#0f0", W / 1700); line("r", "#0f0", W / 1700); line(null, "#00f", W / 2600);
    gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  // The shadow axis in Earth-fixed coordinates, and where it passes the center of Earth.
  function frame(e, t) {
    var P = function (c) { var r = 0; for (var i = c.length - 1; i >= 0; i--) r = r * t + c[i]; return r; };
    var d = P(e.d) * D, l = (-P(e.mu) + 0.00417807 * ENGINE.CLOCK_DT) * D, cd = Math.cos(d), sd = Math.sin(d), cl = Math.cos(l), sl = Math.sin(l);
    return { z: [cd * cl, cd * sl, sd], x: [-sl, cl, 0], y: [-sd * cl, -sd * sl, cd], ax: P(e.x), ay: P(e.y), l1: P(e.l1), l2: P(e.l2), lat: d / D, lon: ENGINE.wrap(l / D) };
  }
  // The spot on Earth nearest the shadow axis, for when the axis misses.
  function nearest(e, t) {
    var F = frame(e, t), m = Math.max(1, Math.hypot(F.ax, F.ay)), a = F.ax / m, b = F.ay / m, c = Math.sqrt(Math.max(0, 1 - a * a - b * b)), p = [0, 1, 2].map(function (i) { return a * F.x[i] + b * F.y[i] + c * F.z[i]; });
    return { lat: Math.asin(ENGINE.clamp(p[2], -1, 1)) / D, lon: Math.atan2(p[1], p[0]) / D };
  }
  function dirOf(lat, lon) { return [Math.cos(lat * D) * Math.cos(lon * D), Math.cos(lat * D) * Math.sin(lon * D), Math.sin(lat * D)]; }
  var view = null;
  // mode: "above" (free camera) or "moon" (from the Moon, looking back)
  function draw(e, t, mode, path) {
    if (!ok || lost) return; paint(e);
    var w = cv.width, h = cv.height, F = frame(e, t), asp = w / h, lat = cam.lat, lon = cam.lon, dist = cam.dist, ty = Math.tan(17 * D);
    if (mode === "moon") { lat = F.lat; lon = F.lon; dist = 60; ty = 1.16 / 60 / Math.min(1, asp); }
    else if (asp < 1) ty /= Math.max(asp, 0.7);
    var n = dirOf(lat, lon), R = [-Math.sin(lon * D), Math.cos(lon * D), 0], U = [-Math.sin(lat * D) * Math.cos(lon * D), -Math.sin(lat * D) * Math.sin(lon * D), Math.cos(lat * D)];
    view = { n: n, R: R, U: U, dist: dist, tx: ty * asp, ty: ty };
    gl.viewport(0, 0, w, h); gl.useProgram(prog);
    gl.uniform3f(u.uC, n[0] * dist, n[1] * dist, n[2] * dist); gl.uniform3fv(u.uR, R); gl.uniform3fv(u.uU, U); gl.uniform3f(u.uF, -n[0], -n[1], -n[2]);
    gl.uniform3fv(u.uX, F.x); gl.uniform3fv(u.uY, F.y); gl.uniform3fv(u.uZ, F.z); gl.uniform2f(u.uAxis, F.ax, F.ay); gl.uniform4f(u.uL, F.l1, F.l2, e.f1, e.f2);
    gl.uniform2f(u.uTan, view.tx, ty); gl.uniform1f(u.uPx, 2 * ty / h * dist); gl.uniform1f(u.uGrid, path ? 1 : 0); gl.uniform1f(u.uFix, mode === "moon" ? 1 : 0); gl.uniform1f(u.uSeed, e.look.seed % 50);
    gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(u.uT, 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  // Screen position (-1..1) of a place, or null when it's behind Earth.
  function project(lat, lon) {
    var p = dirOf(lat, lon), v = view, dt = function (a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }, c = dt(p, v.n); if (c < 1 / v.dist) return null;
    var z = v.dist - c; return [dt(p, v.R) / z / v.tx, dt(p, v.U) / z / v.ty];
  }

  // ---- Shadow cone ----------------------------------------------------------------------------------
  // Real Earth to Moon distance (center to center) at time t, from the Moon's apparent size.
  function moonDistance(e, t) {
    var a = ENGINE.axis(e, t) || e.check, q = ENGINE.at(e, t, a.lat, a.lon);
    return RM / Math.sin(q.k * SKY.sunRadius(ENGINE.msOf(e, t)) * D) + RE * Math.max(0, q.zeta);
  }
  // Shadow where the axis comes straight down: d is Earth to Moon, s is Earth to Sun, center to center, in km.
  function cone(d, s) {
    var sm = s - d, len = sm * RM / (RS - RM), gap = d - RE;
    return { length: len, gap: gap, width: 2 * RM * Math.abs(1 - gap / len), total: len > gap, k: Math.asin(RM / gap) / Math.asin(RS / (s - RE)) };
  }
  function side(g, w, h, d, s, now) {
    var c = cone(d, s), m = w < 600, x0 = m ? 26 : 60, x1 = w - (m ? 26 : 70), y = h * (m ? 0.25 : 0.27), k = (x1 - x0) / 406700, ex = x1, mx = x1 - d * k, X = function (km) { return mx + km * k; };
    g.fillStyle = "#060505"; g.fillRect(0, 0, w, h);
    var gr = g.createLinearGradient(0, 0, mx, 0); gr.addColorStop(0, "#dcae5c38"); gr.addColorStop(1, "#dcae5c0c"); g.fillStyle = gr; g.fillRect(0, y - 70, mx, 140);
    // penumbra and umbra, with heights in proportion too
    var rm = RM * k, spread = (RS + RM) / (s - d), pe = (RM + spread * d) * k; g.fillStyle = "#93b7d41c"; g.beginPath(); g.moveTo(mx, y - rm); g.lineTo(ex, y - pe); g.lineTo(ex, y + pe); g.lineTo(mx, y + rm); g.fill();
    g.fillStyle = "#93b7d4cc"; g.beginPath(); g.moveTo(mx, y - rm); g.lineTo(X(c.length), y); g.lineTo(mx, y + rm); g.fill();
    var ball = function (x, yy, r, a, b) { g.fillStyle = a; g.beginPath(); g.arc(x, yy, r, 0, 7); g.fill(); g.fillStyle = b; g.beginPath(); g.arc(x, yy, r, -Math.PI / 2, Math.PI / 2); g.fill(); };
    ball(mx, y, Math.max(rm, 2), "#d8d0c4", "#3a3632"); ball(ex, y, RE * k, "#5f86a6", "#16212b");
    g.font = "14px Geist, sans-serif"; g.textAlign = "center"; g.textBaseline = "top"; g.fillStyle = "#f0ebe3"; g.fillText("Moon", mx, y + 24); g.fillText("Earth", ex - 4, y + 24 + RE * k * 0.5);
    g.textAlign = "left"; g.fillStyle = "#b3aaa0"; g.fillText(m ? "True to scale" : "Sizes and distance here are true to scale. The Sun is " + Math.round((s - d) * k / w) + " screens to the left.", m ? 14 : 20, y - 92);
    // close-up of the cone's tip at Earth
    var by = h * (m ? 0.62 : 0.66), bw = m ? w * 0.56 : w * 0.6, bx = m ? 12 : 60, span = 90000, kk = bw / span, gx = bx + bw * 0.62, tip = gx + (c.length - c.gap) * kk, vy = (m ? 5.5 : 7) * kk;
    var ey = m ? 80 : 105; g.save(); g.beginPath(); g.rect(bx, by - ey, bw, ey * 2); g.clip(); g.fillStyle = "#0f0d0c"; g.fillRect(bx, by - ey, bw, ey * 2);
    var half = function (km) { return RM * (1 - km / c.length) * vy; }, startKm = c.gap - 0.62 * span, endKm = c.gap + 0.38 * span;
    g.fillStyle = "#93b7d4cc"; g.beginPath(); g.moveTo(bx, by - half(startKm)); g.lineTo(tip, by); g.lineTo(bx, by + half(startKm)); g.fill();
    if (tip < bx + bw) { g.fillStyle = "#dcae5c55"; g.beginPath(); g.moveTo(tip, by); g.lineTo(bx + bw, by + half(endKm)); g.lineTo(bx + bw, by - half(endKm)); g.fill(); }
    var er = RE * 2 * kk * 2.2; g.fillStyle = "#1d2c38"; g.beginPath(); g.ellipse(gx + er, by, er, ey * 1.5, 0, 0, 7); g.fill(); g.strokeStyle = "#93b7d4"; g.lineWidth = 1.5; g.stroke();
    g.globalAlpha = 0.45; g.fillStyle = c.total ? "#93b7d4" : "#dcae5c"; if (c.total) { g.beginPath(); g.moveTo(gx, by - half(c.gap)); g.lineTo(tip, by); g.lineTo(gx, by + half(c.gap)); g.fill(); } g.globalAlpha = 1;
    g.restore(); g.strokeStyle = "#38322c"; g.lineWidth = 1; g.strokeRect(bx + 0.5, by - ey + 0.5, bw, ey * 2);
    g.textAlign = "left"; g.fillStyle = "#f0ebe3"; g.fillText(c.total ? (m ? "Shadow reaches the ground" : "The full shadow reaches the ground") : (m ? "Shadow ends " : "The full shadow ends ") + (Math.round((c.gap - c.length) / 100) * 100).toLocaleString("en-US") + (m ? " km up" : " km above the ground"), bx, by + ey + 9);
    if (!m) { g.fillStyle = "#b3aaa0"; g.fillText("Close-up, with heights stretched", bx, by - ey - 24); }
    // what someone in the middle sees
    var sx = m ? bx + bw + (w - bx - bw) / 2 : bx + bw + (w - bx - bw) * 0.5, r = Math.min(m ? 44 : 78, (w - bx - bw) * 0.36);
    if (c.total) { var co = g.createRadialGradient(sx, by, r * c.k * 0.96, sx, by, r * 1.9); co.addColorStop(0, "#f4efe6"); co.addColorStop(0.16, "#c9c3b999"); co.addColorStop(1, "#c9c3b900"); g.fillStyle = co; g.beginPath(); g.arc(sx, by, r * 1.9, 0, 7); g.fill(); }
    else { g.fillStyle = "#f0b65a"; g.beginPath(); g.arc(sx, by, r, 0, 7); g.fill(); }
    g.fillStyle = "#060505"; g.beginPath(); g.arc(sx, by, r * c.k, 0, 7); g.fill();
    g.textAlign = "center"; g.fillStyle = "#f0ebe3"; g.fillText(c.total ? "Total" : "Ring of fire", sx, by + ey + 9); if (!m) { g.fillStyle = "#b3aaa0"; g.fillText("Seen from the center", sx, by - ey - 24); }
    void now; return c;
  }
  return { nearest: nearest, init: init, draw: draw, project: project, frame: frame, cam: cam, turn: turn, cone: cone, moonDistance: moonDistance, side: side, ready: function () { return ok && !lost; }, RE: RE };
})();
