// The same carpenter as in the game: every board is painted pixel by pixel in the size that is needed, nothing is stretched.
// Each card has its own wood and what has settled on it: moss, crystals, embers, snow.
const Carpenter = (() => {
  const MARGIN = 14;
  const pal = (...c) => c.map(of);
  function of(h) { return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), 255]; }
  // line, four shades, edge
  const boards = [
    pal('1a0c16', '341c2a', '482a30', '5e3838', '7a4a40', 'bc8856'), pal('0e0c1c', '221f3a', '302c4a', '403a5c', '544c70', '9088b4'),
    pal('0e080e', '26141a', '381e22', '4c2a2a', '663a32', 'a8603f'), pal('10162a', '27304c', '35415e', '475672', '5e7090', 'b8cfe6')];
  const planks = [
    pal('1a0c16', '4a2c30', '68403a', '8a5844', 'a87050', 'd8a468'), pal('0e0c1c', '343052', '484268', '5e5680', '766c98', 'b0a8d0'),
    pal('0e080e', '3c2224', '54302e', '704038', '8e5440', 'cc7c4c'), pal('10162a', '3a4866', '4e5f7e', '667896', '8294b0', 'd4e6f4')];
  const gold = pal('2a1016', '5e2e26', '8a4a30', 'b46c3c', 'd89450', 'f0b868'), golden = pal('2a1016', '8a4a30', 'b46c3c', 'd89450', 'f0b868', 'ffe2a0');
  const mixed = (a, b, k) => [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * k | 0).concat(255);
  const lighter = p => [p[0], p[2], p[3], p[4], mixed(p[4], p[5], .5), mixed(p[5], [255, 255, 255], .5)];
  const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

  function hash(x, y, seed) {
    let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 2246822519) | 0;
    h = Math.imul(h ^ h >>> 13, 1274126177); h = Math.imul(h ^ h >>> 16, 2654435761);
    return (h ^ h >>> 15) >>> 0;
  }
  function noise(x, y, seed) {
    const x0 = Math.floor(x), y0 = Math.floor(y); let fx = x - x0, fy = y - y0;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const at = (i, j) => (hash(x0 + i, y0 + j, seed) & 0xffff) / 65535;
    const a = at(0, 0) + (at(1, 0) - at(0, 0)) * fx, b = at(0, 1) + (at(1, 1) - at(0, 1)) * fx;
    return a + (b - a) * fy;
  }

  class Sheet {
    constructor(w, h, m) { this.w = w; this.h = h; this.m = m; this.p = new Uint8ClampedArray(w * h * 4); }
    set(x, y, c, only) {
      x += this.m; y += this.m;
      if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
      const o = (y * this.w + x) * 4;
      if (only && !this.p[o + 3]) return;
      this.p[o] = c[0]; this.p[o + 1] = c[1]; this.p[o + 2] = c[2]; this.p[o + 3] = c[3];
    }
    clear(x, y) { this.set(x, y, [0, 0, 0, 0]); }
    stamp(rows, x, y, colour) { rows.forEach((r, j) => [...r].forEach((k, i) => k !== '.' && this.set(x + i, y + j, colour[k]))); }
  }

  const bite = (y, seed) => hash(y >> 1, 11, seed) % 5 === 0 ? 1 : 0;

  function plank(on, left, top, right, bottom, p, seed, plain, first, last, soft) {
    const [line, s0, s1, s2, s3, edge] = p, high = bottom - top, knots = plain ? [] : [hash(seed, 7, 3) % 30 + 26, right - 24 - hash(seed, 8, 3) % 40];
    for (let y = top; y < bottom; y++) for (let x = left; x < right; x++) {
      const a = x - left - bite(y, seed), b = right - 1 - x - bite(y, seed + 9);
      if (a < 0 || b < 0 || (y === top || y === bottom - 1) && (!a || !b)) continue;
      const splinter = last && noise(x * .09, 3, seed) > .68;
      if (splinter && y === bottom - 1) continue;
      // (on a page there is more to read than on a board of the game: the joints step back behind the words)
      const joint = soft && x > left + 12 && x < right - 12;
      if (joint && y === bottom - 1 && !last) { on.set(x, y, mixed(line, s0, .72)); continue; }
      if (y === top && first || y === bottom - 1 || splinter && y === bottom - 2 || !a || !b) { on.set(x, y, line); continue; }
      if (y === top + (first ? 1 : 0)) { on.set(x, y, noise(x * .16, 1, seed) > .74 && !joint ? s3 : first ? edge : joint ? s2 : mixed(s3, edge, .35)); continue; }
      let bend = 0;
      for (const k of knots) {
        const dx = (x - k) / 9, dy = (y - (top + high * .5)) / 3.4, d = dx * dx + dy * dy;
        if (d < 4) bend += (4 - d) * .42 * Math.sin(d * 5.2);
      }
      let v = .44 + .62 * (noise(x * .045 + seed, y * .62, seed) - .5) + .32 * (noise(x * .15, y * .95, seed + 3) - .5) + bend * .2;
      v += y - top < 4 ? .08 : 0; v -= bottom - y < 5 ? .24 * (5 - (bottom - y)) / 4 : 0;
      v += (bayer[(y & 3) * 4 + (x & 3)] / 15 - .5) * .12;
      on.set(x, y, v < .22 ? s0 : v < .52 ? s1 : v < .76 ? s2 : s3);
    }
    if (hash(seed, 4, 1) % 3) return;
    // a crack that runs in from one end
    const l = hash(seed, 5, 1) % 2 === 0; let x = l ? left + 2 : right - 3, y = top + (high / 3 | 0) + hash(seed, 6, 1) % Math.max(1, high / 3 | 0);
    for (let i = 0; i < 9 + hash(seed, 9, 1) % 9; i++) {
      on.set(x, y, line); if (i % 4 !== 3) on.set(x, y + 1, mixed(s1, s3, .4), true);
      x += l ? 1 : -1; if (hash(seed, i, 2) % 4 === 0) y += hash(seed, i, 3) % 2 === 0 ? 1 : -1;
    }
  }
  const nailed = ['8894b8', '4a4c70', '1c1a30'].map(of);
  function nail(on, x, y) { on.set(x, y, nailed[0]); on.set(x + 1, y, nailed[1]); on.set(x, y + 1, nailed[1]); on.set(x + 1, y + 1, nailed[2]); }

  function board(on, w, h, card) {
    const p = boards[card], seed = 11, count = Math.max(1, Math.round(h / 19));
    if (h > 34) for (const x of [13, w - 22]) for (let y = -4; y < h + 5; y++) for (let i = 0; i < 9; i++) {
      const end = y === -4 || y === h + 4;
      if (end && (i === 0 || i === 8)) continue;
      on.set(x + i, y, i === 0 || i === 8 || end ? p[0] : i < 3 ? p[3] : i < 6 ? p[2] : p[1]);
    }
    let top = 0;
    for (let k = 0; k < count; k++) {
      const bottom = k === count - 1 ? h : Math.round(h * (k + 1) / count) + hash(k, 5, seed) % 3 - 1;
      plank(on, hash(k, 1, seed) % 4, top, w - hash(k, 2, seed) % 4, bottom, p, seed + k * 31, false, k === 0, k === count - 1, true);
      if (h > 34) for (const x of [17, w - 18]) nail(on, x, (top + bottom >> 1) - 1);
      top = bottom;
    }
    if (h <= 34) for (const x of [5, w - 7]) nail(on, x, (h >> 1) - 1);
    [moss, iron, embers, snow][card](on, w, h, seed);
  }

  function moss(on, w, h, seed) {
    const [lit, green, deep, dark] = ['a0c05c', '6ca850', '3e7c44', '24543c'].map(of);
    for (let x = 1; x < w - 2; x++) {
      const v = noise(x * .075, 8, seed);
      if (v < .56) continue;
      const t = (v - .56) / .44, hangs = 1 + (t * 3.2 + noise(x * .6, 9, seed) * 2.4 | 0);
      if (t > .25) on.set(x, -1, hash(x, 3, seed) % 3 ? green : lit);
      for (let y = 0; y <= hangs; y++) on.set(x, y, y === 0 ? hash(x, 4, seed) % 2 ? lit : green : y === hangs ? dark : y === 1 ? green : deep);
    }
    if (w > 120) on.stamp(['..rr...', '.rrwr..', 'rwrrrr.', '.DccD..', '..cc...'], w - 44, -5, { r: of('c0503c'), w: of('f6dcb0'), c: of('e0c090'), D: of('6a3a34') });
  }
  function iron(on, w, h, seed) {
    const [line, dark, mid, light] = ['0e0c1c', '2a2c48', '465074', '7e8cb4'].map(of);
    if (h > 34) for (const far of [false, true]) {
      const x0 = far ? w - 1 : 0, y0 = far ? h - 1 : 0, s = far ? -1 : 1;
      for (let i = -1; i < 15; i++) for (let j = -1; j < 15; j++) {
        if (i >= 5 && j >= 5 || i === -1 && j === -1) continue;
        const rim = i === -1 || j === -1 || i === 14 || j === 14 || i === 4 && j >= 4 || j === 4 && i >= 4;
        on.set(x0 + s * i, y0 + s * j, rim ? line : !i || !j ? far ? dark : light : noise(i * .5, j * .5, 6) > .6 ? dark : mid);
      }
      for (const [i, j] of [[11, 1], [1, 11], [1, 1]]) nail(on, x0 + s * i - (far ? 1 : 0), y0 + s * j - (far ? 1 : 0));
    }
    const at = w - 24;
    shard(on, at + 9, 2, 3, 10, .38, '7a48c8', 'a878f0', 'e8d0ff'); shard(on, at, 2, 4, 13, -.12, '1f6cae', '3cb4e0', 'c8fbff'); shard(on, at - 7, 2, 3, 7, -.5, '2a5a9c', '4c98d0', 'b0ecff');
    if (h > 60) { shard(on, 6, h - 3, 3, -9, -.3, '7a48c8', 'a878f0', 'e8d0ff'); shard(on, 13, h - 3, 2, -6, .3, '1f6cae', '3cb4e0', 'c8fbff'); }
  }
  function shard(on, x, foot, wide, high, lean, dark, mid, light) {
    const up = Math.abs(high), way = Math.sign(high);
    for (let i = 0; i <= up; i++) {
      const half = wide / 2 * Math.min(1, (up - i) / 3), m = x + lean * i, a = Math.round(m - half), b = Math.round(m + half);
      for (let k = a - 1; k <= b + 1; k++) on.set(k, foot - way * i, of(k < a || k > b ? '0e0c1c' : k === a ? light : k === b ? dark : mid));
    }
    on.set(Math.round(x + lean * (up + 1)), foot - way * (up + 1), of('0e0c1c'));
  }
  function embers(on, w, h, seed) {
    for (let x = 0; x < w; x++) {
      const v = noise(x * .11, 21, seed), eaten = v > .72 ? 1 + ((v - .72) * 13 | 0) : 0;
      for (let y = 0; y < eaten; y++) on.clear(x, h - 1 - y);
      if (!eaten) continue;
      on.set(x, h - 1 - eaten, of('0e080e'));
      on.set(x, h - 2 - eaten, of(hash(x, 1, seed) % 5 < 2 ? 'f77622' : hash(x, 2, seed) % 3 ? '9c3020' : 'feae34'), true);
      if (hash(x, 3, seed) % 2 === 0) on.set(x, h - 3 - eaten, of('5a2020'), true);
    }
    for (let k = 0; k < 2 + (w / 90 | 0); k++) {
      const low = hash(k, 30, seed) % 3 !== 0; let x = hash(k, 31, seed) % Math.max(1, w - 16) + 8, y = low ? h - 3 : 2, long = 5 + hash(k, 32, seed) % 6;
      if (x > w * .2 && x < w * .8) long = 4;
      for (let i = 0; i < long; i++) {
        const hot = 1 - i / long;
        on.set(x, y, of(hot > .7 ? 'fee761' : hot > .4 ? 'f77622' : '9c3020'), true); on.set(x + 1, y, of('4a1a1e'), true);
        y += low ? -1 : 1; if (hash(k, i, seed + 5) % 2 === 0) x += hash(k, i, seed + 6) % 2 ? -1 : 1;
      }
    }
    for (let x = 3; x < w - 3; x++) {
      const v = noise(x * .09, 40, seed);
      if (v < .6) continue;
      on.set(x, 0, of(hash(x, 8, seed) % 3 ? '7c6e78' : 'a89a9c')); if (v > .74) on.set(x, -1, of('a89a9c')); if (v > .68) on.set(x, 1, of('5a4c58'));
    }
  }
  function snow(on, w, h, seed) {
    const [white, soft, blue, deep] = ['ffffff', 'dcecfa', 'a8c4e2', '7c9cc4'].map(of);
    for (let x = 0; x < w; x++) {
      const ends = Math.min(1, Math.min(x + 1, w - x) / 7), v = noise(x * .045, 50, seed);
      const up = noise(x * .028, 52, seed) < .24 ? 0 : Math.round(ends * (1.4 + 4.4 * v)), down = Math.round(ends * (1 + 2.6 * noise(x * .17, 51, seed)));
      if (up) for (let y = -up; y <= down; y++) on.set(x, y, y === -up ? white : y === down ? deep : y >= down - 1 ? blue : y < 0 || hash(x, y, seed) % 5 ? soft : white);
    }
    for (let k = 0; k < 3 + (w / 34 | 0); k++) {
      const x = hash(k, 61, seed) % Math.max(1, w - 12) + 6, long = 2 + hash(k, 62, seed) % 7;
      for (let i = 0; i < long; i++) { on.set(x, h - 1 + i, i === 0 ? soft : of(i < long - 1 ? 'b8dcf4' : '7cb4e0')); if (i < (long >> 1)) on.set(x + 1, h - 1 + i, blue); }
    }
  }

  /** kind: board, button, first (the one that begins something), and the last two with a light on them. Returns the picture and how far it reaches beyond the board. */
  function paint(kind, w, h, card) {
    const m = kind === 'board' ? MARGIN : 2, on = new Sheet(w + 2 * m, h + 2 * m, m);
    if (kind === 'board') board(on, w, h, card);
    else {
      const p = { button: planks[card], buttonLit: lighter(planks[card]), first: gold, firstLit: golden }[kind];
      for (let x = 2; x < w - 1; x++) on.set(x, h, [0, 0, 0, 90]);
      plank(on, 0, 0, w, h, p, 40 + w % 7, true, true, false);
      if (w >= 30) for (const x of [4, w - 6]) nail(on, x, (h >> 1) - 1);
    }
    const c = document.createElement('canvas'); c.width = on.w; c.height = on.h;
    c.getContext('2d').putImageData(new ImageData(on.p, on.w, on.h), 0, 0);
    return c;
  }
  return { paint, MARGIN };
})();
