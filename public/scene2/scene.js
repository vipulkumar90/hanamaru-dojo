// Hanamaru valley live wallpaper: pre-rendered pixel-art layers + a tiny WebGL2 compositor + a pooled Canvas2D particle layer.
// Layers (back to front): bg (sky, land, water; water ripples and star twinkle are shader work), clouds (slow drift),
// tree (wind sway, lantern pendulum), additive lantern/moon glow + pixel mist, then particles (petals, fireflies, shooting star).
// Static art never gets redrawn per frame by the CPU; one fullscreen pass per layer, 60 fps desktop, auto-degrades to 30.
const q = new URLSearchParams(location.search);
const MOOD = q.get('mood') === 'night' ? 'night' : 'dusk';
const NIGHT = MOOD === 'night';
const LOW = q.get('q') === 'low';
const PAUSED = q.get('paused') === '1';
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const IW = 1672, IH = 941, ASP = IW / IH;
const canvas = document.getElementById('gl'), fxCanvas = document.getElementById('fx');
const FOCUS_X = innerWidth < innerHeight ? 0.38 : 0.5; // portrait crops toward the tree/bridge, not dead centre

const VS = `#version 300 es
out vec2 vS; void main(){ vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2)); vS=vec2(p.x,1.-p.y); gl_Position=vec4(p*2.-1.,0,1); }`;

const FS = `#version 300 es
precision highp float;
in vec2 vS; out vec4 o;
uniform sampler2D uBg,uWater,uTree,uCloud;
uniform vec4 uView; uniform vec2 uPar; uniform float uT,uDepth,uStars,uAsp,uMood;
uniform int uMode; uniform vec3 uMoon; uniform vec4 uL[4]; uniform vec3 uLc, uMist;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
vec2 iuv(){ return uView.xy+(vS-.5)*uView.zw+uPar*uDepth; }
vec2 treeOff(vec2 p,float t){
  float w=smoothstep(.03,.46,p.x)*(1.-smoothstep(.0,.66,p.y));
  float ph=t*.62-p.x*2.6-p.y*1.4;
  float g=sin(ph)+.5*sin(ph*2.13+1.2)+.25*sin(t*.23);
  float fl=sin(t*2.1+p.x*58.+p.y*37.)*.00028*w;
  float lp=smoothstep(.05,.015,abs(p.x-.2055))*smoothstep(.52,.44,p.y)*smoothstep(.31,.34,p.y);
  return vec2(g*.0013*w+fl+lp*(p.y-.326)*.018*sin(t*1.3+.5), sin(t*.8+p.x*5.-p.y*3.)*.0004*w);
}
void main(){
  vec2 p=iuv();
  if(uMode==0){
    vec3 c=texture(uBg,p).rgb;
    float m=texture(uWater,p).r;
    if(m>.01){
      float d=clamp((p.y-.70)/.30,0.,1.);
      float row=floor(p.y*235.); float hr=h21(vec2(row,3.));
      float off=sin(uT*(.9+hr*.6)+row*.52+hr*6.28)*(.0007+.0020*d)+sin(uT*.45+row*.11)*.0009*d;
      vec2 q=p+vec2(off,0.);
      float mm=min(m,texture(uWater,q).r);
      vec3 cw=texture(uBg,q).rgb;
      c=mix(c,cw,mm);
      float sp=step(.968,h21(vec2(floor(p.x*418.+uT*(1.2+hr)),row+floor(uT*.7))));
      c+=sp*mm*(.05+.20*d)*mix(vec3(.95,.62,.5),vec3(.55,.62,.9),uMood);
    }
    if(uStars>0. && p.y<.58 && !(p.x>.6&&p.y>.34) && length((p-uMoon.xy)*vec2(uAsp,1.))>uMoon.z*1.2){
      float lum=dot(c,vec3(.299,.587,.114));
      float h=h21(floor(p*vec2(418.,235.)));
      float star=step(.5,lum)*step(c.r+.04,c.b)*step(.55,h);
      float tw=.5+.5*sin(uT*(.7+h*2.5)+h*60.);
      c*=1.+star*(tw*.6-.18);
    }
    o=vec4(c,1.);
  } else if(uMode==1){
    p.x-=sin(uT*.035)*.012; p.y+=sin(uT*.021+1.)*.002;
    o=texture(uCloud,p)*(.88+.12*sin(uT*.11+p.x*7.));
  } else if(uMode==2){
    o=texture(uTree,p-treeOff(p,uT));
  } else {
    float g=0.;
    for(int i=0;i<4;i++){ vec2 d=(p-uL[i].xy)*vec2(uAsp,1.); g+=uL[i].z*exp(-dot(d,d)/(uL[i].w*uL[i].w)); }
    vec3 col=uLc*g;
    float wm=texture(uWater,p).r;
    for(int i=1;i<4;i++){
      float dx=(p.x-uL[i].x)*uAsp, dy=p.y-uL[i].y;
      float ry=i==1?.10:.075;
      float reach=(i==1?.20:.14);
      float x=dx+sin(uT*1.4+floor(p.y*235.)*.7)*.004;
      col+=uLc*uL[i].z*.5*wm*step(.0,dy)*exp(-x*x/(.0016))*exp(-dy/ry)*smoothstep(reach,.0,dy);
    }
    vec2 md=(p-uMoon.xy)*vec2(uAsp,1.);
    col+=mix(vec3(.55,.35,.18),vec3(.28,.32,.5),uMood)*exp(-dot(md,md)/(uMoon.z*uMoon.z*5.))*(.5+.06*sin(uT*.3));
    vec2 cell=floor(p*vec2(418.,235.));
    float band=exp(-pow((p.y-.62)/.075,2.));
    float n=vn(vec2(cell.x*.05+uT*.02,cell.y*.25))*.6+vn(vec2(cell.x*.11-uT*.03,cell.y*.5))*.4;
    col+=uMist*band*smoothstep(.4,.85,n)*.055;
    o=vec4(col,0.);
  }
}`;

