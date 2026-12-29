/* Reads where a cube is in CFOP and works out the rest, one step at a time.
   Everything is measured against the centres, so the cube may be held any way. */
const Solver = (() => {
  const C = typeof Cube !== 'undefined' ? Cube : require('./cube.js');
  const A = typeof ALGS !== 'undefined' ? ALGS : require('./algs.js');
  const cen = [...Array(54).keys()].map(i => (i / 9 | 0) * 9 + 4);
  const fits = (s, l) => l.every(i => s[i] === s[cen[i]]);
  const all = [...Array(54).keys()], pos = i => C.P[i].p;
  const CROSS = C.EDGES.filter(e => e.some(i => i >= 27 && i < 36)).flat();
  const SLOTS = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([x, z]) => all.filter(i => pos(i)[0] === x && pos(i)[2] === z && pos(i)[1] < 1)); // FR, BR, BL, FL
  const TOP = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  const slotNames = ['front right', 'back right', 'back left', 'front left'];

  const progress = s => {
    if (!fits(s, CROSS)) return { stage: 'cross', score: 0, pairs: 0 };
    const pairs = SLOTS.filter(l => fits(s, l)).length;
    if (pairs < 4) return { stage: 'F2L', score: 1 + pairs, pairs };
    if (!fits(s, TOP)) return { stage: 'OLL', score: 6, pairs };
    return { stage: C.isSolved(s) ? 'solved' : 'PLL', score: C.isSolved(s) ? 8 : 7, pairs };
  };

  const AUF = [[], ['U'], ["U'"], ['U2']];
  const Y = [[], ['y'], ["y'"], ['y2']];
  const table = set => AUF.flatMap(u => set.map(a => { const moves = [...u, ...C.parse(a.alg)]; return { a, u, moves, q: C.permOf(moves) }; }));
  let T;
  const tables = () => T ||= { F2L: table(A.F2L), OLL: table(A.OLL), PLL: table(A.PLL) };

  /* --- cross: breadth-first over the four edges, so the answer is as short as possible --- */
  const FACE_MOVES = [...'URFDLB'].flatMap(f => [f, f + "'", f + '2']);
  let X;
  const crossTable = () => {
    if (X) return X;
    const es = C.EDGES.flat(), id = new Map(es.map((i, k) => [i, k]));
    const goes = FACE_MOVES.map(m => { const to = Array(24); C.PERM[m].forEach((from, i) => { if (id.has(from)) to[id.get(from)] = id.get(i); }); return to; });
    // for each cross edge, the sticker on the bottom face when solved
    const home = C.EDGES.filter(e => e.some(i => i >= 27 && i < 36)).map(e => e.find(i => i >= 27 && i < 36));
    const code = p => p[0] + 24 * (p[1] + 24 * (p[2] + 24 * p[3]));
    const dist = new Int8Array(24 ** 4).fill(-1), start = home.map(i => id.get(i));
    dist[code(start)] = 0;
    for (let q = [start], d = 1; q.length; d++) {
      const next = [];
      for (const p of q) for (const g of goes) { const n = [g[p[0]], g[p[1]], g[p[2]], g[p[3]]], k = code(n); if (dist[k] < 0) { dist[k] = d; next.push(n); } }
      q = next;
    }
    return X = { id, goes, code, dist, home };
  };
  const cross = s => {
    const { id, goes, code, dist, home } = crossTable(), r = C.relabel(s);
    let p = home.map(h => {
      const e = C.EDGES.find(e => e.includes(h)), side = C.FACES[e.find(i => i !== h) / 9 | 0];
      for (const [a, b] of C.EDGES) { if (r[a] === 'D' && r[b] === side) return id.get(a); if (r[b] === 'D' && r[a] === side) return id.get(b); }
    });
    const out = [];
    while (dist[code(p)] > 0) {
      const k = goes.findIndex(g => dist[code(p.map(i => g[i]))] === dist[code(p)] - 1);
      out.push(FACE_MOVES[k]); p = p.map(i => goes[k][i]);
    }
    return out;
  };

  /* --- pairs --- */
  const cost = m => m.filter(x => !'xyz'.includes(x[0])).length + m.filter(x => 'xyz'.includes(x[0])).length * .8;
  const pairAt = (s, y) => { // the pair whose slot sits front right after turning the cube by y
    const t = C.apply(s, y);
    if (fits(t, SLOTS[0])) return null;
    const n = SLOTS.filter(l => fits(t, l)).length;
    for (const e of tables().F2L) {
      const r = C.act(t, e.q);
      if (fits(r, CROSS) && SLOTS.filter(l => fits(r, l)).length > n) return { y, moves: [...y, ...e.moves], u: e.u, a: e.a, after: r };
    }
    return undefined;
  };
  const OUT = ["R U R'", "R U' R'", "R U2 R'", "F' U F", "F' U' F"].map(C.parse);
  const pairs = s => {
    if (SLOTS.every(l => fits(s, l))) return { steps: [], cost: 0, after: s };
    let best = null;
    const next = Y.map(y => pairAt(s, y)).filter(Boolean);
    if (!next.length) { // a piece is stuck in another slot: take it out first
      const lifts = (s, pre) => Y.flatMap(y => AUF.flatMap(u => OUT.map(o => {
        const moves = [...y, ...u, ...o], t = C.apply(s, moves);
        return fits(t, CROSS) && SLOTS.filter(l => fits(t, l)).length >= SLOTS.filter(l => fits(s, l)).length ? { t, moves: [...pre, ...moves] } : null;
      }))).filter(Boolean);
      const look = l => { for (const { t, moves } of l) for (const y of Y) {
        const p = pairAt(t, y);
        if (p && (!best || cost(moves) + cost(p.moves) < best.c)) best = { c: cost(moves) + cost(p.moves), moves, t, p };
      } };
      const one = lifts(s, []); look(one);
      if (!best) for (const e of one) { look(lifts(e.t, e.moves)); if (best) break; } // rarely, both pieces are stuck in different slots
      const rest = pairs(best.p.after);
      return { steps: [{ kind: 'out', moves: best.moves }, { kind: 'pair', ...best.p }, ...rest.steps], cost: best.c + rest.cost, after: rest.after };
    }
    for (const p of next) {
      const rest = pairs(p.after), c = cost(p.moves) + rest.cost;
      if (!best || c < best.cost) best = { steps: [{ kind: 'pair', ...p }, ...rest.steps], cost: c, after: rest.after };
    }
    return best;
  };

  const tidy = m => { // U2 U becomes U'
    const out = [], n = x => x.endsWith('2') ? 2 : x.endsWith("'") ? 3 : 1;
    for (const x of m) {
      if (out.length && out.at(-1)[0] === x[0]) { const t = (n(out.pop()) + n(x)) % 4; if (t) out.push(x[0] + ['', '', '2', "'"][t]); } else out.push(x);
    }
    return out;
  };
  const lastLayer = (s, set, done) => {
    if (done(s)) return { moves: [], after: s, a: null, u: [] };
    if (set === 'PLL') for (const u of AUF) { const t = C.apply(s, u); if (done(t)) return { moves: u, after: t, a: null, u: [] }; }
    let best = null;
    for (const e of tables()[set]) {
      const r = C.act(s, e.q);
      if (!fits(r, CROSS) || !SLOTS.every(l => fits(r, l))) continue;
      for (const u of set === 'PLL' ? AUF : [[]]) {
        const t = C.apply(r, u);
        if (done(t)) { const moves = [...e.moves, ...u]; if (!best || moves.length < best.moves.length) best = { moves, after: t, a: e.a, u: e.u }; }
      }
    }
    return best;
  };

  const turnText = y => y.length ? ({ y: 'Turn the whole cube a quarter clockwise', "y'": 'Turn the whole cube a quarter counter-clockwise', y2: 'Turn the whole cube half way round' })[y[0]] : '';
  const solve = s0 => {
    let s = s0; const steps = [], start = progress(s);
    const add = (o, m) => { const moves = tidy(m); steps.push({ ...o, moves, from: s }); s = C.apply(s, moves); };
    if (start.stage === 'cross') add({ stage: 'Cross', title: 'Cross', note: 'Place the four bottom edges. Each one must match the bottom and its side centre.' }, cross(s));
    let n = SLOTS.filter(l => fits(s, l)).length;
    for (const p of pairs(s).steps) {
      if (p.kind === 'out') add({ stage: 'F2L', title: 'Free a stuck piece', note: 'The pieces of the next pair are locked in other slots. This lifts one out to the top.' }, p.moves);
      else { n++; add({ stage: 'F2L', title: `Pair ${n} of 4`, a: p.a, note: [turnText(p.y), p.u.length ? 'line the top layer up' : '', `then ${p.a.id} fills the front right slot.`].filter(Boolean).join(', ').replace(/^then F/, 'F').replace(/^line/, 'Line') }, p.moves); }
    }
    const o = lastLayer(s, 'OLL', t => fits(t, TOP));
    if (o.a) add({ stage: 'OLL', title: o.a.id + (o.a.name ? ', ' + o.a.name : ''), a: o.a, note: 'Turns every top sticker to the top colour.' }, o.moves);
    const p = lastLayer(s, 'PLL', C.isSolved);
    if (p.moves.length) add({ stage: 'PLL', title: p.a ? `${p.a.no} perm` : 'Line up the top', a: p.a, note: p.a ? 'Moves the top pieces to their places.' : 'One turn of the top layer finishes the cube.' }, p.moves);
    return { start, steps, end: s, solved: C.isSolved(s) };
  };
  /* 24 ways to hold the cube */
  const HOLDS = ['', 'x', 'x2', "x'", 'z', "z'"].flatMap(a => ['', 'y', 'y2', "y'"].map(b => (a + ' ' + b).trim()));
  /* hold the cube so that the most finished layer is at the bottom; with nothing finished, `bottom` goes there */
  const bestHold = (s, bottom) => {
    let best = null;
    HOLDS.forEach((h, k) => {
      const t = C.apply(s, h), p = progress(t), v = p.score * 100 + (t[C.centre('D')] === bottom ? 10 : 0) - (k ? 1 : 0) - (h.split(' ').length > 1 ? 1 : 0);
      if (!best || v > best.v) best = { v, hold: h, state: t, progress: p };
    });
    return best;
  };
  return { solve, progress, bestHold, HOLDS, cross, SLOTS, CROSS, fits, warm: () => { crossTable(); tables(); } };
})();
if (typeof module !== 'undefined') module.exports = Solver;
