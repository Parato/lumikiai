// Behind the page lies the game's own mountain. Whoever scrolls walks: every layer has the speed it has in the game, and where Lumi has been the lamps are lit.
(async () => {
  const canvas = document.getElementById('world'), g = canvas.getContext('2d', { alpha: false });
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, scenes = [...document.querySelectorAll('[data-scene]')];
  const DARK = '#0a0c26', BAYER = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21];
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, smooth = v => (v = clamp(v, 0, 1)) * v * (3 - 2 * v);
  const art = {}, small = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  const image = n => art[n] ??= (() => { const i = new Image(); i.src = `world/${n}.webp`; return i; })();
  const there = n => { const i = image(n); return i.complete && i.naturalWidth > 0 ? i : null; };

  // ---- how large a pixel is: always whole ones
  let W, H, S, b, off;
  const size = () => {
    const d = devicePixelRatio || 1, w = canvas.clientWidth * d, h = canvas.clientHeight * d;
    let k = Math.max(2, Math.ceil(Math.max(w / 480, h / (w < h ? 330 : 270)) - .02));
    if (k === 7) k = 8;
    const by = k > 5 ? k % 3 ? 2 : 3 : 1;
    b = k / by; S = k / d;
    const bw = Math.ceil(w / by), bh = Math.ceil(h / by);
    if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; }
    W = bw / b; H = bh / b; off = H - 270;
    g.imageSmoothingEnabled = false;
  };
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

  const data = await fetch('world/world.json').then(r => r.json());
  for (const n of [1, 2, 3, 4]) {
    const w = data[n], p = w.path, high = [];
    for (let i = 0; i < p.length; i++) { let s = 0, c = 0; for (let k = Math.max(0, i - 14); k <= Math.min(p.length - 1, i + 14); k++) { s += p[k]; c++; } high[i] = s / c; }
    const read = (l, x) => { const v = clamp((x - w.path0) / w.step, 0, l.length - 1.001), i = v | 0; return l[i] + (l[i + 1] - l[i]) * (v - i); };
    w.on = x => read(p, x); w.high = x => read(high, x);
    w.files = [`${n}-land0`, `${n}-land1`, `${n}-moves`, `${n}-sky`, ...w.layers.map(l => l[0]), ...w.near.map(l => l[0]), ...(w.clouds || []).map(l => l[0]), ...(w.moon ? [`${n}-moon`] : [])];
  }
  const LUMI = { idle: [0, 1, 2, 3, 0, 1, 2, 3, 0, 1, 2, 3, 0, 4, 2, 3], side: [13, 14, 15, 16] };
  let lumi = [0, 0], walked = 0, moving = 0, right = true;
  const she = (x, y, t) => {
    const f = moving > 0 ? LUMI.side[(walked / 6 | 0) & 3] : LUMI.idle[(calm ? 0 : t * 7 | 0) % 16];
    glow(x, y - 12, 44, '#4fb4ff', .22); part(there('lumi'), f * 40, 0, 40, 36, Math.round((x - 20) * b) / b, Math.round((y - 29) * b) / b, moving > 0 && !right);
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
    const w = data[n], middle = w.from_ + 240 + (w.to - w.from_) * k, side = (W - 480) / 2, cx = middle - W / 2, wide = W / S > 0 && innerWidth > 900;
    const lx = cx + W * (wide ? .7 : .5), cy = clamp(w.high(lx) - 165, 0, 130), oy = off - cy, front = Math.round(lx) + 70;
    lumi = [lx - cx, w.on(lx) + oy];

    g.fillStyle = { 1: '#0a1140', 2: '#0b0a24', 3: '#1b1030', 4: '#5c88b4' }[n]; g.fillRect(0, 0, W, H);
    const sky = there(`${n}-sky`);
    for (const x of W > 480 ? [side - 480, side, side + 480] : [side]) heaven(sky, x, off);
    if (w.moon) { const q = w.moon.keys; let v = q[q.length - 1][1]; for (let i = 1; i < q.length; i++) if (middle < q[i][0]) { v = q[i - 1][1] + (q[i][1] - q[i - 1][1]) * clamp((middle - q[i - 1][0]) / (q[i][0] - q[i - 1][0]), 0, 1); break; } put(there(`${n}-moon`), side + v, off + w.moon.y); }
    for (const [img, x, y, vx, fx, fy] of w.clouds || []) { const i = there(img); if (i) { const all = W + i.width; put(i, ((x + t * vx - fx * middle) % all + all) % all - i.width, off + y - fy * cy); } }
    for (const [img, x, y, fx, fy, from, to] of w.layers) {
      if (middle < from - 14 || middle > to + 14) continue;
      put(there(img), side + x - fx * middle, off + y - fy * cy, from > w.from_ + 240 ? clamp((middle - from + 14) / 28, 0, 1) : 1);
    }
    // over what still sleeps the sky is dark as well
    const q = g.createLinearGradient(front - cx - 60, 0, front - cx + 170, 0), dark = { 1: '5,8,28', 2: '3,4,18', 3: '14,7,24', 4: '10,18,52' }[n];
    q.addColorStop(0, `rgba(${dark},0)`); q.addColorStop(1, `rgba(${dark},.5)`); g.fillStyle = q; g.fillRect(0, 0, W, H);

    const l0 = there(`${n}-land0`), l1 = there(`${n}-land1`);
    if (l0 && l1) {
      const lw = Math.ceil(W) + 2, x0 = Math.floor(cx), f = front - EDGE / 2 - x0;
      if (land.width !== lw) { land.width = lw; land.height = 400; }
      lg.globalCompositeOperation = 'copy'; lg.drawImage(l0, w.from_ - x0, 0); lg.globalCompositeOperation = 'source-over';
      if (f > 0) { lg.clearRect(0, 0, f, 400); lg.drawImage(l1, x0 - w.from_, 0, Math.min(f, lw), 400, 0, 0, Math.min(f, lw), 400); }
      rg.globalCompositeOperation = 'copy'; rg.drawImage(l1, w.from_ - x0 - f, 0); rg.globalCompositeOperation = 'destination-in'; rg.drawImage(edges[(f + x0) & 7], 0, 0);
      lg.drawImage(rim, f, 0); put(land, x0 - cx, oy);
    }
    const sheet = there(`${n}-moves`), z = 3.6, draw = behind => {
      for (const [img, x, y, mw, fps, mz] of w.moves) {
        if ((mz >= z) !== behind || x > cx + W || x + mw < cx) continue;
        const a = clamp((front - 20 - x - mw / 2) / 40, 0, 1);
        if (a <= 0) continue;
        const cs = w.cells[img], c = cs[calm ? 0 : (t * fps | 0) % cs.length];
        if (!c) continue;
        g.globalAlpha = a; part(sheet, c[0], c[1], c[2], c[3], x + c[4] - cx, y + c[5] + oy); g.globalAlpha = 1;
      }
    };
    draw(true); she(lumi[0], lumi[1], t); draw(false);
    if (!calm) air(n, t, cx, cy);
    for (const [img, x, y, w_, h, f, fy, lamp] of w.near) {
      const px = side + x - f * middle, i = there(img);
      if (!i || px > W || px + w_ < 0) continue;
      const a = clamp((front - lamp) / 80, 0, 1), py = off + y - fy * cy;
      // nothing may stand right in front of her
      const over = Math.max(0, 1 - Math.max(0, Math.abs(px + w_ / 2 - lumi[0]) - w_ / 2) / 26) * (py < lumi[1] - 6 ? 1 : 0) * (f > 1.5 ? .86 : w_ < 700 ? .6 : 0);
      g.globalAlpha = 1 - over; part(i, 0, 0, w_, h, px, py); g.globalAlpha = a * (1 - over); if (a > 0) part(i, w_, 0, w_, h, px, py); g.globalAlpha = 1;
    }
  };

  // ---- the camp of the title. gone: she has left, somebody still sits there
  const foot = document.querySelector('footer'), camp = (k, t, gone) => {
    const slack = Math.max(0, 480 - W), focus = gone ? 236 : W < 300 ? 254 : 262, go = gone ? 0 : smooth((k - .45) / .55);
    const x0 = -clamp(focus - W / 2 + (W < 300 ? go * 130 : 0), 0, slack) + Math.max(0, (W - 480) / 2), lift = gone ? Math.max(0, innerHeight - foot.getBoundingClientRect().top) / S : 0, sink = Math.max(0, -off) * .75 + 34 * (gone ? .3 : k);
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
    lumi = [x0 + 306 + go * 215, up + 247];
    if (gone) lumi = [fx, fy];
    else if (go > 0) she(lumi[0], lumi[1], t);
    else { glow(lumi[0], lumi[1] - 12, 44, '#4fb4ff', .2); part(there('lumi-sits'), 6 * 40, 0, 40, 36, lumi[0] - 20, lumi[1] - 29, true); }
    if (calm) return;
    // sparks
    for (let i = 0; i < 9; i++) { const v = (t * (.16 + i % 4 * .03) + i * .37) % 1; g.globalAlpha = (1 - v) * .9; g.fillStyle = i % 3 ? '#ff9a48' : '#ffe08a'; g.fillRect(snap(fx + (i * 7.7 % 14 - 7) + 9 * Math.sin(v * 5 + i)), snap(fy - 14 - v * 74), 1, 1); }
    g.globalAlpha = 1;
  };

  // ---- between two places it closes around her, as in the old games
  const iris = r => {
    if (r >= 1) return;
    const far = Math.hypot(Math.max(lumi[0], W - lumi[0]), Math.max(lumi[1], H - lumi[1])), R = far * r * r * 1.02, y0 = lumi[1] - 10;
    g.fillStyle = DARK;
    for (let y = 0; y < H; y++) {
      const d = R * R - (y - y0) * (y - y0);
      if (d <= 0) { g.fillRect(0, y, W, 1); continue; }
      const h = Math.round(Math.sqrt(d)), l = Math.round(lumi[0]) - h, r_ = Math.round(lumi[0]) + h;
      if (l > 0) g.fillRect(0, y, l, 1); if (r_ < W) g.fillRect(r_, y, W - r_, 1);
    }
  };

  let at = scrollY, last = 0, drawn = 0, tops = [], place = '';
  const measure = () => { size(); tops = scenes.map(s => s.getBoundingClientRect().top + scrollY); tops.push(document.documentElement.scrollHeight + innerHeight); };
  const frame = now => {
    requestAnimationFrame(frame);
    const dt = Math.min(.1, (now - last) / 1000), t = now / 1000, before = at, h = innerHeight; last = now;
    at = calm ? scrollY : Math.abs(scrollY - at) > 3 * h ? scrollY : at + (scrollY - at) * (1 - Math.exp(-dt * 11));
    if (Math.abs(scrollY - at) < .3) at = scrollY;
    const by = at - before;
    if (Math.abs(by) > .2) { moving = .16; right = by > 0; } else moving -= dt;
    // standing still, fifteen pictures a second are enough
    if (by === 0 && now - drawn < (calm ? 500 : 66)) return;
    drawn = now;
    const c = at + h / 2; let i = 0;
    while (i < scenes.length - 1 && c >= tops[i + 1]) i++;
    const kind = scenes[i].dataset.scene, top = i ? tops[i] : h / 2, end = i < scenes.length - 1 ? tops[i + 1] : document.documentElement.scrollHeight - h / 2, k = clamp((c - top) / Math.max(1, end - top), 0, 1);
    if (data[kind]) walked += Math.abs(by) * (data[kind].to - data[kind].from_) / Math.max(1, end - top); else walked += Math.abs(by) * .5;
    // the next one is fetched while one is still on the way
    for (const s of scenes.slice(i, i + 2)) if (data[s.dataset.scene]) data[s.dataset.scene].files.forEach(image);
    g.setTransform(b, 0, 0, b, 0, 0);
    if (data[kind]) card(+kind, k, t); else camp(k, t, kind === 'night');
    const edge = d => (d / h - .15) / .5;
    iris(clamp(Math.min(i ? edge(c - tops[i]) : 1, i < scenes.length - 1 ? edge(tops[i + 1] - c) : 1), 0, 1));
    if (place !== kind) document.body.dataset.at = place = kind;
  };
  measure(); addEventListener('resize', measure); new ResizeObserver(measure).observe(document.body); document.fonts?.ready.then(measure);
  requestAnimationFrame(frame);
})();
