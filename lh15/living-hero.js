/* Living first screen for projectboki.com. No library. One WebGL2 canvas over the still painting.
   The still picture is the page's picture; everything here loads after the page has finished loading.
   window.BOKI_LH = {mode:"A"|"B"|"C", base:"lh/"}   A = living background, B = A + depth, C = B + her magic.
   Stops: reduced-motion, off screen, hidden tab, no WebGL2, lost context, too slow -> the still picture stays. */
(function () {
  "use strict";
  var O = window.BOKI_LH || {}, mode = O.mode || "C", base = O.base || "lh/", REC = !!O.rec, d = document;
  var calm = matchMedia("(prefers-reduced-motion: reduce)");
  var media = d.querySelector(".hero-media"), pic = media && media.querySelector(".hero-pic"), img = pic && pic.querySelector("img");
  if (!img || (calm.matches && !REC)) return;
  if (navigator.connection && navigator.connection.saveData) return;

  var NOISE = "float h1(float n){return fract(sin(n*127.1)*43758.5453);}" +
    "float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}" +
    "float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}";
  var HEAD = "#version 300 es\nprecision highp float;";
  // quad: clip position -> picture uv (0..1 of the painting), the same crop as CSS object-fit: cover
  var VS = HEAD + "in vec2 q;uniform vec4 uC;uniform vec4 uB;out vec2 uv;void main(){uv=mix(uB.xy,uB.zw,q);vec2 s=(uv-uC.xy)/uC.zw;gl_Position=vec4(s.x*2.-1.,1.-s.y*2.,0,1);}";
  // how far the ground slides at height y: the shore a little, the ice under her skates the most, so the skates never slip on the ice
  var PAR = "uniform vec2 uM;uniform float uHz;uniform float uAsp;" +
    "vec2 gpar(float y){float k=clamp((y-uHz)/(1.-uHz),0.,1.);return uM*(.0042+.0098*k)*vec2(1.,.35*uAsp);}";
  var BG = HEAD + "in vec2 uv;out vec4 o;uniform sampler2D sSky,sGr,sMk;uniform float t,uSky,uGy,uPh;" + NOISE + PAR +
    "vec3 sk(vec2 p){return texture(sSky,vec2(p.x,p.y/uSky)).rgb;}" +
    "float wave(float x,float y){return .5+.5*sin(x*5.3-t*.62+y*2.4+1.2*sin(x*2.1+t*.21));}" +
    "vec3 sky(vec2 p){" +
    " float a=smoothstep(uHz*.98,uHz*.62,p.y);" +
    " vec2 w=vec2(.0125*sin(p.y*6.+p.x*7.+t*.42)+.0055*sin(p.x*21.-t*.7+p.y*9.),.020*sin(p.x*8.+t*.36)+.009*sin(p.x*19.-t*.58));" +
    " p+=w*a;" +
    " float dir=sin(p.x*3.1+p.y*2.+.6)>0.?1.:1.;float f1=fract(t*.085),f2=fract(f1+.5);" +
    " vec2 v=vec2(.055*dir,-.006)*a;" +
    " vec3 c=mix(sk(p-v*(f1-.5)),sk(p-v*(f2-.5)),abs(f1-.5)*2.);" +
    " float m=smoothstep(.17,.52,max(c.g,c.b*.93)-c.r*.22)*a;" +
    " float r=n2(vec2(p.x*64.+2.*sin(p.y*3.+t*.3),t*.55+p.y*1.3))*n2(vec2(p.x*23.-t*.32,p.y*.9+t*.16));" +
    " float b=wave(p.x,p.y);" +
    " m*=mix(.5,1.,smoothstep(-.02,.12,c.g-c.r));" +
    " c*=1.+m*((r-.24)*.62+(b-.42)*.42);" +
    " c+=c*vec3(.30,1.,.80)*m*b*r*.45;" +
    " c/=max(1.,max(c.r,max(c.g,c.b))/.90);" +
    " return c;}" +
    "void main(){" +
    " vec2 g=gpar(uv.y);vec2 p=uv+g;vec2 mp=vec2(p.x,(p.y-uGy)/(1.-uGy));" +
    " vec4 mk=texture(sMk,vec2(mp.x,max(mp.y,.004))).bgra*smoothstep(.004,.02,mp.y);" + // read everywhere: a read inside an "if" drew a thin line across the sky on some graphics cards
    "" +
    " float gr=mk.b,ice=mk.g*(1.-mk.r);vec3 c=vec3(0);" +
    " if(gr<.999)c=sky(uv+uM*.0018*vec2(1.,.5*uAsp));" +
    " if(gr>.001){" +
    "  float k=clamp((p.y-uHz)/(1.-uHz),0.,1.),z=1./(k*.9+.19);" +
    "  float s=sin(z*34.+p.x*13.+t*1.15)*.6+sin(z*61.-p.x*29.-t*1.7)*.4+(n2(vec2(p.x*26.+t*.35,z*22.-t*.8))-.5)*1.5;" +
    "  vec2 q=mp+vec2(s*.0024*(.08+k)*ice,s*.0012*(.05+k)*ice);" +
    "  vec3 e=texture(sGr,q).rgb;" +
    "  float bl=wave(p.x+.02*s,uHz*2.-p.y);" +
    "  float gm=smoothstep(.02,.16,max(e.g,e.b)-e.r);" +
    "  e*=1.+ice*(.34*(bl-.45)*(.35+gm)+.05*s*smoothstep(.02,.32,k));" +
    "  e+=ice*vec3(.05,.34,.30)*bl*bl*smoothstep(.45,.95,n2(vec2(p.x*17.+.25*s,t*.22)))*(1.-k)*.42;" +
    // tiny glints of light that wake and fade on the ice
    "  vec2 cel=vec2(p.x*150.*uAsp,z*62.),id=floor(cel);float rr=h2(id),tw=pow(max(0.,sin(t*(.7+rr)+rr*40.)),24.);" +
    "  vec2 l=fract(cel)-.5;e+=ice*step(.955,rr)*tw*smoothstep(.34,.0,length(l*vec2(1.,1.6)))*vec3(.75,.95,1.)*.85*smoothstep(0.,.08,k);" +
    "  c=mix(c,e,gr);}" +
    " o=vec4(c+(h2(uv*917.+t)-.5)/255.,1.);}";
  // figure: Neve, her ribbon and the penguin, taken from the page's own painting
  var FIG = HEAD + "in vec2 uv;out vec4 o;uniform sampler2D sIm,sFg,sEd,sFx;uniform float t,uMag,uCut;uniform vec4 uB2,uFeet,uFace;" + PAR +
    "void main(){" +
    " vec2 sh=mix(gpar(uFeet.y),gpar(uFeet.x),smoothstep(uFeet.z,uFeet.w,uv.x));if(uCut>.5)sh=vec2(0);" +
    " vec2 p=uv+sh,bp=(p-uB2.xy)/(uB2.zw-uB2.xy);vec3 fx=vec3(0);" +
    " if(uMag>.5){fx=texture(sFx,bp).bgr;float ph=fx.b*11.;float w=fx.r*smoothstep(1.,1.5,length((p-uFace.xy)/uFace.zw));" +
    "  p+=w*vec2(.0046*sin(ph-t*1.25)+.0016*sin(ph*2.3+t*.9),.0062*cos(ph*.8-t*1.05)*uAsp*.6);bp=(p-uB2.xy)/(uB2.zw-uB2.xy);fx.gb=texture(sFx,bp).gr;}" +
    " float a=texture(sFg,bp).r;if(uCut>.5){o=vec4(0,0,0,a);return;}" +
    " vec3 c=mix(texture(sEd,bp).rgb,texture(sIm,p).rgb,smoothstep(.3,.75,a));" +
    " vec3 glow=vec3(0);if(uMag>.5&&fx.g>.02){float u=fx.b;" +
    "  float b1=fract(u*1.15-t*.21),b=exp(-pow((b1-.5)*8.5,2.));float b2=exp(-pow((fract(u*2.6-t*.34+.3)-.5)*13.,2.))*.4;b+=b2;" +
    "  vec3 ir=.58+.42*cos(6.2832*(u*2.6-t*.12+vec3(0.,.33,.62)));float lum=dot(c,vec3(.3,.5,.2));" +
    "  float in_=smoothstep(.55,.70,fx.g);" +
    "  c+=in_*(b*(ir*.52+.06)*(.35+lum*.8)+ir*.04);" +
    "  glow=ir*b*fx.g*fx.g*.42*(1.-in_*a);}" +
    " o=vec4(c*a+glow,a);}";
  // sprites: snow (three depths), glints, ice spray
  var PV = HEAD + "in vec4 s;in vec4 e;uniform float t,uPx,uKind;uniform vec4 uC,uFace;out vec4 v;out float k;" + NOISE + PAR +
    "void main(){vec2 p;float sz,a=1.;k=uKind;v=vec4(1);" +
    " if(uKind<2.5){" + // snow: e.x = depth 0,1,2
    "  float z=e.x,sp=z<.5?.030:z<1.5?.060:.125;p.y=fract(s.y+t*sp*(.75+.5*s.z)+uM.y*.004*z*z)*1.16-.08;" +
    "  p.x=fract(s.x-t*(.007+.009*z)*(.6+s.w)+.013*(1.+z)*sin(t*(.35+.5*s.z)+s.w*40.)+uM.x*(.004+.012*z*z)*-1.)*1.16-.08;" +
    "  sz=z<.5?2.+2.2*s.w:z<1.5?4.+4.6*s.w:15.+22.*s.w*s.w;a=z<.5?.62:z<1.5?.88:.42;" +
    "  a*=.75+.25*sin(t*(1.+2.*s.z)+s.w*30.);v.x=z;" +
    "  vec2 w=uC.xy+p*uC.zw;a*=smoothstep(1.,1.7,length((w-uFace.xy)/uFace.zw)+(z<.5?1.:0.));a*=smoothstep(-.08,.0,p.y)*smoothstep(1.08,1.,p.y);" +
    " }else if(uKind<3.5){" + // glint: s.xy = place on her, drawn as a four-point star
    "  p=(s.xy-gpar(e.y)-uC.xy)/uC.zw;float ph=fract(t*(.16+.12*s.z)+s.w);a=smoothstep(0.,.08,ph)*smoothstep(.26,.08,ph);sz=(16.+22.*s.z)*e.x*(.55+.45*a);v.y=a;" +
    " }else{" + // spray
    "  float life=fract(t*(.75+.6*s.z)+s.w);vec2 dir=e.zw*(.35+1.1*s.x)+vec2((s.y-.5)*.5,-(.25+s.y*.6));" +
    "  vec2 w=e.xy+vec2(dir.x*life*.052,(-dir.y*-1.*life*.055+life*life*.075)*uAsp)-gpar(e.y);p=(w-uC.xy)/uC.zw;" +
    "  a=smoothstep(0.,.08,life)*(1.-life)*.95;sz=(1.6+3.6*s.z*s.z)*(1.2-.5*life);}" +
    " v.w=a;gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0,1);gl_PointSize=max(1.,sz*uPx);}";
  var PF = HEAD + "in vec4 v;in float k;out vec4 o;void main(){vec2 q=gl_PointCoord*2.-1.;float r=length(q),a;" +
    "vec3 c=vec3(.95,.98,1.);if(k<2.5){a=v.x>1.5?smoothstep(1.,.05,r)*.8:smoothstep(1.,.35,r);}" +
    "else if(k<3.5){float s=max(0.,1.-abs(q.x)*1.02)*exp(-abs(q.y)*17.)+max(0.,1.-abs(q.y)*1.02)*exp(-abs(q.x)*17.);a=min(1.,s*1.1+exp(-r*r*26.))*(1.-smoothstep(.85,1.,r));c=vec3(.86,.97,1.);}" +
    "else a=smoothstep(1.,.2,r);a*=v.w;o=vec4(c*a,a*(k>2.5&&k<3.5?.0:1.));}";

  var gl, cv, wrap, P = {}, T = {}, cfg, key, vis = true, raf = 0, dead = false, t0 = 0, tt = 12, last = 0, mx = 0, my = 0, tx = 0, ty = 0, scale = 1, slow = 0, cnt = 0, bad = 0, parts = {}, dpr = 1, phone = false, W = 0, H = 0;

  function sh(ty, src) { var s = gl.createShader(ty); gl.shaderSource(s, src); gl.compileShader(s); return s; }
  function prog(v, f) {
    var p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f));
    gl.bindAttribLocation(p, 0, v === VS ? "q" : "s"); gl.bindAttribLocation(p, 1, "e"); gl.linkProgram(p); return p;
  }
  // The graphics chip compiles the three programs by itself; asking for a result early would hold the page until it is done (0.8 s on a phone), so ask only once it says so.
  function ready(ps) {
    var x = gl.getExtension("KHR_parallel_shader_compile"), end = Date.now() + 4000;
    return new Promise(function (ok) { (function look() { if (x && Date.now() < end && !gl.isContextLost() && !ps.every(function (p) { return gl.getProgramParameter(p, x.COMPLETION_STATUS_KHR); })) setTimeout(look, 16); else ok(); })(); });
  }
  function breathe() { return new Promise(function (ok) { setTimeout(ok, 0); }); }
  function linked(p) {
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error([gl.getProgramInfoLog(p)].concat(gl.getAttachedShaders(p).map(function (s) { return gl.getShaderInfoLog(s); })).join(" "));
    var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (var i = 0; i < n; i++) { var a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
    return { p: p, u: u };
  }
  function tex(unit, im, mip) {
    var x = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, x);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
    var w = unit === 4 || unit === 6 ? gl.CLAMP_TO_EDGE : gl.MIRRORED_REPEAT;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    if (mip) gl.generateMipmap(gl.TEXTURE_2D);
    if (im.close) im.close();
  }
  // Unpacked off the main thread where the browser can (site-perf-1228): handing the seven pictures over used to hold a phone's page for 0.3 s.
  function load(u) {
    if (!window.createImageBitmap) return plain(u);
    return fetch(u).then(function (r) { if (!r.ok) throw 0; return r.blob(); }).then(function (b) { return createImageBitmap(b, { premultiplyAlpha: "none", colorSpaceConversion: "none" }); }).catch(function () { return plain(u); });
  }
  function plain(u) { return new Promise(function (ok, no) { var i = new Image(); i.onload = function () { (i.decode ? i.decode() : Promise.resolve()).then(function () { ok(i); }, function () { ok(i); }); }; i.onerror = no; i.src = u; }); }
  function pts(name, a) { // [s4,e4] per point
    var v = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(a), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16); parts[name] = { v: v, n: a.length / 8 };
  }
  var sd = 7; function R() { sd = sd * 16807 % 2147483647; return sd / 2147483647; }

  function crop() { // the part of the painting the box shows: object-fit cover + the page's own object-position
    var pos = getComputedStyle(img).objectPosition.split(" "), px = parseFloat(pos[0]) / 100, py = parseFloat(pos[1]) / 100, k = Math.max(W / cfg.W, H / cfg.H), vw = W / k / cfg.W, vh = H / k / cfg.H;
    return [(1 - vw) * px, (1 - vh) * py, vw, vh];
  }
  var C;
  function size() {
    var r = wrap.getBoundingClientRect(); W = r.width; H = r.height; if (!W || !H) return;
    dpr = Math.min(window.devicePixelRatio || 1, phone ? 1.5 : 2); var px = W * H * dpr * dpr, cap = phone ? 1.0e6 : 2.6e6; if (px > cap) dpr *= Math.sqrt(cap / px);
    var w = Math.round(W * dpr * scale), h = Math.round(H * dpr * scale); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } C = crop();
  }
  function use(p) { gl.useProgram(p.p); var u = p.u; gl.uniform4fv(u.uC, C); if (u.t) gl.uniform1f(u.t, tt); if (u.uM) gl.uniform2f(u.uM, mx, my); if (u.uHz) gl.uniform1f(u.uHz, cfg.hz); if (u.uAsp) gl.uniform1f(u.uAsp, cfg.W / cfg.H); if (u.uFace) gl.uniform4fv(u.uFace, cfg.face); return u; }
  function dots(kind, name) { var q = parts[name]; if (!q) return; var u = use(P.pt); gl.uniform1f(u.uKind, kind); gl.uniform1f(u.uPx, cv.height / (phone ? 760 : 1000)); gl.bindVertexArray(q.v); gl.drawArrays(gl.POINTS, 0, q.n); }
  function quad(b, u) { gl.uniform4fv(u.uB, b); gl.bindVertexArray(parts.q); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
  function draw() {
    gl.viewport(0, 0, cv.width, cv.height); gl.disable(gl.BLEND);
    var u = use(P.bg); quad([C[0], C[1], C[0] + C[2], C[1] + C[3]], u);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); dots(0, "s0");
    u = use(P.fig); if (mode === "A") gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform1f(u.uCut, mode === "A" ? 1 : 0); gl.uniform1f(u.uMag, mode === "C" ? 1 : 0); gl.uniform4fv(u.uB2, cfg.box); gl.uniform4fv(u.uFeet, cfg.feet);
    var e = .012; quad([cfg.box[0] - e, cfg.box[1] - e, cfg.box[2] + e, cfg.box[3] + e], u);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (mode === "C") { dots(4, "sp"); dots(3, "gl"); }
    dots(1, "s1"); dots(2, "s2");
  }
  function step(now) {
    raf = 0; if (calm.matches) return stop(true); if (dead || !vis || d.hidden) return;
    raf = requestAnimationFrame(step); var dt = now - last;
    if (phone && dt < 30) return; // phones: 30 pictures a second is plenty for snow and saves battery
    last = now; bad = dt > 90 ? bad + 1 : Math.max(0, bad - .2); if (bad > 7) return stop(true); // no real graphics chip: plain picture within a second or two
    if (dt > 100) dt = 16; tt += dt / 1000;
    // a machine that cannot keep up gets fewer pixels, then the plain picture again. It never gets a slow page.
    if (cnt++ > 20) { slow += dt > (phone ? 45 : 24) ? 1 : 0; if (cnt >= 110) { if (slow > 45) { if (scale > .7) { scale *= .8; size(); } else return stop(true); } cnt = 21; slow = 0; } }
    aim(dt); draw();
  }
  function aim(dt) {
    if (mode === "A") { mx = my = 0; return; }
    if (phone) { tx = Math.sin(tt * .42) * .9; ty = Math.sin(tt * .31 + 1) * .7; }
    var k = 1 - Math.exp(-dt / 260); mx += (tx - mx) * k; my += (ty - my) * k;
  }
  function go() { if (!raf && !dead && vis && !d.hidden && !REC) { last = performance.now(); cnt = 0; slow = 0; bad = 0; raf = requestAnimationFrame(step); } }
  function stop(forever) { if (raf) cancelAnimationFrame(raf); raf = 0; if (forever) { dead = true; wrap.classList.remove("lh-on"); media.classList.remove("lh-full"); } }

  function build(a, pic0) {
    gl = cv.getContext("webgl2", { failIfMajorPerformanceCaveat: !REC && !O.soft, alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "high-performance", preserveDrawingBuffer: REC });
    if (!gl) throw new Error("no webgl2");
    var ps = [prog(VS, BG), prog(VS, FIG), prog(PV, PF)];
    return ready(ps).then(function () { P.bg = linked(ps[0]); P.fig = linked(ps[1]); P.pt = linked(ps[2]); return breathe(); }).then(function () { return fill(a, pic0); });
  }
  function fill(a, pic0) {
    var maps = { bg: { sSky: 0, sGr: 1, sMk: 2 }, fig: { sIm: 3, sFg: 4, sEd: 5, sFx: 6 } };
    for (var k in maps) { gl.useProgram(P[k].p); for (var n in maps[k]) if (P[k].u[n]) gl.uniform1i(P[k].u[n], maps[k][n]); }
    gl.useProgram(P.bg.p); gl.uniform1f(P.bg.u.uSky, cfg.sky); gl.uniform1f(P.bg.u.uGy, cfg.gy);
    var jobs = [[0, a[0]], [1, a[1], 1], [2, a[2], 1], [4, a[3], 1]]; if (mode !== "A") jobs.push([3, pic0, 1], [5, a[4]]); if (mode === "C") jobs.push([6, a[5]]);
    var v = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); parts.q = v;
    var N = phone ? [70, 26, 6] : [150, 62, 13];
    N.forEach(function (n, z) { var l = []; for (var i = 0; i < n; i++) l.push(R(), R(), R(), R(), z, 0, 0, 0); pts("s" + z, l); });
    if (mode === "C") {
      var g = []; cfg.g.forEach(function (q, i) { g.push(q[0], q[1], R(), R(), i >= cfg.g.length - 3 ? 2.1 : 1, cfg.feet[0], 0, 0); }); pts("gl", g);
      var s = []; cfg.spray.forEach(function (q) { for (var i = 0; i < (phone ? 16 : 34); i++) s.push(R(), R(), R(), R(), q[0], q[1], q[2], q[3]); }); pts("sp", s);
    }
    return jobs.reduce(function (q, j) { return q.then(function () { tex(j[0], j[1], j[2]); return breathe(); }); }, Promise.resolve()); // one picture at a time, the page can answer a finger in between
  }
  function start() {
    // same test as the page's own <source media>: the tall picture or the wide one
    phone = innerWidth < 900; key = matchMedia("(max-width: 899px) and (max-aspect-ratio: 13/10), (max-aspect-ratio: 1/1)").matches ? "p" : "d";
    var need = ["sky", "ground", "mask", "fig"]; if (mode !== "A") need.push("edge"); if (mode === "C") need.push("fx");
    Promise.all([fetch(base + key + ".json?v=4").then(function (r) { return r.json(); }), (img.decode ? img.decode().catch(function () { }) : Promise.resolve()).then(function () { return load(img.currentSrc || img.src); }).catch(function () { return img; })].concat(need.map(function (n) { return load(base + key + "-" + n + ".webp?v=4"); }))).then(function (r) {
      cfg = r[0]; wrap = d.createElement("div"); wrap.className = "lh"; cv = d.createElement("canvas"); cv.className = "lh-cv"; return build(r.slice(2), r[1]);
    }).then(function () {
      pic.parentNode.insertBefore(wrap, pic.nextSibling); wrap.appendChild(cv); /* the picture itself is never touched, so it still counts as painted when it was */ size(); draw();
      cv.addEventListener("webglcontextlost", function () { stop(true); });
      requestAnimationFrame(function () { wrap.classList.add("lh-on"); setTimeout(function () { if (!dead) media.classList.add("lh-full"); }, 950); });
      if (!phone && mode !== "A") d.getElementById("hero").addEventListener("pointermove", function (e) { if (e.pointerType === "touch") return; tx = (e.clientX / innerWidth - .5) * 2; ty = (e.clientY / innerHeight - .5) * 2; }, { passive: true });
      new IntersectionObserver(function (es) { vis = es[0].isIntersecting; vis ? go() : stop(); }, { threshold: .02 }).observe(media);
      d.addEventListener("visibilitychange", function () { d.hidden ? stop() : go(); });
      calm.addEventListener && calm.addEventListener("change", function () { if (calm.matches) stop(true); });
      var z; addEventListener("resize", function () { clearTimeout(z); z = setTimeout(function () { size(); if (!raf && !dead) draw(); }, 120); });
      window.LH = { frame: function (t, x, y) { tt = t; mx = x; my = y; draw(); }, stats: function () { return { t: tt, scale: scale, dead: dead, running: !!raf, w: cv.width, h: cv.height }; }, gl: gl };
      go(); d.lhReady = 1; d.dispatchEvent(new Event("lh-ready"));
    }).catch(function (e) { d.lhReady = 1; d.dispatchEvent(new Event("lh-ready")); if (window.console) console.warn("living hero off:", e && e.message); });
  }
  // the page first: nothing here is fetched until everything the page needs has arrived
  function later() { (window.requestIdleCallback || function (f) { setTimeout(f, 200); })(start, { timeout: 1500 }); }
  if (d.documentElement.classList.contains("ld-on")) start(); // the opening screen is up: it waits for this
  else if (d.readyState === "complete") later(); else addEventListener("load", later);
})();
