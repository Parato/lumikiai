// Behind the page lies the game's own mountain, and it stays where it is while one reads. The page scrolls, the world does not.
// How fast somebody scrolls changes nothing here: Lumi strolls a few steps, and when one has arrived at another place, it grows in slowly from the left, the way she walks:
// the forest leaf by leaf, the cave in crystals, the ash garden along a glowing edge, the summit as frost, the night in the light of fireflies.
(async () => {
  const canvas = document.getElementById('world'), front = canvas.getContext('2d', { alpha: false });
  const second = document.createElement('canvas'), back = second.getContext('2d'); // the place that is just coming
  let g = front;
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, scenes = [...document.querySelectorAll('[data-scene]')];
  const BAYER = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21];
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, smooth = v => (v = clamp(v, 0, 1)) * v * (3 - 2 * v);
  const art = {}, small = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  const image = n => art[n] ??= (() => { const i = new Image(); i.src = `world/${n}.webp?6`; return i; })();
  const there = n => { const i = image(n); return i.complete && i.naturalWidth > 0 ? i : null; };

  // ---- how large a pixel is: always whole ones
  let W, H, S, b, off;
  const size = () => {
    const d = devicePixelRatio || 1, w = canvas.clientWidth * d, h = canvas.clientHeight * d;
    let k = Math.max(2, Math.ceil(Math.max(w / 480, h / (w < h ? 330 : 270)) - .02));
    if (k === 7) k = 8;
    const by = k > 3 ? k % 3 ? k % 2 ? 1 : 2 : k / 2 % 1 ? 3 : k / 2 : 1;
    b = k / by; S = k / d;
    const bw = Math.ceil(w / by), bh = Math.ceil(h / by);
    if (canvas.width !== bw || canvas.height !== bh) { canvas.width = second.width = bw; canvas.height = second.height = bh; }
    W = bw / b; H = bh / b; off = H - 270;
    front.imageSmoothingEnabled = back.imageSmoothingEnabled = false;
  };
  // where she is on the screen: beside the boards, if there is room for her
  const spot = () => { const side = (innerWidth - Math.min(1180, innerWidth - 48)) / 2; return W * (side > 70 ? 1 - side / 2 / innerWidth : innerWidth > 900 ? .7 : .5); };
  const snap = v => Math.round(v * b) / b;
  const put = (i, x, y, a = 1) => { if (!i || a <= 0 || x > W || x + i.width < 0) return; g.globalAlpha = a; g.drawImage(i, snap(x), snap(y)); g.globalAlpha = 1; };
  const part = (i, sx, sy, w, h, x, y, flip) => {
    if (!i || x > W || x + w < 0) return;
    if (!flip) return g.drawImage(i, sx, sy, w, h, snap(x), snap(y), w, h);
    g.save(); g.translate(snap(x) + w, snap(y)); g.scale(-1, 1); g.drawImage(i, sx, sy, w, h, 0, 0, w, h); g.restore();
  };
  const glow = (x, y, r, c, a) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, c); q.addColorStop(1, c.slice(0, 7) + '00'); g.globalCompositeOperation = 'lighter'; g.globalAlpha = a; g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; };

  // the sky; above the painted one (tall screens) it goes on as in a mirror
  const heaven = (i, x, y) => {
    if (!i) return;
    put(i, x, y);
    if (y > 0) { g.save(); g.translate(snap(x), snap(y)); g.scale(1, -1); g.drawImage(i, 0, 0); g.restore(); }
  };

  // ---- the edge of the light, in dots: eight pictures, because the dots stay where they are while it moves on
  const EDGE = 72, edges = [...Array(8)].map((_, phase) => {
    const c = small(EDGE, 400), x = c.getContext('2d'), p = x.createImageData(EDGE, 400);
    for (let j = 0; j < 400; j++) for (let i = 0; i < EDGE; i++) p.data[(j * EDGE + i) * 4 + 3] = (BAYER[(j & 7) * 8 + (i + phase & 7)] + .5) / 64 < 1 - i / EDGE ? 255 : 0;
    x.putImageData(p, 0, 0); return c;
  });
  const land = small(8, 8), lg = land.getContext('2d'), rim = small(EDGE, 400), rg = rim.getContext('2d');

  const data = await fetch('world/world.json?6').then(r => r.json());
  for (const n of [1, 2, 3, 4]) {
    const w = data[n], p = w.path, high = [];
    for (let i = 0; i < p.length; i++) { let s = 0, c = 0; for (let k = Math.max(0, i - 14); k <= Math.min(p.length - 1, i + 14); k++) { s += p[k]; c++; } high[i] = s / c; }
    const read = (l, x) => { const v = clamp((x - w.path0) / w.step, 0, l.length - 1.001), i = v | 0; return l[i] + (l[i + 1] - l[i]) * (v - i); };
    w.on = x => read(p, x); w.high = x => read(high, x);
    w.files = [`${n}-land0`, `${n}-land1`, `${n}-moves`, `${n}-sky`, ...w.layers.map(l => l[0]), ...w.near.map(l => l[0]), ...(w.clouds || []).map(l => l[0]), ...(w.moon ? [`${n}-moon`] : [])];
  }
  const LUMI = { idle: [0, 1, 2, 3, 0, 1, 2, 3, 0, 1, 2, 3, 0, 4, 2, 3], side: [13, 14, 15, 16] };
  let lumi = [0, 0], walked = 0, moving = false, right = true;
  const she = (x, y, t, a = 1) => {
    const f = moving ? LUMI.side[(walked / 4 | 0) & 3] : LUMI.idle[(calm ? 0 : t * 7 | 0) % 16];
    glow(x, y - 12, 44, '#4fb4ff', .22 * a); g.globalAlpha = a; part(there('lumi'), f * 40, 0, 40, 36, Math.round((x - 20) * b) / b, Math.round((y - 29) * b) / b, moving && !right);
  };

  // ---- small things in the air, by world: fireflies, glitter, embers, snow
  const AIR = { 1: ['#d8f078', 14, 3, -2], 2: ['#a8f0ff', 18, 0, 2], 3: ['#ff9a48', 22, 5, -9], 4: ['#ffffff', 46, -14, 17] };
  const air = (n, t, cx, cy) => {
    const [c, many, vx, vy] = AIR[n]; g.fillStyle = c;
    for (let i = 0; i < many; i++) {
      const s = i * 7.31, near = .6 + (i % 5) * .2;
      const x = ((i * 97.3 + t * vx * near + 7 * Math.sin(t * .6 + s) - cx * near) % (W + 20) + W + 20) % (W + 20) - 10, y = ((i * 61.7 + t * vy * near + 4 * Math.sin(t * .9 + s)) % (H + 10) + H + 10) % (H + 10) - 5;
      g.globalAlpha = n === 4 ? .8 : .25 + .65 * Math.max(0, Math.sin(t * (1 + i % 3 * .4) + s)); const r = n === 4 && i % 4 === 0 ? 2 : 1; g.fillRect(snap(x), snap(y), r, r);
    }
    g.globalAlpha = 1;
  };

  // ---- a card. k: how far one has walked on it, 0..1
  const card = (n, k, t) => {
    const w = data[n], middle = w.from_ + 240 + (w.to - w.from_) * k, side = (W - 480) / 2, cx = middle - W / 2;
    const lx = cx + spot(), cy = clamp(w.high(lx) - 165, 0, 130), oy = off - cy, lit = Math.round(lx) + 70;
    lumi = [lx - cx, w.on(lx) + oy];

    g.fillStyle = { 1: '#0a1140', 2: '#0b0a24', 3: '#1b1030', 4: '#5c88b4' }[n]; g.fillRect(0, 0, W, H);
    const sky = there(`${n}-sky`);
    for (const x of W > 480 ? [side - 480, side, side + 480] : [side]) heaven(sky, x, off);
    if (w.moon) { const q = w.moon.keys; let v = q[q.length - 1][1]; for (let i = 1; i < q.length; i++) if (middle < q[i][0]) { v = q[i - 1][1] + (q[i][1] - q[i - 1][1]) * clamp((middle - q[i - 1][0]) / (q[i][0] - q[i - 1][0]), 0, 1); break; } put(there(`${n}-moon`), side + v, off + w.moon.y); }
    for (const [img, x, y, vx, fx, fy] of w.clouds || []) { const i = there(img); if (i) { const all = W + i.width; put(i, ((x + t * vx - fx * middle) % all + all) % all - i.width, off + y - fy * cy); } }
    for (const [img, x, y, fx, fy] of w.layers) put(there(img), side + x - fx * middle, off + y - fy * cy);
    // over what still sleeps the sky is dark as well
    const q = g.createLinearGradient(lit - cx - 60, 0, lit - cx + 170, 0), dark = { 1: '5,8,28', 2: '3,4,18', 3: '14,7,24', 4: '10,18,52' }[n];
    q.addColorStop(0, `rgba(${dark},0)`); q.addColorStop(1, `rgba(${dark},.5)`); g.fillStyle = q; g.fillRect(0, 0, W, H);

    const l0 = there(`${n}-land0`), l1 = there(`${n}-land1`);
    if (l0 && l1) {
      const lw = Math.ceil(W) + 2, x0 = Math.floor(cx), f = lit - EDGE / 2 - x0;
      if (land.width !== lw) { land.width = lw; land.height = 400; }
      lg.globalCompositeOperation = 'copy'; lg.drawImage(l0, w.from_ - x0, 0); lg.globalCompositeOperation = 'source-over';
      if (f > 0) { lg.clearRect(0, 0, f, 400); lg.drawImage(l1, x0 - w.from_, 0, Math.min(f, lw), 400, 0, 0, Math.min(f, lw), 400); }
      rg.globalCompositeOperation = 'copy'; rg.drawImage(l1, w.from_ - x0 - f, 0); rg.globalCompositeOperation = 'destination-in'; rg.drawImage(edges[(f + x0) & 7], 0, 0);
      lg.drawImage(rim, f, 0); put(land, x0 - cx, oy);
    }
    const sheet = there(`${n}-moves`), z = 3.6, draw = behind => {
      for (const [img, x, y, mw, fps, mz] of w.moves) {
        if ((mz >= z) !== behind || x > cx + W || x + mw < cx) continue;
        const a = clamp((lit - 20 - x - mw / 2) / 40, 0, 1);
        if (a <= 0) continue;
        const cs = w.cells[img], c = cs[calm ? 0 : (t * fps | 0) % cs.length];
        if (!c) continue;
        g.globalAlpha = a; part(sheet, c[0], c[1], c[2], c[3], x + c[4] - cx, y + c[5] + oy); g.globalAlpha = 1;
      }
    };
    draw(true); draw(false);
    if (n === 4) { g.fillStyle = 'rgba(24,34,92,.24)'; g.fillRect(0, 0, W, H); }
    if (!calm) air(n, t, cx, cy);
    for (const [img, x, y, w_, h, f, fy, lamp] of w.near) {
      const px = side + x - f * middle, i = there(img);
      if (!i || px > W || px + w_ < 0) continue;
      const a = clamp((lit - lamp) / 80, 0, 1), py = off + y - fy * cy;
      // nothing may stand right in front of her
      const over = Math.max(0, 1 - Math.max(0, Math.abs(px + w_ / 2 - lumi[0]) - w_ / 2) / 26) * (py < lumi[1] - 6 ? 1 : 0) * (f > 1.5 ? .86 : w_ < 700 ? .6 : 0);
      g.globalAlpha = 1 - over; part(i, 0, 0, w_, h, px, py); g.globalAlpha = a * (1 - over); if (a > 0) part(i, w_, 0, w_, h, px, py); g.globalAlpha = 1;
    }
  };

  // ---- the camp of the title. gone: she has left, somebody still sits there
  const foot = document.querySelector('footer'), camp = (k, t, gone) => {
    const slack = Math.max(0, 480 - W), focus = gone ? 236 : W < 300 ? 254 : 262, go = 0;
    const x0 = -clamp(focus - W / 2 + (W < 300 ? go * 130 : 0), 0, slack) + Math.max(0, (W - 480) / 2), lift = gone ? Math.max(0, innerHeight - foot.getBoundingClientRect().top) / S : 0, sink = Math.max(0, -off) * .75 + (gone ? 10 : 22 * k);
    g.fillStyle = '#0c1440'; g.fillRect(0, 0, W, H);
    heaven(there('camp-sky'), x0, Math.max(0, off));
    const far = off + sink, up = off - lift;
    put(there('camp-moon'), x0 + 328, far * (off < 0 ? .9 : 1) - 10); put(there(gone ? 'camp-awake' : 'camp-mountain'), x0, far);
    put(there(gone ? 'camp-cold' : 'camp-ground'), x0, up);
    if (gone) { put(there('camp-ground'), x0, up, .55); }
    const fx = x0 + 262, fy = up + 231.8;
    if (gone) { g.fillStyle = 'rgba(8,10,40,.30)'; g.fillRect(0, 0, W, H); }
    glow(fx, fy - 8, 90, '#ff9a48', .2);
    const px = x0 + 216, py = up + 248, breath = calm ? 0 : (t * 2.2 | 0) % 4, seat = i => part(there('pip-sits'), i * 64, 0, 64, 56, px - 32, py - 48);
    seat(6); part(there('pip'), breath * 48, 0, 48, 48, px - 24, py - 44); seat(breath); seat(4);
    part(there('fire'), (calm ? 0 : (t * 9 | 0) % 8) * 28, 0, 28, 30, fx - 14, fy - 27);
    lumi = gone ? [fx, fy] : [x0 + 306, up + 247];
    if (calm) return;
    // sparks
    for (let i = 0; i < 9; i++) { const v = (t * (.16 + i % 4 * .03) + i * .37) % 1; g.globalAlpha = (1 - v) * .9; g.fillStyle = i % 3 ? '#ff9a48' : '#ffe08a'; g.fillRect(snap(fx + (i * 7.7 % 14 - 7) + 9 * Math.sin(v * 5 + i)), snap(fy - 14 - v * 74), 1, 1); }
    g.globalAlpha = 1;
  };

  // ---- how a place grows in. Every pixel has its moment (0..255): mostly from left to right, but in the shapes of the place that is coming
  const rnd = (i, j, k) => { const v = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v); };
  const wave = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = smooth(x - i), v = smooth(y - j), a = rnd(i, j, 1), b_ = rnd(i + 1, j, 1), c = rnd(i, j + 1, 1), d = rnd(i + 1, j + 1, 1); return a + (b_ - a) * u + (c - a) * v + (a - b_ - c + d) * u * v; };
  // seeds that each begin at their own moment and grow into one another. far(dx, dy, seed) gives the shape, own: how much the moments differ
  const grown = (x, y, cell, own, far) => {
    let best = 9; const i0 = Math.floor(x / cell), j0 = Math.floor(y / cell);
    for (let j = j0 - 1; j < j0 + 2; j++) for (let i = i0 - 1; i < i0 + 2; i++) { const w = rnd(i, j, 2), d = far(x / cell - i - .15 - .7 * w, y / cell - j - .15 - .7 * rnd(i, j, 3), w) + own * rnd(i, j, 4); if (d < best) best = d; }
    return best;
  };
  const SHAPES = {
    // leaves, each lying its own way
    1: { wide: .30, rim: [214, 136, 44], core: [255, 226, 122], at: (x, y) => grown(x, y, 22, .8, (a, c, s) => { const t = s * 6.283, u = a * Math.cos(t) + c * Math.sin(t), v = c * Math.cos(t) - a * Math.sin(t); return Math.max(Math.abs(u) * .8, Math.abs(v) * 1.3 + u * u * 1.1); }) },
    // crystals: straight edges, tall
    2: { wide: .32, rim: [84, 170, 238], core: [214, 250, 255], at: (x, y) => grown(x + y * .24, y, 27, .9, (a, c) => Math.max(Math.abs(a) * 1.9, Math.abs(a * 1.1 + c * .62), Math.abs(a * 1.1 - c * .62))) },
    // paper that burns
    3: { wide: .34, rim: [226, 92, 34], core: [255, 214, 110], char: 1, at: (x, y) => wave(x / 46, y / 46) * .6 + wave(x / 17 + 9, y / 17) * .28 + wave(x / 6, y / 6 + 5) * .12 },
    // frost: from the ground up, in small stars
    4: { wide: .36, rim: [150, 196, 240], core: [255, 255, 255], at: (x, y, h) => grown(x, y, 17, .6, (a, c, s) => Math.hypot(a, c) * (1.45 - .8 * Math.abs(Math.cos((Math.atan2(c, a) + s * 6) * 3)))) + .9 * (1 - y / h) },
    // round lights
    night: { wide: .34, rim: [150, 176, 66], core: [246, 255, 176], at: (x, y) => grown(x, y, 34, .8, (a, c) => Math.hypot(a, c)) }
  };
  SHAPES.camp = SHAPES.night;
  const maps = {}, begun = {}, moments = (name, ms = 1e9) => { // ms: how long one may take now. The rest another time
    const w = Math.ceil(W) + 1, h = Math.ceil(H) + 1, key = name + w + 'x' + h; if (maps[key]) return maps[key];
    const o = SHAPES[name], work = begun[key] ??= { m: new Float32Array(w * h), y: 0 }, m = work.m, until = performance.now() + ms;
    for (; work.y < h; work.y++) { if (performance.now() > until) return null; for (let x = 0; x < w; x++) m[work.y * w + x] = o.at(x, work.y, h); }
    const some = m.filter((_, i) => i % 97 === 0).sort(), low = some[some.length * .02 | 0], high = some[some.length * .98 | 0];
    for (let y = 0, p = 0; y < h; y++) for (let x = 0; x < w; x++, p++) m[p] = x / w * (1 - o.wide) + clamp((m[p] - low) / (high - low), 0, 1) * o.wide;
    return maps[key] = { m, w, h, o, cut: small(w, h), edge: small(w, h) };
  };
  const SEAM = .032;
  const growIn = (name, e, t, leftwards) => {
    const { m, w, h, o, cut, edge } = moments(name), cg = cut.getContext('2d'), eg = edge.getContext('2d'), ci = cg.createImageData(w, h), ei = eg.createImageData(w, h), c = new Uint32Array(ci.data.buffer), d = new Uint32Array(ei.data.buffer), E = e * (1 + 3 * SEAM) - SEAM;
    const col = ([r, g_, b_], a) => ((a * 255 | 0) << 24 | b_ << 16 | g_ << 8 | r) >>> 0, core = col(o.core, .95), rim = [.2, .4, .6, .8].map(a => col(o.rim, a)), dark = [.25, .5, .7].map(a => col([22, 10, 22], a));
    for (let y = 0, p = 0; y < h; y++) for (let x = 0; x < w; x++, p++) {
      const q = E - m[leftwards ? p + w - 1 - 2 * x : p], dots = BAYER[(y & 7) * 8 + (x & 7)] / 64;
      if (q > 0) c[p] = 0xff000000;
      // a thin bright seam where it grows, and the light it throws on what is new. Before burning paper it is dark first
      if (q > 0 && q < SEAM) { const v = 1 - q / SEAM; d[p] = v > .8 ? core : rim[Math.min(3, v * 3.4 + dots | 0)]; if (v * 3.4 + dots < .9) d[p] = 0; }
      else if (o.char && q <= 0 && q > -.03) d[p] = dark[Math.min(2, (1 + q / .03) * 2.4 + dots | 0)];
    }
    cg.putImageData(ci, 0, 0); eg.putImageData(ei, 0, 0);
    back.setTransform(b, 0, 0, b, 0, 0); back.globalCompositeOperation = 'destination-in'; back.drawImage(cut, 0, 0); back.globalCompositeOperation = 'source-over';
    front.setTransform(1, 0, 0, 1, 0, 0); front.drawImage(second, 0, 0); front.setTransform(b, 0, 0, b, 0, 0); front.drawImage(edge, 0, 0);
    // what the wind carries along with it
    const life = Math.min(1, e * 6, (1 - e) * 6), line = E * (W + 60) - 30 + W * o.wide * .2;
    if (calm || life <= 0) return;
    for (let i = 0; i < 34; i++) {
      const s = i * 5.17, near = .7 + i % 4 * .25; let x = line - 70 + rnd(i, 1, 5) * 130 + 10 * Math.sin(t * .7 * near + s), y = ((rnd(i, 2, 5) * (H + 30) + t * { 1: 9, 2: -4, 3: -16, 4: 14 }[name] * near || rnd(i, 2, 5) * H + 9 * Math.sin(t * .6 + s)) % (H + 20) + H + 20) % (H + 20) - 10;
      if (leftwards) x = W - x;
      const a = life * (.55 + .45 * Math.sin(t * 1.6 + s)); front.globalAlpha = a; const dot = (dx, dy, dw, dh, col) => { front.fillStyle = col; front.fillRect(snap(x + dx), snap(y + dy), dw, dh); };
      if (name === '1') { const turn_ = (t * 2.2 * near + i | 0) % 4, [l, k] = [['#ffd45c', '#c8782c'], ['#e8743c', '#9c3c34'], ['#a8d060', '#4c8444']][i % 3]; front.globalAlpha = life; if (turn_ === 0) { dot(0, 0, 4, 2, l); dot(1, 2, 2, 1, k); dot(4, -1, 1, 1, k); } else if (turn_ === 2) { dot(0, 0, 2, 4, l); dot(2, 1, 1, 2, k); dot(-1, 4, 1, 1, k); } else { dot(0, 0, 3, 1, l); dot(1, 1, 3, 1, k); } }
      else if (name === '2') { const k = 2 + i % 3; dot(0, -k, 1, 2 * k + 1, '#e8fcff'); dot(-1, -k + 2, 1, k, '#7fdcff'); dot(1, -k + 2, 1, k, i % 2 ? '#c890ff' : '#4fa8e8'); }
      else if (name === '3') { dot(0, 0, i % 3 ? 1 : 2, i % 3 ? 1 : 2, i % 2 ? '#ffd070' : '#ff8a3c'); if (i % 5 === 0) dot(3, 5, 2, 1, '#4a3444'); }
      else if (name === '4') { dot(0, 0, 1, 1, '#fff'); if (i % 3 === 0) { dot(-1, 0, 3, 1, '#fff'); dot(0, -1, 1, 3, '#fff'); } }
      else { front.globalAlpha = a * .3; dot(-1, -1, 3, 3, '#d8f078'); front.globalAlpha = a; dot(0, 0, 1, 1, '#fbffd0'); }
    }
    front.globalAlpha = 1;
  };

  // ---- time. here: the place one is at, at: how far she has strolled there, turn: how far its light has spread
  const FAST = 13, TURN = 5.2, names = scenes.map(s => s.dataset.scene), long = i => data[names[i]] ? data[names[i]].to - data[names[i]].from_ : 40;
  let last = 0, drawn = 0, tops = [], here = -1, at = 0, v = 0, turn = 1, old = null, seen = scrollY, rush = 0, wish = -1, since = 0;
  const measure = () => { size(); tops = scenes.map(s => s.getBoundingClientRect().top + scrollY); };
  const scene = (i, pos, t) => { g.setTransform(b, 0, 0, b, 0, 0); if (data[names[i]]) card(+names[i], pos / long(i), t); else camp(pos / long(i), t, names[i] === 'night'); return [...lumi]; };
  const frame = now => {
    requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000), t = now / 1000, h = innerHeight, c = scrollY + h * .6; last = now;
    rush += (Math.abs(scrollY - seen) / h / Math.max(dt, .008) - rush) * (1 - Math.exp(-dt * 6)); seen = scrollY;
    let i = 0;
    while (i < scenes.length - 1 && c >= tops[i + 1]) i++;
    if (here < 0) here = i;
    if (i !== wish) { wish = i; since = now; }
    const top = i ? tops[i] : h * .6, end = i < scenes.length - 1 ? tops[i + 1] : document.documentElement.scrollHeight - h * .4, k = clamp((c - top) / Math.max(1, end - top), 0, 1);

    // the world only changes for somebody who has arrived, and one change is finished before the next begins
    const was = turn, ready = data[names[i]]?.files.every(there) ?? true;
    if (turn < 1) turn = Math.min(1, turn + dt / TURN * (i !== here && now - since > 900 ? 1.3 : 1));
    if (i !== here && turn >= 1 && ready && now - since > 250 && rush < 2.5) { old = { i: here, at }; here = i; at = k * long(i); v = 0; turn = calm ? 1 : 0; }

    const to = i === here ? k * long(here) : at, before = at;
    if (calm) at = to; else { const q = dt / 2; for (let n = 0; n < 2; n++) { v = clamp(v + (1.4 * (to - at) - 2.4 * v) * q, -FAST, FAST); at += v * q; } }
    if (Math.abs(to - at) < .05 && Math.abs(v) < .2) { at = to; v = 0; }
    at = clamp(at, 0, long(here)); walked += Math.abs(at - before); moving = Math.abs(v) > 2.5; if (moving) right = v > 0;
    // standing still, fifteen pictures a second are enough
    if (at === before && turn === 1 && was === 1 && now - drawn < (calm ? 500 : 66)) return;
    // nothing here is fast: thirty pictures a second are plenty, and the page itself keeps all the time it needs to scroll smoothly
    if (now - drawn < 30) return;
    drawn = now;
    for (const n of [names[i], names[i + 1]]) if (data[n]) data[n].files.forEach(image);

    let where, light = names[here] === 'night' ? 0 : 1;
    if (turn < 1) {
      const e = turn * .6 + smooth(turn) * .4, [x0, y0] = (g = front, scene(old.i, old.at, t)), [x1, y1] = (g = back, scene(here, at, t)); g = front;
      where = [x0 + (x1 - x0) * e, y0 + (y1 - y0) * e]; growIn(names[here], e, t, here < old.i);
      const before = names[old.i] === 'night' ? 0 : 1; light = before + (light - before) * e;
    } else where = scene(here, at, t);
    // she is what stays. Only by the fire at the end she is not there
    if (light > .02) {
      g.globalAlpha = light;
      if (names[here] === 'camp' && turn >= 1) { glow(where[0], where[1] - 12, 44, '#4fb4ff', .2); part(there('lumi-sits'), 6 * 40, 0, 40, 36, where[0] - 20, where[1] - 29, true); }
      else { const mode = moving; if (light < 1) moving = false; she(where[0], where[1], t, light); moving = mode; }
      g.globalAlpha = 1;
    }
    if (document.body.dataset.at !== names[i]) document.body.dataset.at = names[i];
  };
  measure(); addEventListener('resize', measure); new ResizeObserver(measure).observe(document.body); document.fonts?.ready.then(measure);
  // fetched and worked out in the quiet moments before they are needed
  setTimeout(() => names.forEach(n => data[n]?.files.forEach(image)), 1200);
  const prepare = i => { if (i < names.length && !calm) setTimeout(() => prepare(moments(names[i], 5) ? i + 1 : i), 25); }; prepare(1);
  requestAnimationFrame(frame);
})();
