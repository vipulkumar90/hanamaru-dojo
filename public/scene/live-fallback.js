// Canvas2D "live" fallback for the valley scene, used when the WebGL2 engine cannot start.
// Draws the still frame into a 270px-high virtual frame and animates whole-pixel overlays at a held 12 fps.
// Deterministic: seeded rng only, no Math.random. All overlay positions are integers in virtual px.

const SW = 480, SH = 270, STEP = 1000 / 12;
const SUN = { u: 350, v: 95, r: 31 };
const MOON = { u: 397.7, v: 39, r: 22.7 };

function mulberry32(a) {
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const mixc = (c, h, w) => `rgb(${Math.round(lerp(c[0], h[0], w))},${Math.round(lerp(c[1], h[1], w))},${Math.round(lerp(c[2], h[2], w))})`;
const lerp3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

// Rough river mask on the still, in fractions of the 480x270 frame (the river is the only place for ripples/shimmer).
function isWater(fx, fy) {
  if (fy < 0.74) return false;
  if (fx > 0.69) return fy > 0.76 - (fx - 0.69) * 0.1;
  let L = fy < 0.75 ? 0.5 : Math.max(0.19, 0.52 - (fy - 0.75) * 3.3);
  if (fy > 0.92) L = 0.3;
  return fx > L;
}

export async function startLiveFallback({ mood = 'dusk', paused = false } = {}) {
  const night = mood === 'night';
  const img = await new Promise((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = () => rej(new Error('fallback image failed'));
    i.src = new URL(`./fallback-${night ? 'night' : 'dusk'}.png`, import.meta.url).href;
  });
  const still = document.createElement('canvas');
  still.width = SW; still.height = SH;
  const sctx = still.getContext('2d');
  sctx.imageSmoothingEnabled = false;
  sctx.drawImage(img, 0, 0, SW, SH);

  const cv = document.createElement('canvas');
  cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = 'position:fixed;display:block;image-rendering:pixelated;image-rendering:crisp-edges;pointer-events:none;';
  document.body.insertBefore(cv, document.body.firstChild);
  const ctx = cv.getContext('2d');
  const base = document.createElement('canvas');

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const still1 = paused || reduced;
  let step = 0, raf = 0, last = 0, acc = 0, renderFn = () => {}, advanceFn = () => {};

  function build() {
    const vw = innerWidth, vh = innerHeight, dpr = devicePixelRatio || 1;
    const H = SH, W = Math.max(48, Math.round(SH * vw / vh));
    const scale = Math.max(1, Math.ceil(Math.max(vw * dpr / W, vh * dpr / H)));
    cv.width = W; cv.height = H;
    const cssW = W * scale / dpr, cssH = H * scale / dpr;
    Object.assign(cv.style, { width: cssW + 'px', height: cssH + 'px', left: (vw - cssW) / 2 + 'px', top: (vh - cssH) / 2 + 'px' });

    // cover-fit the still: tree (left) stays in view on narrow screens
    const k = Math.max(W / SW, H / SH);
    const srcW = W / k, srcH = H / k;
    const sx = W < SW ? (W >= 300 ? (SW - W) * 0.4 : 0) : 0, sy = (SH - srcH) / 2;
    base.width = W; base.height = H;
    const bctx = base.getContext('2d', { willReadFrequently: true });
    bctx.imageSmoothingEnabled = false;
    bctx.drawImage(still, sx, sy, srcW, srcH, 0, 0, W, H);
    let px = null;
    try { px = bctx.getImageData(0, 0, W, H).data; } catch { /* tainted canvas: use default tones */ }
    const sample = (X, Y) => {
      const d = [night ? 50 : 230, night ? 90 : 130, night ? 120 : 130];
      if (!px) return d;
      const i = (clamp(Y, 0, H - 1) * W + clamp(X, 0, W - 1)) * 4;
      return [px[i], px[i + 1], px[i + 2]];
    };
    const mx = (u) => Math.round((u - sx) * k), my = (v) => Math.round((v - sy) * k);
    const waterV = (X, Y) => isWater((X / k + sx) / SW, (Y / k + sy) / SH);
    const rng = mulberry32(night ? 90210 : 4242);
    const R = rng;

    // ---- water shimmer ----
    const sunX = mx(night ? MOON.u : SUN.u);
    const strokes = [];
    for (let n = 0, tries = 0, want = Math.round(120 * W / SW); n < want && tries < 3000; tries++) {
      const X = Math.floor(R() * W), Y = Math.floor(my(SH * 0.74) + R() * (H - my(SH * 0.74)));
      if (Y >= H || !waterV(X, Y)) continue;
      const base0 = sample(X, Y);
      if (!night && base0[0] < 150) continue;
      const cw = Math.exp(-1 * (((X - sunX) / (W * 0.11 * Math.max(1, k * 0.6))) ** 2));
      const hi = night ? lerp3([150, 190, 225], [240, 228, 176], cw) : lerp3([255, 190, 170], [255, 232, 170], cw);
      const w = (night ? 0.28 : 0.24) + (night ? 0.42 : 0.5) * cw;
      const deep = (Y / k + sy) / SH;
      strokes.push({
        x: X, y: Y, len: Math.round((3 + (deep - 0.74) * 28 + R() * 3) * (1 + cw * 0.5)),
        per: 22 + Math.floor(R() * 40), ph: Math.floor(R() * 60), dir: R() < 0.5 ? -1 : 1,
        c1: mixc(base0, hi, w * 0.5), c2: mixc(base0, hi, w),
      });
      n++;
    }

    // ---- petals ----
    const pal = night
      ? { l: '#e9c9e6', m: '#b98ab9', s: '#8c629a' }
      : { l: '#ffdbe5', m: '#f4a0bb', s: '#c9688a' };
    const cx0 = mx(15), cx1 = Math.min(W - 1, mx(205)), cy0 = my(8), cy1 = my(100);
    const NP = Math.round(40 * clamp(W / SW, 0.6, 1.5));
    const petals = [];
    const SEQ = [3, 2, 1, 2];
    const spawn = (p) => {
      p.x = cx0 + R() * Math.max(1, cx1 - cx0); p.y = cy0 + R() * (cy1 - cy0);
      p.sc = R() < 0.4 ? 0 : R() < 0.6 ? 1 : 2;
      p.vy = 0.2 + R() * 0.22; p.fr = 0.2 + R() * 0.2; p.fa = 0.35 + R() * 0.45; p.ph = R() * 6.28;
      p.spin = 0.12 + R() * 0.2; p.landY = H * (0.7 + R() * 0.27); p.wk = 0.7 + R() * 0.6;
      p.age = 0; p.state = 0; p.timer = 0;
    };
    for (let i = 0; i < NP; i++) { const p = {}; spawn(p); p.state = 2; p.timer = Math.floor(R() * 120); petals.push(p); }
    const wind = (t) => Math.max(0.1, 0.36 + 0.18 * Math.sin(t * 0.011) + 0.13 * Math.sin(t * 0.027 + 1.3)
      + 0.9 * Math.exp(-1 * ((((t % 420) - 150) / 22) ** 2)));
    const hiR = night ? '#cfe0f0' : '#ffe9d0';
    const RIP = [
      [[-1, 0], [1, 0]],
      [[-2, 0], [2, 0], [0, -1], [0, 1]],
      [[-3, 0], [3, 0], [-2, -1], [2, -1], [-2, 1], [2, 1]],
      [[-4, 0], [4, 0], [-3, 1], [3, 1], [-3, -1], [3, -1]],
    ];
    const RIPA = [0.65, 0.5, 0.35, 0.2];

    function petalStep(t) {
      const wn = wind(t);
      for (let i = 0; i < NP; i++) {
        const p = petals[i];
        if (p.state === 2) { if (--p.timer <= 0) spawn(p); continue; }
        if (p.state === 0) {
          p.age++;
          p.x += wn * p.wk + Math.sin(t * p.fr + p.ph) * p.fa * 0.6;
          p.y += Math.max(0.05, p.vy + Math.cos(t * p.fr * 1.7 + p.ph) * 0.12);
          if (p.x > W + 4) { p.state = 2; p.timer = 20 + Math.floor(R() * 120); }
          else if (p.y >= p.landY) {
            p.state = 1; p.timer = 0; p.lx = Math.round(p.x); p.ly = Math.round(p.y);
            p.water = waterV(p.lx, p.ly);
          }
        } else {
          p.timer++;
          if (p.timer >= (p.water ? 11 : 6)) { p.state = 2; p.timer = 30 + Math.floor(R() * 200); }
        }
      }
    }
    // ---- stars / night ----
    const stars = [];
    const sky = (u, v) => !(u < 215 && v < 105) && Math.hypot(u - MOON.u, v - MOON.v) > MOON.r + 8;
    if (night) {
      for (let n = 0, tries = 0, want = Math.round(70 * clamp(W / SW, 0.5, 1.5)); n < want && tries < 2000; tries++) {
        const u = R() * SW, v = R() * 84;
        const X = mx(u), Y = my(v);
        if (X < 0 || X >= W - 1 || Y < 1 || !sky(u, v)) continue;
        stars.push({ x: X, y: Y, per: 24 + Math.floor(R() * 40), ph: Math.floor(R() * 60), cross: n % 17 === 3, c: R() < 0.6 ? '#eef3ff' : '#b8d0ff' });
        n++;
      }
    }
    const flies = [];
    if (night) {
      for (let i = 0; i < 6; i++) {
        flies.push({
          cu: 20 + i * 55 + R() * 20, cv: 195 + R() * 60, au: 10 + R() * 18, av: 5 + R() * 9,
          fu: 0.02 + R() * 0.03, fv: 0.03 + R() * 0.03, p1: R() * 6.28, p2: R() * 6.28, bf: 0.07 + R() * 0.08, bp: R() * 6.28,
        });
      }
    }
    let nextShoot = 100 + Math.floor(R() * 200), shootT = -1, sX = 0, sY = 0, sDy = 0.35;
    const sRight = Math.min(W - 6, mx(470)), sLeft = mx(300);
    const canShoot = night && sRight - sLeft > 30;

    // ---- dusk extras ----
    const clouds = [];
    if (!night) {
      const cl = mx(225);
      [[0.17, 34, 5], [0.28, 26, 7]].forEach(([fv, len, sp], i) => clouds.push({ x: cl + R() * (W - cl), y: my(fv * SH), len, sp, i }));
    }
    const mist = [[157, 70], [162, 90], [166, 60]].map(([v, len], i) => ({ x: R() * W, y: my(v), len, i }));
    const cloudBase = mx(215);

    const sunPx = mx(SUN.u), sunPy = my(SUN.v), sunR = SUN.r * k;
    const moonPx = mx(MOON.u), moonPy = my(MOON.v), moonR = MOON.r * k;
    function halo(cxp, cyp, r, rgb, A) {
      ctx.fillStyle = rgb;
      const bands = [[1, 4, 1], [4, 9, 0.6], [9, 16, 0.3]];
      for (const [a, b, f] of bands) {
        ctx.globalAlpha = A * f;
        const ri = r + a, ro = r + b;
        for (let dy = -Math.floor(ro); dy <= Math.floor(ro); dy++) {
          const xo = Math.floor(Math.sqrt(ro * ro - dy * dy));
          const y = cyp + dy;
          if (y < 0 || y >= H) continue;
          if (dy * dy < ri * ri) {
            const xi = Math.ceil(Math.sqrt(ri * ri - dy * dy));
            ctx.fillRect(cxp + xi, y, xo - xi + 1, 1); ctx.fillRect(cxp - xo, y, xo - xi + 1, 1);
          } else ctx.fillRect(cxp - xo, y, 2 * xo + 1, 1);
        }
      }
      ctx.globalAlpha = 1;
    }

    advanceFn = () => {
      step++;
      petalStep(step);
      for (const c of clouds) { if (step % c.sp === 0) { c.x++; if (c.x > W + 2) c.x = cloudBase - c.len; } }
      for (const m of mist) { if (step % 7 === 0) { m.x++; if (m.x > W) m.x = -m.len; } }
      if (night && canShoot) {
        if (shootT < 0 && step >= nextShoot) {
          shootT = 0; sX = sLeft + R() * (sRight - sLeft); sY = my(6 + R() * 32); sDy = 0.3 + R() * 0.15;
        } else if (shootT >= 0 && ++shootT > 9) { shootT = -1; nextShoot = step + 360 + Math.floor(R() * 180); }
      }
    };
    for (let i = 0; i < 420; i++) advanceFn();

    renderFn = () => {
      const t = step;
      ctx.globalAlpha = 1;
      ctx.drawImage(base, 0, 0);
      if (!night) {
        ctx.fillStyle = '#ffe4c8';
        for (const m of mist) {
          ctx.globalAlpha = 0.05 + 0.04 * Math.sin(t * 0.03 + m.i * 2);
          ctx.fillRect(m.x, m.y, m.len, 1);
        }
        ctx.fillStyle = '#ffe8d2';
        for (const c of clouds) {
          ctx.globalAlpha = 0.5;
          ctx.fillRect(c.x, c.y, c.len, 1);
          ctx.globalAlpha = 0.3;
          ctx.fillRect(c.x + 5 + c.i * 3, c.y - 1, Math.round(c.len * 0.5), 1);
          ctx.fillRect(c.x - 4, c.y + 1, Math.round(c.len * 0.35), 1);
        }
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'lighter';
        halo(sunPx, sunPy, sunR, '#ff9a4a', 0.05 + 0.03 * Math.sin(t * 0.045));
        ctx.globalCompositeOperation = 'source-over';
      } else {
        ctx.globalCompositeOperation = 'lighter';
        halo(moonPx, moonPy, moonR, '#9aa8d0', 0.05 + 0.025 * Math.sin(t * 0.04));
        ctx.globalCompositeOperation = 'source-over';
      }
      for (const s of strokes) {
        const q = ((t + s.ph) % s.per) / s.per;
        if (q > 0.8) continue;
        ctx.fillStyle = q < 0.15 || q > 0.62 ? s.c1 : s.c2;
        ctx.fillRect(s.x + (q > 0.35 ? s.dir : 0), s.y, s.len, 1);
      }
      if (night) {
        for (const s of stars) {
          const q = ((t + s.ph) % s.per) / s.per, tri = q < 0.5 ? q * 2 : 2 - q * 2, idx = Math.floor(tri * 3.99);
          ctx.fillStyle = s.c;
          ctx.globalAlpha = [0.2, 0.45, 0.75, 1][idx];
          ctx.fillRect(s.x, s.y, 1, 1);
          if (s.cross && idx >= 2) {
            ctx.globalAlpha *= 0.5;
            ctx.fillRect(s.x - 1, s.y, 1, 1); ctx.fillRect(s.x + 1, s.y, 1, 1);
            ctx.fillRect(s.x, s.y - 1, 1, 1); ctx.fillRect(s.x, s.y + 1, 1, 1);
          }
        }
        ctx.globalAlpha = 1;
      }
      // petals
      for (let i = 0; i < NP; i++) {
        const p = petals[i];
        if (p.state === 2) continue;
        if (p.state === 1) {
          if (p.water) {
            const f = p.timer < 3 ? 0 : p.timer < 6 ? 1 : p.timer < 9 ? 2 : 3;
            if (p.timer >= 1) {
              ctx.fillStyle = hiR; ctx.globalAlpha = RIPA[f];
              for (const o of RIP[f]) ctx.fillRect(p.lx + o[0], p.ly + o[1], 1, 1);
              ctx.globalAlpha = 1;
              continue;
            }
          } else if (p.timer >= 4) continue;
        }
        const X = p.state === 1 ? p.lx : Math.round(p.x), Y = p.state === 1 ? p.ly : Math.round(p.y);
        const tw = SEQ[Math.floor(t * p.spin + p.ph) & 3];
        const w = p.sc === 0 ? Math.min(2, tw) : p.sc === 1 ? Math.min(2, tw + (tw === 1 ? 0 : 0)) : tw;
        ctx.globalAlpha = p.state === 1 ? 0.6 - p.timer * 0.12 : p.age < 3 ? 0.35 + 0.2 * p.age : 1;
        ctx.fillStyle = p.sc === 0 ? pal.m : pal.l;
        ctx.fillRect(X, Y, w, 1);
        if (p.sc > 0) {
          ctx.fillStyle = pal.m; ctx.fillRect(X, Y + 1, w, 1);
          if (p.sc === 2 && w > 1) { ctx.fillStyle = pal.s; ctx.fillRect(X + w - 1, Y + 1, 1, 1); }
        }
      }
      ctx.globalAlpha = 1;
      if (night) {
        for (const f of flies) {
          const u = f.cu + f.au * Math.sin(t * f.fu + f.p1), v = f.cv + f.av * Math.sin(t * f.fv + f.p2);
          const X = mx(u), Y = my(v);
          if (X < 1 || X >= W - 1) continue;
          const b = Math.sin(t * f.bf + f.bp);
          if (b < -0.1) continue;
          if (b > 0.5) {
            ctx.fillStyle = '#d9e87a'; ctx.globalAlpha = 0.22;
            ctx.fillRect(X - 1, Y, 1, 1); ctx.fillRect(X + 1, Y, 1, 1); ctx.fillRect(X, Y - 1, 1, 1); ctx.fillRect(X, Y + 1, 1, 1);
            ctx.globalAlpha = 1; ctx.fillStyle = '#f6f4a0';
            ctx.fillRect(X, Y, b > 0.85 ? 2 : 1, 1);
          } else { ctx.globalAlpha = 0.6; ctx.fillStyle = '#e8e68a'; ctx.fillRect(X, Y, 1, 1); }
          ctx.globalAlpha = 1;
        }
        if (shootT >= 0) {
          ctx.fillStyle = '#f4f6ff';
          for (let i = 0; i < 8; i++) {
            const d = shootT * 7 - i;
            if (d < 0) continue;
            ctx.globalAlpha = 1 - i / 9;
            ctx.fillRect(Math.round(sX - d), Math.round(sY + d * sDy), 1, 1);
          }
          ctx.globalAlpha = 1;
        }
      }
    };
    renderFn();
  }

  function tick(ts) {
    raf = requestAnimationFrame(tick);
    if (!last) last = ts;
    acc += ts - last; last = ts;
    if (acc < STEP) return;
    acc = acc > 500 ? 0 : acc - STEP;
    advanceFn(); renderFn();
  }
  const start = () => { if (!raf && !still1) { last = 0; raf = requestAnimationFrame(tick); } };
  const stop = () => { cancelAnimationFrame(raf); raf = 0; };
  let rt = 0;
  const onResize = () => { clearTimeout(rt); rt = setTimeout(build, 150); };
  const onVis = () => (document.hidden ? stop() : start());
  addEventListener('resize', onResize);
  document.addEventListener('visibilitychange', onVis);
  build();
  if (!document.hidden) start();
  return { stop() { stop(); removeEventListener('resize', onResize); document.removeEventListener('visibilitychange', onVis); cv.remove(); } };
}
