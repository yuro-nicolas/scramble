const Learn = (() => {
  const $ = id => document.getElementById(id);
  const SETS = {
    EASY: ['Start here', 'Sixteen algorithms finish any last layer in up to four looks. Learn these first, then swap in full OLL and PLL.'],
    CROSS: ['Cross', ''],
    F2L: ['F2L', 'First two layers: pair a corner with its edge and drop both into a slot. Grey stickers don\'t matter for the case.'],
    OLL: ['OLL', 'Orient the last layer: one algorithm turns the whole top yellow.'],
    PLL: ['PLL', 'Permute the last layer: one algorithm moves the top pieces home. Arrows show where each piece goes.']
  };
  let set = Store.get('set', 'EASY'), cur = null, quiz = false, cross = null; if (!SETS[set]) set = 'EASY';
  const learned = () => Store.read('learned', { ids: [] }).ids;
  const key = c => c.partial ? 'EO ' + c.no : c.id;
  const name = c => c.partial ? { line: 'Line', L: 'L shape', dot: 'Dot' }[c.no] : c.set === 'PLL' ? c.no + ' perm' : c.name || c.id;
  const full = c => c.partial ? name(c) : c.set === 'PLL' ? c.no + ' perm' : c.id + (c.name ? ', ' + c.name : '');
  const show = c => {
    cur = c; quiz = false; App.title(full(c), 'Hold yellow on top and green in front.');
    Player.load({ start: Cases.look(c), moves: Cube.parse(c.alg), auto: true, loop: true }); draw();
  };
  const newCross = () => {
    const scr = Cube.scramble(18), s = Cube.apply(Cases.START, scr), white = new Set();
    for (const e of Cube.EDGES) if (e.some(i => s[i] === 'W')) e.forEach(i => white.add(i));
    cross = { scr, sol: Solver.cross(s), start: s.map((c, i) => white.has(i) || i % 9 === 4 ? c : '.') };
    App.title('Practice cross', 'Plan the four white edges before you look at the answer.');
    Player.load({ start: cross.start, moves: cross.sol, hidden: true, loop: true });
  };
  const startQuiz = () => {
    const list = ALGS[set], c = list[Math.random() * list.length | 0], u = [[], ['U'], ["U'"], ['U2']][Math.random() * 4 | 0];
    cur = c; quiz = true; App.title('Which case is this?', 'Drag the cube to look around, then reveal.');
    Player.load({ start: Cube.apply(Cases.look(c), Cube.inverse(u)), moves: [...u, ...Cube.parse(c.alg)], hidden: true, loop: true }); draw();
  };
  const draw = () => {
    $('sets').innerHTML = Object.entries(SETS).map(([k, v]) => `<button type="button" data-set="${k}" aria-pressed="${k === set}">${v[0]}</button>`).join('');
    const done = new Set(learned());
    if (set === 'CROSS') {
      $('setintro').innerHTML = `<p>The cross has no algorithms to memorise. Put the four white edges on the bottom so each one also matches its side centre. Any cross takes eight moves or fewer.</p><p>Look for edges that are already right relative to each other, plan the whole cross before turning, and build it on the bottom so you can see the first pair coming.</p><div class="row"><button type="button" class="main" data-do="cross">New practice cross</button><button type="button" data-do="answer">Show the shortest answer</button></div><p id="crossinfo" role="status"></p>`;
      $('cases').innerHTML = ''; return;
    }
    const list = ALGS[set], n = list.filter(c => done.has(key(c))).length;
    const act = quiz ? `<button type="button" class="main" data-do="reveal">Reveal and play</button>` : cur ? `<button type="button" data-do="learned">${done.has(key(cur)) ? 'Mark as not learned' : 'Mark as learned'}</button>` : '';
    $('setintro').innerHTML = `<p>${SETS[set][1]}</p><div class="row"><button type="button" data-do="quiz">Quiz me</button>${act}<span class="quiet">${n} of ${list.length} learned</span></div>`;
    const groups = Object.groupBy ? Object.groupBy(list, c => c.group) : list.reduce((o, c) => ((o[c.group] ||= []).push(c), o), {});
    $('cases').innerHTML = Object.entries(groups).map(([g, l]) => `<div class="group"><h3>${g}</h3><div class="grid">${l.map(c => `<button type="button" class="case${done.has(key(c)) ? ' done' : ''}" data-case="${list.indexOf(c)}" aria-pressed="${!quiz && cur === c}">${Cases.svg(c)}<span><b>${name(c)}</b>${c.alg}</span></button>`).join('')}</div></div>`).join('');
  };
  $('sets').onclick = e => { const b = e.target.closest('[data-set]'); if (!b) return; set = b.dataset.set; Store.put('set', set); cur = null; quiz = false; draw(); enter(); $('panel').scrollTop = 0; };
  $('cases').onclick = e => { const b = e.target.closest('[data-case]'); if (!b) return; const i = +b.dataset.case; show(ALGS[set][i]); $('cases').querySelector(`[data-case="${i}"]`).focus({ preventScroll: true }); };
  $('setintro').onclick = e => {
    const d = e.target.dataset.do;
    if (d === 'cross') { newCross(); $('crossinfo').textContent = ''; }
    if (d === 'answer') { if (!cross) newCross(); $('crossinfo').textContent = `Shortest cross: ${cross.sol.length} moves.`; Player.reveal(); Player.go(0); Player.play(); }
    if (d === 'quiz') startQuiz();
    if (d === 'reveal') { quiz = false; App.title(full(cur), 'Hold yellow on top and green in front.'); draw(); Player.reveal(); Player.go(0); Player.play(); }
    if (d === 'learned') { const l = learned(), k = key(cur); Store.save('learned', { ids: l.includes(k) ? l.filter(x => x !== k) : [...l, k] }); }
  };
  Store.on(p => { if (p === 'learned') draw(); });
  const enter = () => { if (set === 'CROSS') newCross(); else show(cur || ALGS[set][set === 'EASY' ? 9 : 0]); };
  return { enter, draw, open(id) { const s = id.split(' ')[0]; set = s; draw(); show(ALGS[s].find(c => c.id === id)); } };
})();

