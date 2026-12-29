/* Turns 54 colour samples from the camera into a cube. */
const Read = (() => {
  const C = typeof Cube !== 'undefined' ? Cube : require('./cube.js');
  // Colour letters: Y R G W O B. Faces are shown to the camera in this order, with yellow up and green in front.
  const ORDER = [
    { face: 'F', colour: 'G', side: 'green' }, { face: 'R', colour: 'O', side: 'orange' }, { face: 'B', colour: 'B', side: 'blue' },
    { face: 'L', colour: 'R', side: 'red' }, { face: 'U', colour: 'Y', side: 'yellow' }, { face: 'D', colour: 'W', side: 'white' }];
  const lab = ([r, g, b]) => {
    const f = v => (v /= 255) > .04045 ? ((v + .055) / 1.055) ** 2.4 : v / 12.92, [R, G, B] = [f(r), f(g), f(b)];
    const h = t => t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
    const x = h((.4124 * R + .3576 * G + .1805 * B) / .95047), y = h(.2126 * R + .7152 * G + .0722 * B), z = h((.0193 * R + .1192 * G + .9505 * B) / 1.08883);
    return [(116 * y - 16) * .6, 500 * (x - y), 200 * (y - z)]; // lightness counts less: it changes with the light
  };
  const rough = ([r, g, b]) => { // quick guess for the live view
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, s = mx ? d / mx : 0;
    if (s < .28) return mx > 90 ? 'W' : '';
    let h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60;
    return h < 11 || h > 335 ? 'R' : h < 42 ? 'O' : h < 75 ? 'Y' : h < 172 ? 'G' : h < 275 ? 'B' : 'R';
  };
  /* cheapest one-to-one assignment (Hungarian) */
  const assign = cost => {
    const n = cost.length, u = Array(n + 1).fill(0), v = Array(n + 1).fill(0), p = Array(n + 1).fill(0), way = Array(n + 1).fill(0);
    for (let i = 1; i <= n; i++) {
      p[0] = i; let j0 = 0; const min = Array(n + 1).fill(Infinity), used = Array(n + 1).fill(false);
      do {
        used[j0] = true; const i0 = p[j0]; let d = Infinity, j1 = 0;
        for (let j = 1; j <= n; j++) if (!used[j]) { const c = cost[i0 - 1][j - 1] - u[i0] - v[j]; if (c < min[j]) { min[j] = c; way[j] = j0; } if (min[j] < d) { d = min[j]; j1 = j; } }
        for (let j = 0; j <= n; j++) if (used[j]) { u[p[j]] += d; v[j] -= d; } else min[j] -= d;
        j0 = j1;
      } while (p[j0]);
      do { const j1 = way[j0]; p[j0] = p[j1]; j0 = j1; } while (j0);
    }
    const out = Array(n); for (let j = 1; j <= n; j++) out[p[j] - 1] = j - 1; return out;
  };
  /* faces: {U:[9 rgb], ...} -> 54 colour letters, nine of each, anchored on the centres */
  const colours = faces => {
    const px = [...C.FACES].flatMap(f => faces[f].map(lab)), names = [...C.FACES].map(f => ORDER.find(o => o.face === f).colour);
    let mid = [...C.FACES].map(f => px[C.centre(f)]);
    const free = px.map((_, i) => i).filter(i => i % 9 !== 4);
    let got;
    for (let pass = 0; pass < 4; pass++) {
      got = assign(free.map(i => { const d = mid.map(m => Math.hypot(...m.map((v, k) => v - px[i][k]))); return d.flatMap(x => Array(8).fill(x)); })).map(j => j / 8 | 0);
      mid = mid.map((_, c) => { const l = free.filter((_, k) => got[k] === c).map(i => px[i]).concat([px[c * 9 + 4]]); return [0, 1, 2].map(k => l.reduce((a, p) => a + p[k], 0) / l.length); });
    }
    colours.miss = (i, n) => { const m = mid[names.indexOf(n)]; return Math.hypot(...m.map((v, k) => v - px[i][k])); };
    const out = Array(54); names.forEach((n, c) => out[c * 9 + 4] = n); free.forEach((i, k) => out[i] = names[got[k]]);
    return out;
  };
  const SPIN = [[0, 1, 2, 3, 4, 5, 6, 7, 8], [6, 3, 0, 7, 4, 1, 8, 5, 2], [8, 7, 6, 5, 4, 3, 2, 1, 0], [2, 5, 8, 1, 4, 7, 0, 3, 6]];
  /* A side may have been held rotated. Try every way of turning the six sides and keep the
     possible cube that needs the least turning. */
  const settle = s => {
    if (!C.problem(s)) return { state: s, turned: 0, others: 0 };
    let best = null; const found = new Set();
    for (let k = 0; k < 4096; k++) {
      const r = [0, 1, 2, 3, 4, 5].map(f => (k >> (2 * f)) & 3), n = r.filter(Boolean).length;
      const t = s.map((_, i) => { const f = i / 9 | 0; return s[f * 9 + SPIN[r[f]][i % 9]]; });
      if (C.problem(t)) continue;
      found.add(t.join('')); if (!best || n < best.turned) best = { state: t, turned: n };
    }
    return best && { ...best, others: found.size - 1 };
  };
  /* When no turning works, one or two look-alike stickers (red and orange, mostly) were swapped.
     Try the cheapest swaps first. */
  const repair = s => {
    const miss = colours.miss, sw = [];
    for (let i = 0; i < 54; i++) if (i % 9 !== 4) for (let j = 0; j < i; j++) if (j % 9 !== 4 && s[i] !== s[j])
      sw.push([miss(i, s[j]) + miss(j, s[i]) - miss(i, s[i]) - miss(j, s[j]), i, j]);
    sw.sort((a, b) => a[0] - b[0]);
    const swap = (t, [, i, j]) => { const r = t.slice(); [r[i], r[j]] = [r[j], r[i]]; return r; };
    for (const a of sw.slice(0, 250)) { const t = swap(s, a); if (!C.problem(t)) return t; }
    let best = null; const few = sw.slice(0, 70);
    for (const a of few) for (const b of few) if (a !== b && (!best || a[0] + b[0] < best.c)) { const t = swap(swap(s, a), b); if (!C.problem(t)) best = { c: a[0] + b[0], t }; }
    return best && best.t;
  };
  /* samples -> { state, note } ; state may still be impossible, and then problem says why */
  const cube = faces => {
    const s = colours(faces), z = settle(s);
    if (z) return { state: z.state, turned: z.turned, others: z.others, problem: '' };
    const r = repair(s);
    return r ? { state: r, turned: 0, others: 0, fixed: true, problem: '' } : { state: s, problem: C.problem(s) };
  };
  return { cube, ORDER, rough, colours, settle, lab };
})();
if (typeof module !== 'undefined') module.exports = Read;
