/* Cube engine. A state is an array of 54 colours, faces in the order U R F D L B,
   each face read left to right, top to bottom, as you look straight at it. */
const Cube = (() => {
  const FACES = 'URFDLB';
  const P = []; // sticker index -> {p:[x,y,z], n:[x,y,z]}
  const at = {
    U: (r, c) => [c - 1, 1, r - 1], R: (r, c) => [1, 1 - r, 1 - c], F: (r, c) => [c - 1, 1 - r, 1],
    D: (r, c) => [c - 1, -1, 1 - r], L: (r, c) => [-1, 1 - r, c - 1], B: (r, c) => [1 - c, 1 - r, -1]
  };
  const NORMAL = { U: [0, 1, 0], R: [1, 0, 0], F: [0, 0, 1], D: [0, -1, 0], L: [-1, 0, 0], B: [0, 0, -1] };
  for (const f of FACES) for (let i = 0; i < 9; i++) P.push({ p: at[f](i / 3 | 0, i % 3), n: NORMAL[f], face: f });
  const index = new Map(P.map((s, i) => [s.p + '|' + s.n, i]));
  const turn = (v, axis, dir) => { // quarter turn about an axis, dir +1 is counter-clockwise
    const [x, y, z] = v, d = dir, k = a => a.map(n => n + 0);
    return axis === 0 ? k([x, -d * z, d * y]) : axis === 1 ? k([d * z, y, -d * x]) : k([-d * y, d * x, z]);
  };
  // letter -> axis, layers, direction of the plain (unprimed) move
  const MOVES = {
    R: [0, [1], -1], L: [0, [-1], 1], U: [1, [1], -1], D: [1, [-1], 1], F: [2, [1], -1], B: [2, [-1], 1],
    r: [0, [0, 1], -1], l: [0, [-1, 0], 1], u: [1, [0, 1], -1], d: [1, [-1, 0], 1], f: [2, [0, 1], -1], b: [2, [-1, 0], 1],
    M: [0, [0], 1], E: [1, [0], 1], S: [2, [0], -1],
    x: [0, [-1, 0, 1], -1], y: [1, [-1, 0, 1], -1], z: [2, [-1, 0, 1], -1]
  };
  const PERM = {}; // move -> from[]: new[i] = old[from[i]]
  const compose = (a, b) => b.map(i => a[i]); // do a, then b
  for (const m in MOVES) {
    const [axis, layers, dir] = MOVES[m], q = Array(54);
    P.forEach((s, i) => {
      const hit = layers.includes(s.p[axis]);
      q[hit ? index.get(turn(s.p, axis, dir) + '|' + turn(s.n, axis, dir)) : i] = i;
    });
    PERM[m] = q; PERM[m + '2'] = compose(q, q); PERM[m + "'"] = compose(PERM[m + '2'], q);
  }
  const parse = text => { // throws on anything that is not a move
    const s = text.replace(/[’‘`′]/g, "'").replace(/[()\[\],]/g, ' ').replace(/([RLUDFB])w/g, (_, c) => c.toLowerCase());
    const out = [], re = /\s*([RLUDFBrludfbMESxyz])(2'?|'2?)?/y;
    let i = 0;
    while (i < s.trimEnd().length) {
      re.lastIndex = i; const m = re.exec(s);
      if (!m) throw new Error(`“${s.slice(i).trim().split(/\s/)[0]}” is not a move`);
      out.push(m[1] + (m[2] ? (m[2].includes('2') ? '2' : "'") : '')); i = re.lastIndex;
    }
    return out;
  };
  const list = a => Array.isArray(a) ? a : parse(a);
  const inv1 = m => m.endsWith('2') ? m : m.endsWith("'") ? m[0] : m + "'";
  const inverse = a => list(a).map(inv1).reverse();
  const ID = [...Array(54).keys()];
  const permOf = a => list(a).reduce((q, m) => compose(q, PERM[m]), ID);
  const act = (s, q) => q.map(i => s[i]);
  const apply = (s, a) => list(a).reduce((t, m) => act(t, PERM[m]), s);
  const SOLVED = [...FACES].flatMap(f => Array(9).fill(f));
  const centre = f => FACES.indexOf(f) * 9 + 4;
  /* rename colours so that every centre carries its own face's letter */
  const relabel = s => { const m = {}; for (const f of FACES) m[s[centre(f)]] = f; return s.map(c => m[c]); };
  const caseOf = alg => relabel(apply(SOLVED, inverse(alg)));
  const isSolved = s => s.every((c, i) => c === s[(i / 9 | 0) * 9 + 4]);

  const CORNERS = [[8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11], [29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51]];
  const EDGES = [[5, 10], [7, 19], [3, 37], [1, 46], [32, 16], [28, 25], [30, 43], [34, 52], [23, 12], [21, 41], [50, 39], [48, 14]];
  const FACE_OF = i => FACES[i / 9 | 0];
  const cKey = new Map(), eKey = new Map();
  CORNERS.forEach((c, i) => { for (let t = 0; t < 3; t++) cKey.set([0, 1, 2].map(k => FACE_OF(c[(k + t) % 3])).join(''), [i, (3 - t) % 3]); });
  EDGES.forEach((e, i) => { const [a, b] = e.map(FACE_OF); eKey.set(a + b, [i, 0]); eKey.set(b + a, [i, 1]); });
  const odd = p => { let n = 0; for (let i = 0; i < p.length; i++) for (let j = 0; j < i; j++) if (p[j] > p[i]) n ^= 1; return n; };
  /* '' if the stickers make a cube that can be solved, else what is wrong */
  const problem = s0 => {
    if (s0.some(c => !c)) return 'Some stickers have no colour yet.';
    const n = {}; for (const c of s0) n[c] = (n[c] || 0) + 1;
    if (Object.keys(n).length !== 6 || Object.values(n).some(v => v !== 9)) return 'Each colour must appear exactly nine times.';
    if (new Set([...FACES].map(f => s0[centre(f)])).size < 6) return 'Two centres have the same colour.';
    const s = relabel(s0), cp = [], ep = []; let tw = 0, fl = 0;
    for (const c of CORNERS) { const k = cKey.get(c.map(i => s[i]).join('')); if (!k) return 'One corner has a colour mix that no cube has.'; cp.push(k[0]); tw += k[1]; }
    for (const e of EDGES) { const k = eKey.get(e.map(i => s[i]).join('')); if (!k) return 'One edge has a colour mix that no cube has.'; ep.push(k[0]); fl += k[1]; }
    if (new Set(cp).size < 8 || new Set(ep).size < 12) return 'The same piece shows up twice.';
    if (tw % 3) return 'One corner is twisted in place.';
    if (fl % 2) return 'One edge is flipped in place.';
    if (odd(cp) !== odd(ep)) return 'Two pieces are swapped.';
    return '';
  };
  const scramble = (n = 22) => {
    const out = [], ax = { R: 0, L: 0, U: 1, D: 1, F: 2, B: 2 };
    while (out.length < n) {
      const f = FACES[Math.random() * 6 | 0], a = out.at(-1)?.[0], b = out.at(-2)?.[0];
      if (f === a || (f === b && ax[a] === ax[f])) continue;
      out.push(f + ['', "'", '2'][Math.random() * 3 | 0]);
    }
    return out;
  };
  return { FACES, P, MOVES, PERM, parse, inverse, permOf, act, apply, SOLVED, centre, relabel, caseOf, isSolved, problem, scramble, CORNERS, EDGES, inv1 };
})();
if (typeof module !== 'undefined') module.exports = Cube;
