// Behind the page lies the game's own mountain, card under card like the floors of a doll's house, with the ground between them cut open.
// The floors scroll with the page itself, so nothing ever has to fade or flash: far layers come slower than near ones, and Lumi climbs from one floor to the next.
// On a floor she walks at her own pace, and where she has been the lamps are lit.
(async () => {
  const canvas = document.getElementById('world'), g = canvas.getContext('2d', { alpha: false });
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, scenes = [...document.querySelectorAll('[data-scene]')];
  const BAYER = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21];
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, smooth = v => (v = clamp(v, 0, 1)) * v * (3 - 2 * v);
  const art = {}, small = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  const image = n => art[n] ??= (() => { const i = new Image(); i.src = `world/${n}.webp?4`; return i; })();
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
  const spot = () => W * (innerWidth > 900 ? .7 : .5); // where she is on the screen, everywhere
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
    const c = small(EDGE, 450), x = c.getContext('2d'), p = x.createImageData(EDGE, 450);
    for (let j = 0; j < 450; j++) for (let i = 0; i < EDGE; i++) p.data[(j * EDGE + i) * 4 + 3] = (BAYER[(j & 7) * 8 + (i + phase & 7)] + .5) / 64 < 1 - i / EDGE ? 255 : 0;
    x.putImageData(p, 0, 0); return c;
  });
  const land = small(8, 8), lg = land.getContext('2d'), rim = small(EDGE, 450), rg = rim.getContext('2d');

  const data = await fetch('world/world.json?4').then(r => r.json());
  for (const n of [1, 2, 3, 4]) {
    const w = data[n], p = w.path, high = [];
    for (let i = 0; i < p.length; i++) { let s = 0, c = 0; for (let k = Math.max(0, i - 14); k <= Math.min(p.length - 1, i + 14); k++) { s += p[k]; c++; } high[i] = s / c; }
    const read = (l, x) => { const v = clamp((x - w.path0) / w.step, 0, l.length - 1.001), i = v | 0; return l[i] + (l[i + 1] - l[i]) * (v - i); };
    w.on = x => read(p, x); w.high = x => read(high, x);
    w.files = [`${n}-land0`, `${n}-land1`, `${n}-moves`, `${n}-sky`, ...w.layers.map(l => l[0]), ...w.near.map(l => l[0]), ...(w.clouds || []).map(l => l[0]), ...(w.moon ? [`${n}-moon`] : []), ...(n < 4 ? [`${n}-shaft`] : [])];
  }
  const LUMI = { idle: [0, 1, 2, 3, 0, 1, 2, 3, 0, 1, 2, 3, 0, 4, 2, 3], side: [13, 14, 15, 16] };
  let lumi = [0, 0], hole = 0, walked = 0, moving = false, right = true;
  const she = (x, y, t, light = .22) => {
    const f = moving ? LUMI.side[(walked / 7 | 0) & 3] : LUMI.idle[(calm ? 0 : t * 7 | 0) % 16];
    glow(x, y - 12, 44 + light * 60 - 13, '#4fb4ff', light); part(there('lumi'), f * 40, 0, 40, 36, Math.round((x - 20) * b) / b, Math.round((y - 29) * b) / b, moving && !right);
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

  // only what lies above the torn edge
  const above = (y, f) => { g.save(); g.beginPath(); g.rect(0, 0, W, snap(y)); g.clip(); f(); g.restore(); };
  const ladder = (i, x, y, end) => { if (!i) return; const h = Math.min(i.height, Math.round(end - y)); part(i, 0, 0, 30, 9, x - 15, y - 5); part(i, 0, i.height - h + 4, 30, h - 4, x - 15, y + 4); };
  const camera = (w, x) => clamp(w.high(x) - 165, 0, 130);

  // ---- a card. k: how far one has walked on it, 0..1. dy: how far it still is from its place (below it: > 0, already going up: < 0). alone: she is not on it just now
  const card = (n, k, t, dy, alone) => {
    const w = data[n], middle = w.from_ + 240 + (w.to - w.from_) * k, side = (W - 480) / 2, cx = middle - W / 2;
    const lx = cx + spot(), cy = camera(w, lx), oy = off - cy + dy, end = w.cut + 44 + oy, front = Math.round(lx) + 70;
    lumi = [lx - cx, w.on(lx) + oy - dy];
    const down = w.to + spot() - (W - 480) / 2; hole = down - cx;

    above(end - 13, () => {
    g.fillStyle = { 1: '#0a1140', 2: '#0b0a24', 3: '#1b1030', 4: '#5c88b4' }[n]; g.fillRect(0, 0, W, H);
    const sky = there(`${n}-sky`);
    for (const x of W > 480 ? [side - 480, side, side + 480] : [side]) heaven(sky, x, off + dy * .4);
    if (w.moon) { const q = w.moon.keys; let v = q[q.length - 1][1]; for (let i = 1; i < q.length; i++) if (middle < q[i][0]) { v = q[i - 1][1] + (q[i][1] - q[i - 1][1]) * clamp((middle - q[i - 1][0]) / (q[i][0] - q[i - 1][0]), 0, 1); break; } put(there(`${n}-moon`), side + v, off + w.moon.y + dy * .34); }
    for (const [img, x, y, vx, fx, fy] of w.clouds || []) { const i = there(img); if (i) { const all = W + i.width; put(i, ((x + t * vx - fx * middle) % all + all) % all - i.width, off + y - fy * cy + dy * .46); } }
    for (const [img, x, y, fx, fy] of w.layers) put(there(img), side + x - fx * middle, off + y - fy * cy + dy * (fx < .1 ? .55 : fx < .3 ? .72 : .86));
    // over what still sleeps the sky is dark as well
    const q = g.createLinearGradient(front - cx - 60, 0, front - cx + 170, 0), dark = { 1: '5,8,28', 2: '3,4,18', 3: '14,7,24', 4: '10,18,52' }[n];
    q.addColorStop(0, `rgba(${dark},0)`); q.addColorStop(1, `rgba(${dark},.5)`); g.fillStyle = q; g.fillRect(0, 0, W, H);
    });

    const l0 = there(`${n}-land0`), l1 = there(`${n}-land1`);
    if (l0 && l1) {
      const lw = Math.ceil(W) + 2, x0 = Math.floor(cx), f = front - EDGE / 2 - x0;
      if (land.width !== lw) { land.width = lw; land.height = 450; }
      lg.globalCompositeOperation = 'copy'; lg.drawImage(l0, w.from_ - x0, 0); lg.globalCompositeOperation = 'source-over';
      if (f > 0) { lg.clearRect(0, 0, f, 450); lg.drawImage(l1, x0 - w.from_, 0, Math.min(f, lw), l1.height, 0, 0, Math.min(f, lw), l1.height); }
      rg.globalCompositeOperation = 'copy'; rg.drawImage(l1, w.from_ - x0 - f, 0); rg.globalCompositeOperation = 'destination-in'; rg.drawImage(edges[(f + x0) & 7], 0, 0);
      lg.drawImage(rim, f, 0); put(land, x0 - cx, oy);
    }
    if (n < 4) ladder(there(`${n}-shaft`), hole, w.on(down) + oy, end + 12);
    above(end - 13, () => {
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
    draw(true); if (!alone) she(lumi[0], lumi[1] + dy, t); draw(false);
    if (!calm) air(n, t, cx, cy);
    for (const [img, x, y, w_, h, f, fy, lamp] of w.near) {
      const px = side + x - f * middle, i = there(img);
      if (!i || px > W || px + w_ < 0) continue;
      const a = clamp((front - lamp) / 80, 0, 1), py = off + y - fy * cy + dy * (dy > 0 ? 1.25 : .6), stay = 1 - smooth(-dy / 70);
      if (stay <= 0) continue;
      // nothing may stand right in front of her
      const over = Math.max(0, 1 - Math.max(0, Math.abs(px + w_ / 2 - lumi[0]) - w_ / 2) / 26) * (py < lumi[1] - 6 ? 1 : 0) * (f > 1.5 ? .86 : w_ < 700 ? .6 : 0);
      g.globalAlpha = (1 - over) * stay; part(i, 0, 0, w_, h, px, py); g.globalAlpha = a * (1 - over) * stay; if (a > 0) part(i, w_, 0, w_, h, px, py); g.globalAlpha = 1;
    }
    });
  };

  // ---- the camp of the title. gone: she has left, somebody still sits there
  const foot = document.querySelector('footer'), camp = (k, t, gone, dy, alone) => {
    const slack = Math.max(0, 480 - W), focus = gone ? 236 : W < 300 ? 254 : 262, go = gone ? 0 : smooth((k - .45) / .55);
    const x0 = -clamp(focus - W / 2 + (W < 300 ? go * 130 : 0), 0, slack) + Math.max(0, (W - 480) / 2), end = off + 314 + dy, lift = gone ? Math.max(0, innerHeight - foot.getBoundingClientRect().top) / S : 0, sink = Math.max(0, -off) * .75 + 34 * (gone ? .3 : k);
    const far = off + sink + dy * .55, up = off - lift + dy, fx = x0 + 262, fy = up + 231.8;
    above(gone ? H : end - 13, () => {
    g.fillStyle = '#0c1440'; g.fillRect(0, 0, W, H);
    heaven(there('camp-sky'), x0, Math.max(0, off) + dy * .4);
    put(there('camp-moon'), x0 + 328, (far - dy * .55) * (off < 0 ? .9 : 1) - 10 + dy * .34); put(there(gone ? 'camp-awake' : 'camp-mountain'), x0, far);
    put(there(gone ? 'camp-cold' : 'camp-ground'), x0, up);
    if (gone) { put(there('camp-ground'), x0, up, .55); }
    
    if (gone) { g.fillStyle = 'rgba(8,10,40,.30)'; g.fillRect(0, 0, W, H); }
    });
    if (!gone) { hole = spot() + (W < 300 ? (1 - go) * 130 : 0); put(there('camp-earth'), x0, end - 44); ladder(there('camp-shaft'), hole, up + 247, end + 12); }
    glow(fx, fy - 8, 90, '#ff9a48', .2);
    const px = x0 + 216, py = up + 248, breath = calm ? 0 : (t * 2.2 | 0) % 4, seat = i => part(there('pip-sits'), i * 64, 0, 64, 56, px - 32, py - 48);
    seat(6); part(there('pip'), breath * 48, 0, 48, 48, px - 24, py - 44); seat(breath); seat(4);
    part(there('fire'), (calm ? 0 : (t * 9 | 0) % 8) * 28, 0, 28, 30, fx - 14, fy - 27);
    lumi = [x0 + 306 + go * (spot() - x0 - 306), up + 247 - dy];
    if (gone || alone) ;
    else if (go > 0) she(lumi[0], lumi[1], t);
    else { glow(lumi[0], lumi[1] - 12, 44, '#4fb4ff', .2); part(there('lumi-sits'), 6 * 40, 0, 40, 36, lumi[0] - 20, lumi[1] - 29, true); }
    if (calm) return;
    // sparks
    for (let i = 0; i < 9; i++) { const v = (t * (.16 + i % 4 * .03) + i * .37) % 1; g.globalAlpha = (1 - v) * .9; g.fillStyle = i % 3 ? '#ff9a48' : '#ffe08a'; g.fillRect(snap(fx + (i * 7.7 % 14 - 7) + 9 * Math.sin(v * 5 + i)), snap(fy - 14 - v * 74), 1, 1); }
    g.globalAlpha = 1;
  };

  // ---- the floors. at: how far she is on each, v: how fast she goes
  const FAST = 46, long = s => data[s] ? data[s].to - data[s].from_ : 130, names = scenes.map(s => s.dataset.scene), last_ = scenes.length - 1;
  const at = names.map(() => -1), v = names.map(() => 0);
  let last = 0, drawn = 0, tops = [], seen = -1;
  // how far down the torn edge of a floor lies on the screen, when the floor is in its place
  const depth = i => { const w = data[names[i]]; return w ? w.cut + 44 + off - camera(w, w.from_ + Math.max(0, at[i]) + spot() - (W - 480) / 2) : off + 314; };
  // where she stands on a card when it is in its place
  const stands = i => { const w = data[names[i]], x = w.from_ + Math.max(0, at[i]) + 240 - W / 2 + spot(); return [spot(), w.on(x) + off - camera(w, x)]; };
  const measure = () => {
    size();
    // no floor may be lower than its picture
    for (let i = 1; i < last_; i++) scenes[i].style.minHeight = Math.ceil((depth(i) + 6) * S) + 'px';
    tops = scenes.map(s => s.getBoundingClientRect().top + scrollY); seen = -1;
  };
  const frame = now => {
    requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000), t = now / 1000, top = i => i > last_ ? 1e9 : i ? (tops[i] - scrollY) / S : -1e9; last = now;
    const shown = []; for (let i = 0; i <= last_; i++) if (top(i) < H && top(i + 1) > -30) shown.push(i);
    let still = scrollY === seen; seen = scrollY; moving = false;
    for (const i of shown) {
      const way = long(names[i]), begin = i ? tops[i] / S - H * .75 : 0, stop = i < last_ ? tops[i + 1] / S - depth(i) : begin + 1, to = i === last_ ? 0 : way * clamp((scrollY / S - begin) / Math.max(1, stop - begin), 0, 1);
      if (calm) at[i] = to;
      else {
        if (at[i] < 0) at[i] = to;
        const before = at[i];
        for (let n = 0; n < 4; n++) { const q = dt / 4; v[i] = clamp(v[i] + (5 * (to - at[i]) - 4.5 * v[i]) * q, -FAST, FAST); at[i] += v[i] * q; }
        if (Math.abs(to - at[i]) < .05 && Math.abs(v[i]) < .3) { at[i] = to; v[i] = 0; }
        at[i] = clamp(at[i], 0, way); if (at[i] !== before) still = false;
        if (Math.abs(v[i]) > 5) { moving = true; right = v[i] > 0; walked += Math.abs(at[i] - before); }
      }
    }
    for (let i = 0; i <= last_; i++) if (!shown.includes(i)) { at[i] = -1; v[i] = 0; }
    // standing still, fifteen pictures a second are enough
    if (still && now - drawn < (calm ? 500 : 66)) return;
    drawn = now;
    for (const i of [...shown, shown[shown.length - 1] + 1]) if (data[names[i]]) data[names[i]].files.forEach(image);

    // from the lowest floor up, because the upper one hangs over it
    g.setTransform(b, 0, 0, b, 0, 0);
    const place = [];
    for (const i of shown.slice().reverse()) {
      const dy = top(i) > 0 ? Math.max(0, Math.min(top(i), top(i + 1) - depth(i))) : Math.min(0, top(i + 1) - depth(i)), climbs = i < last_ - 1 && dy < 0 || i && i < last_ && dy > 0;
      if (data[names[i]]) card(+names[i], at[i] / long(names[i]), t, dy, climbs); else camp(at[i] / 130, t, i === last_, dy, climbs);
      place[i] = [...lumi, hole, dy];
      if (top(i) > -34) { const y = top(i), q = g.createLinearGradient(0, y, 0, y + 34); q.addColorStop(0, 'rgba(8,6,26,.6)'); q.addColorStop(1, 'rgba(8,6,26,0)'); g.fillStyle = q; g.fillRect(0, y - 20, W, 54); }
    }
    // she climbs. Seen from her the floors go up; she stays about where she is on the screen
    for (const i of shown) {
      if (i >= last_ - 1 || place[i][3] >= 0) continue;
      const p = clamp(-place[i][3] / depth(i), 0, 1), [x0, y0, hx] = place[i], [x1, y1] = stands(i + 1);
      const x = p < .5 ? x0 + (hx - x0) * smooth(p / .06) : hx + (x1 - hx) * smooth((p - .8) / .2), y = y0 + (y1 - y0) * smooth(p) - 20 * Math.sin(Math.PI * p);
      moving = false;
      if (!calm) for (let n = 0; n < 12; n++) { const q = (t * (.5 + n % 4 * .13) + n * .29) % 1; g.globalAlpha = (1 - q) * .9 * smooth(p * 12) * smooth((1 - p) * 12); g.fillStyle = n % 3 ? '#7fdcff' : '#e8fbff'; g.fillRect(snap(x + (n * 5.3 % 13 - 6) + 3 * Math.sin(q * 7 + n)), snap(y - 16 - q * 46), 1, 1); }
      g.globalAlpha = 1; she(x, y, t, .34);
    }
    const here = names[shown.find(i => top(i + 1) > H * .5) ?? last_];
    if (document.body.dataset.at !== here) document.body.dataset.at = here;
  };
  measure(); addEventListener('resize', measure); new ResizeObserver(measure).observe(document.body); document.fonts?.ready.then(measure);
  setTimeout(() => names.forEach(n => data[n]?.files.forEach(image)), 1500);
  requestAnimationFrame(frame);
})();