const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power', desynchronized: true });
if (!gl) { document.body.dataset.fallback = '1'; throw new Error('webgl2 unavailable'); }
function shader(type, src) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
const prog = gl.createProgram();
gl.attachShader(prog, shader(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
gl.useProgram(prog);
const U = {}; for (const n of ['uBg','uWater','uTree','uCloud','uView','uPar','uT','uDepth','uStars','uAsp','uMood','uMode','uMoon','uL','uLc','uMist']) U[n] = gl.getUniformLocation(prog, n);

function texture(unit, bitmap, mips) {
  const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, bitmap);
  if (mips) gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.uniform1i(U[['uBg','uWater','uTree','uCloud'][unit]], unit);
  return t;
}
const load = (name, premul) => fetch(name).then((r) => r.blob()).then((b) => createImageBitmap(b, { premultiplyAlpha: premul ? 'premultiply' : 'none', colorSpaceConversion: 'none' }));

// ---- layout (cover fit with a focal point; the picture is never stretched) ----
let W = 1, H = 1, DPR = 1, view = [0.5, 0.5, 1, 1], pxScale = 1;
let quality = LOW ? 1 : 2; // 2 full, 1 reduced resolution + fewer particles, 0 half frame rate
function layout() {
  W = innerWidth; H = innerHeight;
  DPR = Math.min(devicePixelRatio || 1, quality === 2 ? 1.5 : 1) * (quality === 2 ? 1 : 0.75);
  for (const c of [canvas, fxCanvas]) { c.width = Math.round(W * DPR); c.height = Math.round(H * DPR); }
  const s = Math.max(W / IW, H / IH) * 1.04; // 4 % margin leaves room for parallax without showing edges
  const fx = W / (IW * s), fy = H / (IH * s);
  const cx = Math.min(1 - fx / 2, Math.max(fx / 2, FOCUS_X)), cy = Math.min(1 - fy / 2, Math.max(fy / 2, 0.55));
  view = [cx, cy, fx, fy]; pxScale = s; // css px per image px
  gl.viewport(0, 0, canvas.width, canvas.height);
}
addEventListener('resize', layout);

// ---- scene constants (image uv) ----
const MOON = NIGHT ? [0.887, 0.135, 0.08] : [0.875, 0.254, 0.075];
const LANTERNS = NIGHT
  ? [[0.2055, 0.4236, 0.55, 0.035], [0.393, 0.7986, 0.6, 0.04], [0.634, 0.627, 0.42, 0.026], [0.742, 0.627, 0.42, 0.026]]
  : [[0.2055, 0.4236, 0.22, 0.03], [0.393, 0.7986, 0.26, 0.034], [0.634, 0.627, 0.18, 0.022], [0.742, 0.627, 0.18, 0.022]];
const LCOL = NIGHT ? [1.0, 0.62, 0.22] : [1.0, 0.55, 0.2];
const MISTCOL = NIGHT ? [0.52, 0.5, 0.95] : [1.0, 0.66, 0.66];
const lanternUniform = new Float32Array(16);
function treeSwayX(t) { // mirrors treeOff() at the hanging lantern
  const px = 0.2055, py = 0.4236;
  const w = sstep(0.03, 0.46, px) * (1 - sstep(0, 0.66, py));
  const ph = t * 0.62 - px * 2.6 - py * 1.4;
  const g = Math.sin(ph) + 0.5 * Math.sin(ph * 2.13 + 1.2) + 0.25 * Math.sin(t * 0.23);
  return g * 0.0013 * w + 0.5 * (py - 0.326) * 0.018 * Math.sin(t * 1.3 + 0.5);
}
function sstep(a, b, x) { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }

// ---- particles (pooled, no per-frame allocation) ----
const fx = fxCanvas.getContext('2d', { alpha: true });
const TAU = Math.PI * 2;
let seed = 0x9e3779b1;
const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296; };
const PETAL_COLORS = NIGHT ? ['#ffc2dc', '#ffa9cf', '#f1c9ff', '#fff0f6'] : ['#fff0f4', '#ffd0dc', '#ffb4c8', '#ffe2e8'];
const petalPath = new Path2D();
petalPath.moveTo(0, 0.95); petalPath.bezierCurveTo(-0.95, 0.4, -0.9, -0.6, -0.3, -0.9);
petalPath.quadraticCurveTo(-0.08, -1.0, 0.02, -0.55); petalPath.quadraticCurveTo(0.38, -1.05, 0.68, -0.6);
petalPath.bezierCurveTo(0.98, 0.05, 0.55, 0.68, 0, 0.95);
const NP = LOW ? 36 : 72;
const petals = Array.from({ length: NP }, (_, i) => ({ u: 0, v: 0, vu: 0, vv: 0, depth: 0, size: 1, phase: rnd() * TAU, spin: rnd() * TAU, flut: 1.1 + rnd() * 1.6, col: i % PETAL_COLORS.length, age: 0, life: 0, floating: false, rip: 0 }));
function spawnPetal(p, warm) {
  // Blossoms leave the lower and outer canopy edge, then ride the wind across the valley.
  const a = rnd();
  p.u = 0.06 + a * 0.5; p.v = 0.17 + (0.1 + a * 0.2) * rnd() + a * 0.12;
  p.depth = 0.5 + rnd() * 0.9; p.size = 0.75 + rnd() * 0.8 + p.depth * 0.45;
  p.vu = 0.02 * p.depth; p.vv = 0.018 + 0.02 * rnd();
  p.floating = false; p.rip = 0; p.age = 0; p.life = 9 + rnd() * 9;
  if (warm) { const t = rnd() * p.life * 0.9; p.age = t; p.u += p.vu * t * 1.6; p.v += p.vv * t * 1.6; }
}
for (const p of petals) spawnPetal(p, true);
const FLY = NIGHT ? Array.from({ length: LOW ? 7 : 13 }, () => ({ cu: 0.03 + rnd() * 0.62, cv: 0.62 + rnd() * 0.3, ru: 0.02 + rnd() * 0.05, rv: 0.015 + rnd() * 0.03, sp: 0.15 + rnd() * 0.25, ph: rnd() * TAU, pulse: 0.5 + rnd() * 0.9 })) : [];
const glowSprite = document.createElement('canvas'); glowSprite.width = glowSprite.height = 32;
{ const g = glowSprite.getContext('2d'), r = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  r.addColorStop(0, 'rgba(255,246,170,1)'); r.addColorStop(0.2, 'rgba(255,224,120,.45)'); r.addColorStop(1, 'rgba(255,214,110,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); }
const shoot = { t: -1, next: 14 + rnd() * 10, u: 0, v: 0 };
let parX = 0, parY = 0, wantX = 0, wantY = 0;
addEventListener('pointermove', (e) => { wantX = e.clientX / W - 0.5; wantY = e.clientY / H - 0.5; }, { passive: true });

const toX = (u) => ((u - (view[0] - view[2] / 2)) / view[2]) * W;
const toY = (v) => ((v - (view[1] - view[3] / 2)) / view[3]) * H;

function drawParticles(t, dt, windGust) {
  fx.setTransform(1, 0, 0, 1, 0, 0); fx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
  const art = pxScale * 4; // one art pixel in css px
  for (const p of petals) {
    p.age += dt;
    const dr = 1 - Math.exp(-1.4 * dt);
    if (!p.floating) {
      const wind = (0.03 + 0.03 * windGust) * p.depth + 0.008 * Math.sin(t * p.flut + p.phase);
      p.vu += (wind - p.vu) * dr; p.vv += ((0.024 + 0.014 * Math.sin(t * p.flut * 0.7 + p.phase)) - p.vv) * dr;
      p.u += p.vu * dt; p.v += p.vv * dt;
      if (p.v > 0.8 && p.u > 0.3 && p.depth < 1.1) { p.floating = true; p.rip = 0; p.age = 0; p.life = 7; }
    } else { p.rip += dt; p.u += 0.004 * dt; p.v += 0.0006 * dt; }
    if (p.u > 1.04 || p.v > 1.03 || p.age > p.life) { spawnPetal(p, false); continue; }
    const x = toX(p.u + parX * 0.0075 * 1.3), y = toY(p.v + parY * 0.0055 * 1.3);
    if (x < -20 || x > W + 20 || y < -20 || y > H + 20) continue;
    const fade = Math.min(1, p.age / 0.5) * (p.floating ? Math.max(0, 1 - p.age / p.life) : Math.min(1, (p.life - p.age) / 1.0));
    const spin = t * p.flut + p.spin, tum = Math.cos(spin), turn = 0.6 * Math.sin(spin * 0.43), sz = art * p.size * (p.floating ? 0.8 : 1);
    fx.globalAlpha = Math.min(1, fade * (0.35 + 0.65 * Math.min(1, p.depth)));
    fx.fillStyle = PETAL_COLORS[p.col];
    if (p.floating) {
      if (p.rip < 2) { fx.globalAlpha = (1 - p.rip / 2) * 0.28 * fade; fx.strokeStyle = '#cfd8ff'; fx.lineWidth = Math.max(1, art * 0.4); fx.beginPath(); fx.ellipse(x * DPR, y * DPR, art * (1 + p.rip * 4) * DPR, art * (0.35 + p.rip * 1.2) * DPR, 0, 0, TAU); fx.stroke(); }
      fx.globalAlpha = Math.min(1, fade * 0.8);
      fx.setTransform(DPR * sz, 0, 0, DPR * sz * 0.38, x * DPR, y * DPR);
    } else {
      const cs = Math.cos(turn), sn = Math.sin(turn);
      fx.setTransform(DPR * sz * cs * tum, DPR * sz * sn * tum, DPR * sz * (-sn + 0.18 * Math.sin(spin)), DPR * sz * cs, x * DPR, y * DPR);
    }
    fx.fill(petalPath);
    fx.setTransform(1, 0, 0, 1, 0, 0);
  }
  if (NIGHT) {
    fx.globalCompositeOperation = 'lighter';
    for (const f of FLY) {
      const a = t * f.sp + f.ph, u = f.cu + f.ru * Math.sin(a) + f.ru * 0.4 * Math.sin(a * 2.3), v = f.cv + f.rv * Math.sin(a * 1.3 + 1) - 0.01 * Math.sin(t * 0.07 + f.ph);
      const x = toX(u + parX * 0.0075), y = toY(v + parY * 0.0055);
      const k = Math.max(0, Math.sin(t * f.pulse * 1.6 + f.ph * 3)); const r = art * (3 + 4 * k);
      fx.globalAlpha = 0.15 + 0.85 * k * k; fx.drawImage(glowSprite, (x - r) * DPR, (y - r) * DPR, r * 2 * DPR, r * 2 * DPR);
    }
    fx.globalCompositeOperation = 'source-over';
    shoot.next -= dt;
    if (shoot.t < 0 && shoot.next <= 0) { shoot.t = 0; shoot.u = 0.45 + rnd() * 0.45; shoot.v = 0.04 + rnd() * 0.12; }
    if (shoot.t >= 0) {
      shoot.t += dt; const k = shoot.t / 0.9;
      if (k >= 1) { shoot.t = -1; shoot.next = 22 + rnd() * 25; }
      else {
        const x1 = toX(shoot.u - k * 0.22), y1 = toY(shoot.v + k * 0.1), x0 = toX(shoot.u - (k - 0.18) * 0.22), y0 = toY(shoot.v + (k - 0.18) * 0.1);
        const g = fx.createLinearGradient(x0 * DPR, y0 * DPR, x1 * DPR, y1 * DPR); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,.95)');
        fx.globalAlpha = Math.sin(k * Math.PI); fx.strokeStyle = g; fx.lineWidth = Math.max(1.5, art * 0.6) * DPR; fx.lineCap = 'round';
        fx.beginPath(); fx.moveTo(x0 * DPR, y0 * DPR); fx.lineTo(x1 * DPR, y1 * DPR); fx.stroke();
      }
    }
  }
  fx.globalAlpha = 1;
}

// ---- frame loop ----
let tex = null, T0 = 20, simT = T0, last = 0, slow = 0, frame = 0, running = false;
function draw(t, dt) {
  parX += (wantX - parX) * Math.min(1, dt * 2); parY += (wantY - parY) * Math.min(1, dt * 2);
  const idleX = Math.sin(t * 0.045) * 0.35, idleY = Math.cos(t * 0.037) * 0.3;
  gl.uniform4f(U.uView, view[0], view[1], view[2], view[3]);
  gl.uniform2f(U.uPar, (parX + idleX) * 0.0075, (parY + idleY) * 0.0055);
  gl.uniform1f(U.uT, t); gl.uniform1f(U.uAsp, ASP); gl.uniform1f(U.uMood, NIGHT ? 1 : 0); gl.uniform1f(U.uStars, NIGHT ? 1 : 0);
  gl.uniform3f(U.uMoon, MOON[0], MOON[1], MOON[2]); gl.uniform3f(U.uLc, ...LCOL); gl.uniform3f(U.uMist, ...MISTCOL);
  for (let i = 0; i < 4; i++) {
    const L = LANTERNS[i], flick = 0.86 + 0.09 * Math.sin(t * 7.3 + i * 3.1) + 0.05 * Math.sin(t * 13.7 + i * 5.3) + 0.04 * Math.sin(t * 2.1 + i);
    lanternUniform.set([L[0] + (i === 0 ? treeSwayX(t) : 0), L[1], L[2] * flick, L[3]], i * 4);
  }
  gl.uniform4fv(U.uL, lanternUniform);
  gl.disable(gl.BLEND);
  gl.uniform1i(U.uMode, 0); gl.uniform1f(U.uDepth, 0.3); gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.uniform1i(U.uMode, 1); gl.uniform1f(U.uDepth, 0.6); gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.uniform1i(U.uMode, 2); gl.uniform1f(U.uDepth, 1.4); gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.blendFunc(gl.ONE, gl.ONE);
  gl.uniform1i(U.uMode, 3); gl.uniform1f(U.uDepth, 0.9); gl.drawArrays(gl.TRIANGLES, 0, 3);
}
function tick(now) {
  if (!running) return;
  requestAnimationFrame(tick);
  if (document.hidden) { last = 0; return; }
  if (quality === 0 && (frame++ & 1)) return; // 30 fps fallback on weak GPUs
  const dt = last ? Math.min(0.1, (now - last) / 1000) : 0.016; last = now;
  simT += dt;
  // Frame-time watchdog: sustained slow frames step the quality down once (resolution, particles, then frame rate).
  slow = dt > (quality === 0 ? 0.045 : 0.026) ? slow + 1 : Math.max(0, slow - 1);
  if (slow > 90 && quality > 0) { quality--; slow = 0; layout(); if (quality < 2) for (let i = (petals.length >> 1); i < petals.length; i++) petals[i].age = 1e9; }
  draw(simT, dt);
  drawParticles(simT, dt, Math.sin(simT * 0.9) * 0.6 + Math.sin(simT * 0.37 + 2) * 0.4);
}
function stillFrame() { draw(T0 + 3, 0); fx.clearRect(0, 0, fxCanvas.width, fxCanvas.height); }

(async () => {
  const sfx = '-' + MOOD;
  const [bg, water, tree, clouds] = await Promise.all([load('bg' + sfx + '.webp'), load('water' + sfx + '.png'), load('tree' + sfx + '.webp', true), load('clouds' + sfx + '.webp', true)]);
  tex = [texture(0, bg, true), texture(1, water, false), texture(2, tree, true), texture(3, clouds, true)];
  layout();
  if (PAUSED || reduce.matches) stillFrame(); else { draw(simT, 0); running = true; requestAnimationFrame(tick); }
  // Reveal after a couple of real frames so the crossfade never exposes an unpainted canvas.
  requestAnimationFrame(() => requestAnimationFrame(() => { canvas.classList.add('on'); fxCanvas.classList.add('on'); window.__sceneReady = true; parent.postMessage({ type: 'hmd-scene-ready' }, '*'); }));
  addEventListener('visibilitychange', () => { last = 0; });
  reduce.addEventListener?.('change', () => { if (reduce.matches) { running = false; stillFrame(); } else if (!PAUSED && !running) { running = true; requestAnimationFrame(tick); } });
})().catch((e) => { console.error(e); document.body.dataset.fallback = '1'; });