const Moves = (() => {
  const $ = id => document.getElementById(id);
  const NAMES = { R: 'the right side', L: 'the left side', U: 'the top', D: 'the bottom', F: 'the front', B: 'the back', r: 'the right two layers', l: 'the left two layers', u: 'the top two layers', d: 'the bottom two layers', f: 'the front two layers', b: 'the back two layers',
    M: 'the middle slice between left and right, in the direction of L', E: 'the middle slice between top and bottom, in the direction of D', S: 'the middle slice between front and back, in the direction of F',
    x: 'the whole cube, in the direction of R', y: 'the whole cube, in the direction of U', z: 'the whole cube, in the direction of F' };
  const say = m => { const n = NAMES[m[0]], dir = /direction/.test(n), k = m.slice(1);
    return `${m}: turn ${n}${k === '2' ? (dir ? ', twice' : ' twice, a half turn') : k === "'" ? (dir ? ', but reversed' : ' counter-clockwise') : dir ? '' : ' clockwise'}.`; };
  let done = [], start = Cases.START;
  $('pad').innerHTML = [['Sides', 'RLUDFB'], ['Two layers at once', 'rludfb'], ['Slices', 'MES'], ['Whole cube', 'xyz']].map(([t, l]) => `<div><h3>${t}</h3><div class="keysrow">${[...l].map(c => `<div class="trio">${[c, c + "'", c + '2'].map(m => `<button type="button" data-m="${m}">${m}</button>`).join('')}</div>`).join('')}</div></div>`).join('');
  const sync = () => Player.load({ start, moves: done, at: done.length });
  const go = m => { View.finish(); done = [...done.slice(0, Player.p.at), m]; Player.load({ start, moves: done, at: done.length - 1 }); Player.step(1); $('said').textContent = say(m); };
  const enter = () => { App.title('Move pad', 'Yellow on top, green in front.'); sync(); if (!done.length) $('said').textContent = say('R'); };
  $('pad').onclick = e => { const m = e.target.dataset.m; if (m) go(m); };
  $('undo').onclick = () => { if (!done.length) return; const m = done.at(-1); done = done.slice(0, -1); sync(); View.set(Cube.apply(View.state, [m])); View.move(Cube.inv1(m), 250); $('said').textContent = 'Undid ' + m + '.'; };
  $('solved').onclick = () => { done = []; start = Cases.START; sync(); $('said').textContent = 'The cube is solved again.'; };
  $('mix').onclick = () => { done = []; start = Cases.START; Player.load({ start, moves: done = Cube.scramble(), auto: true }); $('said').textContent = 'Scrambling.'; };
  $('typed').onsubmit = e => { e.preventDefault(); $('typeerr').textContent = '';
    try { const m = Cube.parse($('movetext').value); if (!m.length) throw new Error('Type at least one move, such as R U R\' U\''); start = View.state.slice(); Player.load({ start, moves: done = m, auto: true }); $('said').textContent = ''; }
    catch (x) { $('typeerr').textContent = x.message + '.'; } };
  const press = e => { const k = e.key.toUpperCase(); if (e.ctrlKey || e.metaKey || e.altKey || !'RLUDFBMESXYZ'.includes(k) || k.length > 1) return false; go(('XYZ'.includes(k) ? k.toLowerCase() : k) + (e.shiftKey ? "'" : '')); return true; };
  return { enter, press };
})();
