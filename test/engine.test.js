// Run with: node --test
const test = require('node:test'), assert = require('node:assert');
const C = require('../cube.js'), A = require('../algs.js'), S = require('../solver.js'), R = require('../read.js');
const HOLD = { U: 'Y', F: 'G', R: 'O', B: 'B', L: 'R', D: 'W' }, START = C.SOLVED.map(f => HOLD[f]);
const AUF = ['', 'U', 'U2', "U'"], TOP = [...C.P.keys()].filter(i => C.P[i].p[1] === 1);
const below = s => C.P.every((p, i) => p.p[1] === 1 || s[i] === p.face);

test('four quarter turns of any move do nothing', () => { for (const m in C.MOVES) assert(C.isSolved(C.apply(C.SOLVED, [m, m, m, m])), m); });
test('the 57 OLL cases are all different and keep the first two layers', () => {
  const seen = new Set();
  for (const a of A.OLL) { const s = C.caseOf(a.alg); assert(below(s), a.id); seen.add(AUF.map(u => { const t = C.apply(s, u); return TOP.map(i => +(t[i] === 'U')).join(''); }).sort()[0]); }
  assert.equal(seen.size, 57);
});
test('the 21 PLL cases are all different and keep everything but the top layer order', () => {
  const seen = new Set(), ring = 'FRBL';
  for (const a of A.PLL) {
    const s = C.caseOf(a.alg); assert(below(s) && s.slice(0, 9).every(c => c === 'U'), a.id);
    seen.add(AUF.flatMap(u => { const t = C.apply(s, u); return [0, 1, 2, 3].map(k => TOP.map(i => t[i] === 'U' ? 'U' : ring[(ring.indexOf(t[i]) + k) % 4]).join('')); }).sort()[0]);
  }
  assert.equal(seen.size, 21);
});
test('the 41 F2L cases are all different and only disturb one slot', () => {
  const seen = new Set();
  for (const a of A.F2L) {
    const s = C.caseOf(a.alg);
    assert(C.P.every(({ p, face }, i) => p[1] === 1 || (p[0] === 1 && p[2] === 1) || s[i] === face), a.id);
    seen.add(AUF.map(u => { const t = C.apply(s, u); return [...C.CORNERS, ...C.EDGES].map((l, n) => [n, l.map(i => t[i]).join('')]).filter(([, x]) => ['DFR', 'FR'].includes([...x].sort().join(''))).join(); }).sort()[0]);
  }
  assert.equal(seen.size, 41);
});
test('the solver finishes 1000 random cubes', () => {
  for (let i = 0; i < 1000; i++) {
    let s = C.apply(C.SOLVED, C.scramble()); assert.equal(C.problem(s), '');
    const r = S.solve(s); assert(r.steps[0].moves.length <= 8);
    for (const x of r.steps) s = C.apply(s, x.moves); assert(C.isSolved(s));
  }
});
test('impossible cubes are refused', () => { const t = C.SOLVED.slice(); [t[8], t[9], t[20]] = [t[9], t[20], t[8]]; assert.match(C.problem(t), /twisted/); });
test('a cube is read from colour samples, even with two sides held the wrong way round', () => {
  const rgb = { Y: [230, 210, 40], R: [185, 25, 35], G: [30, 150, 70], W: [225, 228, 230], O: [240, 110, 30], B: [25, 70, 170] }, spin = [6, 3, 0, 7, 4, 1, 8, 5, 2];
  let ok = 0;
  for (let n = 0; n < 60; n++) {
    const s = C.apply(START, C.scramble()), f = {};
    [...C.FACES].forEach((c, k) => { const side = s.slice(k * 9, k * 9 + 9), l = .8 + Math.random() * .2; f[c] = (k === 0 || k === 3 ? spin.map(i => side[i]) : side).map(x => rgb[x].map(v => v * l + Math.random() * 10 - 5)); });
    ok += R.cube(f).state.join() === s.join();
  }
  assert(ok >= 55, `${ok} of 60`); // now and then more than one cube fits
});
