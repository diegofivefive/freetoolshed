// Small WebGL2 renderer for the scale model: instanced boxes and cylinders with a
// shadow map and state-colored lamps, glass, route ribbons, and the agents as lights.
// Knows nothing about the incident; model.js builds the scene, swarm.js moves the lights.
"use strict";
var GL = (function () {
  var gl, canvas, progs = {}, W = 1, H = 1, shadowSize = 2048, lost = false;
  var MAX_NODES = 48, MAX_LAMPS = 16;
  var LIGHT = norm([-0.42, 0.8, 0.46]);

  // ---- Matrices (column-major) ----------------------------------------------------
  function norm(v) { var l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function mul(a, b) {
    var o = new Float32Array(16);
    for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++) {
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
    return o;
  }
  function perspective(fov, asp, n, f) {
    var t = 1 / Math.tan(fov / 2);
    return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]);
  }
  function lookAt(e, c, up) {
    var z = norm([e[0] - c[0], e[1] - c[1], e[2] - c[2]]), x = norm(cross(up, z)), y = cross(z, x);
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]);
  }
  function ortho(l, r, b, t, n, f) {
    return new Float32Array([2 / (r - l), 0, 0, 0, 0, 2 / (t - b), 0, 0, 0, 0, -2 / (f - n), 0,
      -(r + l) / (r - l), -(t + b) / (t - b), -(f + n) / (f - n), 1]);
  }

  // ---- Shaders ---------------------------------------------------------------------
  var HEAD = "#version 300 es\nprecision highp float;precision highp int;precision highp sampler2DShadow;\n";
  // Materials: 0 stone, 1 wood, 2 steel, 3 brass, 4 state lamp, 5 token (hidden until
  // reached), 6 barrier (hidden until switched on), 7 bench, 8 city light, 9 glass.
  var INST = "layout(location=0) in vec3 aPos;layout(location=1) in vec3 aNor;" +
    "layout(location=2) in vec3 iPos;layout(location=3) in vec3 iScale;layout(location=4) in vec3 iCol;layout(location=5) in vec4 iMeta;" +
    "uniform float uLevel[" + MAX_NODES + "];" +
    "float onAt(){int n=int(floor(iMeta.y+.5));return n<0?0.:smoothstep(iMeta.z-.0005,iMeta.z+.0005,uLevel[n]);}" +
    "vec3 place(float on){float m=iMeta.x;vec3 s=iScale;if(m>4.5&&m<5.5)s*=on;if(m>5.5&&m<6.5)s*=vec3(step(.01,on),on,step(.01,on));" +
    "float c=cos(iMeta.w),q=sin(iMeta.w);vec3 p=aPos*s;if(m>5.5&&m<6.5)p.y-=iScale.y*(1.-on)*.5;return vec3(p.x*c+p.z*q,p.y,-p.x*q+p.z*c)+iPos;}";
  // Barriers rise with the level itself rather than snapping at a threshold.
  INST = INST.replace("return n<0?0.:", "if(iMeta.x>5.5&&iMeta.x<6.5)return n<0?0.:clamp(uLevel[n],0.,1.);return n<0?0.:");
  var BOX_VS = HEAD + INST + "uniform mat4 uVP,uLVP;out vec3 vW,vN,vL,vS,vC;out vec4 vSh;out float vOn;flat out ivec2 vM;" +
    "void main(){vOn=onAt();vec3 w=place(vOn);float c=cos(iMeta.w),q=sin(iMeta.w);" +
    "vN=vec3(aNor.x*c+aNor.z*q,aNor.y,-aNor.x*q+aNor.z*c);vW=w;vL=aPos;vS=iScale;vC=iCol;vM=ivec2(int(iMeta.x+.5),int(floor(iMeta.y+.5)));" +
    "vSh=uLVP*vec4(w+vN*.06,1.);gl_Position=uVP*vec4(w,1.);}";
  var BOX_FS = HEAD + "in vec3 vW,vN,vL,vS,vC;in vec4 vSh;in float vOn;flat in ivec2 vM;out vec4 o;" +
    "uniform vec3 uEye,uLight,uNode[" + MAX_NODES + "],uLampPos[" + MAX_LAMPS + "],uLampCol[" + MAX_LAMPS + "];uniform sampler2DShadow uShadow;uniform float uTime,uTexel;" +
    "float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}" +
    "float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}" +
    "float shade(){vec3 p=vSh.xyz/vSh.w*.5+.5;if(p.x<0.||p.x>1.||p.y<0.||p.y>1.)return 1.;p.z-=.0012;float s=0.;" +
    "for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)s+=texture(uShadow,vec3(p.xy+vec2(x,y)*uTexel*1.3,p.z));return s/9.;}" +
    "void main(){vec3 N=normalize(vN),V=normalize(uEye-vW),c=vC,e=vec3(0);float gloss=18.,spec=.10;int m=vM.x;" +
    "vec3 st=vM.y>=0?uNode[vM.y]:vec3(0);" +
    "vec2 uv=abs(N.y)>.5?vW.xz:(abs(N.x)>.5?vW.zy:vW.xy);" +
    // Bright arris along the edges, as on a machined or planed part.
    "vec3 a=(.5-abs(vL))*vS;float ed=abs(N.y)>.5?min(a.x,a.z):(abs(N.x)>.5?min(a.y,a.z):min(a.x,a.y));float fw=length(fwidth(vW))*.9;float edge=1.-smoothstep(.0,max(.035,fw),ed);" +
    "if(m==1){vec2 q=abs(N.y)>.5?uv.yx:uv.yx;float pl=floor(q.x/1.9);float hue=h1(vec2(pl,7.));vec2 g=vec2(q.x*5.5+hue*30.,q.y*.32+hue*9.);" +
      "float r=ns(g+vec2(ns(g*.6)*2.4,0.));float fine=ns(vec2(q.x*42.,q.y*1.4));c*=.68+.38*r+.16*fine+.2*(hue-.5);" +
      "float j=min(fract(q.x/1.9),1.-fract(q.x/1.9))*1.9;if(abs(N.y)>.5)c*=.5+.5*smoothstep(0.,.03+fw,j);spec=.16;gloss=26.;}" +
    "else if(m==0){c*=.93+.12*ns(uv*9.)+.05*ns(uv*37.);}" +
    "else if(m==2){c*=.92+.14*ns(vec2(uv.x*2.,uv.y*60.));spec=.42;gloss=42.;}" +
    "else if(m==3){c*=.94+.1*ns(vec2(uv.x*50.,uv.y*2.));spec=.6;gloss=48.;}" +
    "else if(m==4){c=mix(c,st*.35,vOn);e=st*vOn*.78;}" +
    "else if(m==5){c=st*.4;e=st*.55;}" +
    "else if(m==6){c=mix(vC,st,.35);e=st*(.10+.9*edge);spec=.5;gloss=40.;}" +
    "else if(m==7){float d=length(vW.xz-vec2(3.,0.));c*=(.85+.25*ns(vec2(vW.x*.7,vW.z*9.)))*(1.-smoothstep(20.,85.,d)*.8);spec=.3;gloss=70.;edge=0.;}" +
    "else if(m==8){e=vC*(.75+.25*sin(uTime*.6+vW.x*3.1+vW.z*5.7));}" +
    "float sh=shade(),nl=max(dot(N,uLight),0.);vec3 hv=normalize(uLight+V);" +
    "vec3 L=vec3(1.,.93,.82)*1.65*nl*sh+mix(vec3(.10,.085,.075),vec3(.30,.36,.44),N.y*.5+.5)*.75;" +
    "vec3 sp=vec3(1.,.94,.85)*pow(max(dot(N,hv),0.),gloss)*spec*sh*2.;" +
    "for(int i=0;i<" + MAX_LAMPS + ";i++){vec3 d=uLampPos[i]-vW;float q=dot(d,d);vec3 l=d*inversesqrt(q);float at=1./(1.+q*.13);at*=at*4.5;" +
      "L+=uLampCol[i]*(max(dot(N,l),0.)*.85+.15)*at;sp+=uLampCol[i]*pow(max(dot(N,normalize(l+V)),0.),gloss)*spec*at;}" +
    "vec3 col=c*L+sp+e+edge*c*.55*(nl*sh+.25);" +
    "float f=smoothstep(90.,230.,length(uEye-vW));if(m==7||m==8)f=max(f,smoothstep(38.,80.,length(vW.xz-vec2(4.,0.))));col=mix(col,vec3(.006,.0055,.005),f);" +
    "col=col*(2.51*col+.03)/(col*(2.43*col+.59)+.14);o=vec4(pow(clamp(col,0.,1.),vec3(1./2.2)),1.);}";
  var DEPTH_VS = HEAD + INST + "uniform mat4 uLVP;void main(){gl_Position=uLVP*vec4(place(onAt()),1.);}";
  var DEPTH_FS = HEAD + "void main(){}";
  var GLASS_VS = HEAD + INST + "uniform mat4 uVP;out vec3 vL,vS,vN,vW;flat out int vNode;void main(){vec3 w=place(1.);vL=aPos;vS=iScale;vN=aNor;vW=w;vNode=int(floor(iMeta.y+.5));gl_Position=uVP*vec4(w,1.);}";
  var GLASS_FS = HEAD + "in vec3 vL,vS,vN,vW;flat in int vNode;out vec4 o;uniform vec3 uEye,uNode[" + MAX_NODES + "];void main(){" +
    "vec3 a=(.5-abs(vL))*vS;float d=abs(vN.y)>.5?min(a.x,a.z):(abs(vN.x)>.5?min(a.y,a.z):min(a.x,a.y));float w=length(fwidth(vW));" +
    "float e=1.-smoothstep(.015,.03+w,d);float fr=pow(1.-abs(dot(normalize(uEye-vW),vN)),3.);" +
    "vec3 c=mix(vec3(.62,.72,.8),uNode[vNode],.35);float al=.05+.12*fr+e*.42;o=vec4(c*al,al*.5);}";
  var PT_VS = HEAD + "layout(location=0) in vec4 aP;layout(location=1) in vec4 aC;uniform mat4 uVP;uniform float uPx;out vec4 vC;" +
    "void main(){gl_Position=uVP*vec4(aP.xyz,1.);gl_PointSize=clamp(aP.w*uPx/gl_Position.w,2.,96.);vC=aC;}";
  var PT_FS = HEAD + "in vec4 vC;out vec4 o;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;" +
    "float core=smoothstep(.34,.18,d),glow=pow(1.-d,2.6);vec3 c=vC.rgb*(glow*.55+core*.9)+vec3(1.,.95,.88)*core*.3;o=vec4(c*vC.a,core*vC.a*.8);}";
  var RT_VS = HEAD + "layout(location=0) in vec3 aP;layout(location=1) in vec4 aM;uniform mat4 uVP;out vec4 vM;void main(){vM=aM;gl_Position=uVP*vec4(aP,1.);}";
  var RT_FS = HEAD + "in vec4 vM;out vec4 o;uniform vec4 uRoute[16];uniform float uTime;void main(){vec4 r=uRoute[int(vM.z+.5)];" +
    "float s=1.-smoothstep(.55,1.,abs(vM.y));float k=fract(vM.x*.55-uTime*.9);float dash=smoothstep(.45,.6,k)*(1.-smoothstep(.9,1.,k));" +
    "vec3 c=r.rgb*(.22+.9*dash)*r.a+vec3(.30,.31,.32)*.32*(1.-r.a)*step(.5,fract(vM.x*.9));o=vec4(c*s,0.);}";

  function program(vs, fs) {
    var p = gl.createProgram();
    [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(function (x) {
      var s = gl.createShader(x[0]);
      gl.shaderSource(s, x[1]); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    });
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
    var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
    for (var i = 0; i < n; i++) {
      var name = gl.getActiveUniform(p, i).name.replace("[0]", "");
      u[name] = gl.getUniformLocation(p, name);
    }
    return { p: p, u: u };
  }

  // ---- Meshes ------------------------------------------------------------------------
  function boxMesh() {
    var v = [], F = [[0, 1, 2], [1, 2, 0], [2, 0, 1]];
    F.forEach(function (f) {
      [-1, 1].forEach(function (s) {
        var q = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
        if (s < 0) q.reverse();
        q.forEach(function (c) {
          var p = [0, 0, 0], n = [0, 0, 0];
          p[f[0]] = s / 2; p[f[1]] = c[0] / 2; p[f[2]] = c[1] / 2; n[f[0]] = s;
          v.push(p[0], p[1], p[2], n[0], n[1], n[2]);
        });
      });
    });
    return new Float32Array(v);
  }
  function cylMesh() {
    var v = [], N = 28;
    for (var i = 0; i < N; i++) {
      var a = i / N * Math.PI * 2, b = (i + 1) / N * Math.PI * 2;
      var A = [Math.cos(a), Math.sin(a)], B2 = [Math.cos(b), Math.sin(b)];
      [[A, -1], [A, 1], [B2, 1], [A, -1], [B2, 1], [B2, -1]].forEach(function (q) {
        v.push(q[0][0] / 2, q[1] / 2, q[0][1] / 2, q[0][0], 0, q[0][1]);
      });
      v.push(0, 0.5, 0, 0, 1, 0, B2[0] / 2, 0.5, B2[1] / 2, 0, 1, 0, A[0] / 2, 0.5, A[1] / 2, 0, 1, 0);
    }
    return new Float32Array(v);
  }
  // Instance data: x y z, sx sy sz, r g b, material node threshold rotation
  function batch(mesh, inst) {
    var vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(inst), gl.STATIC_DRAW);
    [[2, 3, 0], [3, 3, 12], [4, 3, 24], [5, 4, 36]].forEach(function (a) {
      gl.enableVertexAttribArray(a[0]);
      gl.vertexAttribPointer(a[0], a[1], gl.FLOAT, false, 52, a[2]);
      gl.vertexAttribDivisor(a[0], 1);
    });
    gl.bindVertexArray(null);
    return { vao: vao, verts: mesh.length / 6, n: inst.length / 13 };
  }

  var B = {}, pts = null, routes = null, fbo, depthTex, lvp;
  function init(cv, scene, small) {
    canvas = cv;
    shadowSize = small ? 1024 : 2048;
    gl = canvas.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "high-performance" });
    if (!gl) return false;
    build(scene);
    canvas.addEventListener("webglcontextlost", function (e) { e.preventDefault(); lost = true; });
    canvas.addEventListener("webglcontextrestored", function () { build(scene); lost = false; });
    return true;
  }
  function build(scene) {
    progs.box = program(BOX_VS, BOX_FS);
    progs.depth = program(DEPTH_VS, DEPTH_FS);
    progs.glass = program(GLASS_VS, GLASS_FS);
    progs.pt = program(PT_VS, PT_FS);
    progs.rt = program(RT_VS, RT_FS);
    B.box = batch(boxMesh(), scene.boxes);
    B.cyl = batch(cylMesh(), scene.cylinders);
    B.glass = batch(boxMesh(), scene.glass);
    // Shadow map
    depthTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, depthTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, shadowSize, shadowSize, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depthTex, 0);
    gl.drawBuffers([gl.NONE]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    var c = scene.center, d = 80;
    lvp = mul(ortho(-52, 52, -34, 34, 10, 150), lookAt([c[0] + LIGHT[0] * d, LIGHT[1] * d, c[2] + LIGHT[2] * d], c, [0, 1, 0]));
    // Lights (agents)
    pts = { vao: gl.createVertexArray(), buf: gl.createBuffer(), cap: scene.maxPoints };
    gl.bindVertexArray(pts.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, pts.buf);
    gl.bufferData(gl.ARRAY_BUFFER, pts.cap * 32, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16);
    // Routes: flat ribbons along sampled curves
    var rv = [];
    scene.routes.forEach(function (r, ri) {
      var len = 0, P = r.points;
      for (var i = 0; i < P.length - 1; i++) {
        var a = P[i], b = P[i + 1], t = norm([b[0] - a[0], 0, b[2] - a[2]]), sx = -t[2] * r.width, sz = t[0] * r.width;
        var l2 = len + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
        [[a, -1, len], [a, 1, len], [b, 1, l2], [a, -1, len], [b, 1, l2], [b, -1, l2]].forEach(function (q) {
          rv.push(q[0][0] + sx * q[1], q[0][1], q[0][2] + sz * q[1], q[2], q[1], ri, 0);
        });
        len = l2;
      }
    });
    routes = { vao: gl.createVertexArray(), n: rv.length / 7 };
    gl.bindVertexArray(routes.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(rv), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 12);
    gl.bindVertexArray(null);
  }

  function resize(w, h, dpr) {
    W = w; H = h;
    canvas.width = Math.max(1, Math.round(w * dpr)); canvas.height = Math.max(1, Math.round(h * dpr));
  }

  // cam: { target, yaw, pitch, dist, fov }
  var vp = new Float32Array(16), eye = [0, 0, 0];
  function camera(cam) {
    var cp = Math.cos(cam.pitch);
    eye = [cam.target[0] + Math.sin(cam.yaw) * cp * cam.dist, cam.target[1] + Math.sin(cam.pitch) * cam.dist,
      cam.target[2] + Math.cos(cam.yaw) * cp * cam.dist];
    vp = mul(perspective(cam.fov, W / H, 2, 400), lookAt(eye, cam.target, [0, 1, 0]));
  }
  function project(p) {
    var w = vp[3] * p[0] + vp[7] * p[1] + vp[11] * p[2] + vp[15];
    return { x: ((vp[0] * p[0] + vp[4] * p[1] + vp[8] * p[2] + vp[12]) / w * 0.5 + 0.5) * W,
      y: (0.5 - (vp[1] * p[0] + vp[5] * p[1] + vp[9] * p[2] + vp[13]) / w * 0.5) * H, w: w };
  }
  function drawBatch(b) { gl.bindVertexArray(b.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, b.verts, b.n); }

  // f: { levels, colors, lampPos, lampCol, routes, points, pointCount, time, fov }
  function draw(f) {
    if (lost) return;
    var u;
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.depthMask(true);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.viewport(0, 0, shadowSize, shadowSize);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(progs.depth.p); u = progs.depth.u;
    gl.uniformMatrix4fv(u.uLVP, false, lvp); gl.uniform1fv(u.uLevel, f.levels);
    drawBatch(B.box); drawBatch(B.cyl);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0.03, 0.028, 0.026, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    gl.useProgram(progs.box.p); u = progs.box.u;
    gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniformMatrix4fv(u.uLVP, false, lvp);
    gl.uniform1fv(u.uLevel, f.levels); gl.uniform3fv(u.uNode, f.colors);
    gl.uniform3fv(u.uLampPos, f.lampPos); gl.uniform3fv(u.uLampCol, f.lampCol);
    gl.uniform3fv(u.uEye, eye); gl.uniform3fv(u.uLight, LIGHT);
    gl.uniform1f(u.uTime, f.time); gl.uniform1f(u.uTexel, 1 / shadowSize);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, depthTex); gl.uniform1i(u.uShadow, 0);
    drawBatch(B.box); drawBatch(B.cyl);

    gl.enable(gl.BLEND); gl.depthMask(false);
    gl.disable(gl.CULL_FACE);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(progs.rt.p); u = progs.rt.u;
    gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniform4fv(u.uRoute, f.routes); gl.uniform1f(u.uTime, f.time);
    gl.bindVertexArray(routes.vao); gl.drawArrays(gl.TRIANGLES, 0, routes.n);

    gl.enable(gl.CULL_FACE);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(progs.glass.p); u = progs.glass.u;
    gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniform3fv(u.uEye, eye); gl.uniform3fv(u.uNode, f.colors);
    drawBatch(B.glass);

    gl.useProgram(progs.pt.p); u = progs.pt.u;
    gl.uniformMatrix4fv(u.uVP, false, vp);
    gl.uniform1f(u.uPx, canvas.height / (2 * Math.tan(f.fov / 2)));
    gl.bindVertexArray(pts.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, pts.buf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, f.points.subarray(0, f.pointCount * 8));
    gl.drawArrays(gl.POINTS, 0, f.pointCount);
    gl.bindVertexArray(null); gl.depthMask(true);
  }

  return { init: init, resize: resize, camera: camera, project: project, draw: draw, MAX_NODES: MAX_NODES, MAX_LAMPS: MAX_LAMPS };
})();
