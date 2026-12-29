/* What each case looks like: its position in colours, with the stickers that don't matter greyed out. */
const Cases = (() => {
  // yellow on top, green in front: the usual way to hold a cube after a white cross
  const HOLD = { U: 'Y', F: 'G', R: 'O', B: 'B', L: 'R', D: 'W' };
  const WCA = { U: 'W', F: 'G', R: 'R', B: 'B', L: 'O', D: 'Y' };
  const colour = (s, map) => s.map(f => map[f] || '.');
  const START = colour(Cube.SOLVED, HOLD), WSTART = colour(Cube.SOLVED, WCA);
  const isTop = i => Cube.P[i].p[1] === 1;
  const cornerTop = i => isTop(i) && Cube.P[i].p[0] && Cube.P[i].p[2];
  const look = c => c.view ||= (() => {
    const s = Cube.caseOf(c.alg);
    let m = s;
    if (c.set === 'F2L') {
      const keep = new Set();
      for (const l of [...Cube.CORNERS, ...Cube.EDGES]) if ([...l.map(i => s[i])].sort().join('') === 'DFR' || l.map(i => s[i]).sort().join('') === 'FR') l.forEach(i => keep.add(i));
      m = s.map((f, i) => isTop(i) && !keep.has(i) && i !== 4 ? '.' : f);
    } else if (c.partial) m = s.map((f, i) => isTop(i) && (cornerTop(i) || f !== 'U') ? '.' : f);
    else if (c.set === 'OLL') m = s.map((f, i) => isTop(i) && f !== 'U' ? '.' : f);
    return colour(m, HOLD);
  })();
  const arrows = c => {
    const s = Cube.caseOf(c.alg), out = [];
    for (const l of [...Cube.CORNERS, ...Cube.EDGES]) {
      const a = l.find(i => i < 9); if (a === undefined) continue;
      const key = l.map(i => s[i]).sort().join(''), home = [...Cube.CORNERS, ...Cube.EDGES].find(h => h.map(i => Cube.SOLVED[i]).sort().join('') === key).find(i => i < 9);
      if (home !== a) out.push([a, home]);
    }
    return out.filter(([a, b]) => !(a > b && out.some(([x, y]) => x === b && y === a))).map(([a, b]) => [a, b, out.some(([x, y]) => x === b && y === a)]);
  };
  const svg = c => c.svg ||= c.set === 'F2L' ? Diagram.iso(look(c)) : Diagram.top(look(c), c.set === 'PLL' ? arrows(c) : null);
  return { look, svg, colour, HOLD, WCA, START, WSTART };
})();
