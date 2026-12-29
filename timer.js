const Timer = (() => {
  const $ = id => document.getElementById(id);
  /* solves: {i:id, t:ms, p:0 | 2 | -1 (DNF), s:scramble, at}. Kept 100 to a document. */
  let scr = Store.get('scramble') || Cube.scramble(), phase = 'idle', t0 = 0, raf = 0, hold = 0, insp = 0, insPen = 0;
  const PRE = 'lists/solves/';
  let session = Store.get('session', '1');
  const chunks = () => Store.paths(PRE).map(p => [p, Store.read(p)]);
  const sessions = () => [...new Set([session, '1', ...chunks().map(c => c[1].session)])].sort((a, b) => a - b);
  let list = [];
  const reload = () => { list = chunks().filter(c => c[1].session === session).flatMap(([p, c]) => c.solves.map(s => ({ ...s, path: p }))).sort((a, b) => a.at - b.at); };
  const value = s => s.p === -1 ? Infinity : s.t + (s.p === 2 ? 2000 : 0);
  const fmt = (ms, d = 2) => { if (ms === Infinity) return 'DNF'; if (ms == null) return '–'; const c = Math.floor(ms / 10 ** (3 - d) + 1e-6), u = 10 ** d, s = c / u, m = Math.floor(s / 60), r = (s - m * 60).toFixed(d); return m ? `${m}:${r.padStart(3 + d, '0')}` : r; };
  const mean = l => l.reduce((a, b) => a + b, 0) / l.length;
  /* average of n: drop the best and worst 5% (one each for 5 and 12), and a DNF counts as worst; mo3 drops nothing */
  const avg = (v, trim) => { const s = [...v].sort((a, b) => a - b), k = trim ? Math.ceil(v.length * .05) : 0, l = k ? s.slice(k, -k) : s; return l.includes(Infinity) ? Infinity : Math.round(mean(l) / 10) * 10; };
  const KINDS = [['Single', 1], ['Mean of 3', 3], ['Average of 5', 5], ['Average of 12', 12], ['Average of 50', 50], ['Average of 100', 100]];
  const stat = (v, n) => { if (v.length < n) return [null, null]; let best = Infinity, now; for (let i = n; i <= v.length; i++) { now = n === 1 ? v[i - 1] : avg(v.slice(i - n, i), n > 3); best = Math.min(best, now); } return [now, best]; };
  const text = s => s.p === -1 ? `DNF` : fmt(value(s)) + (s.p === 2 ? '+' : '');
  const draw = () => {
    reload(); const v = list.map(value);
    $('scramble').textContent = scr.join(' ');
    $('stats').innerHTML = KINDS.map(([n, k]) => { const [a, b] = stat(v, k); return `<div><small>${n}</small><strong>${fmt(a)}</strong><small>best ${fmt(b)}</small></div>`; }).join('');
    const ok = v.filter(x => x < Infinity);
    $('count').textContent = list.length ? `${list.length} ${list.length === 1 ? 'solve' : 'solves'}${ok.length ? ', mean ' + fmt(mean(ok)) : ''}` : 'No solves yet';
    $('session').innerHTML = sessions().map(s => `<option value="${+s}" ${s === session ? 'selected' : ''}>${+s}</option>`).join('');
    const ol = $('solves'); ol.textContent = '';
    list.slice(-200).reverse().forEach((s, i) => { // scrambles come from saved data, so they go in as text
      const li = document.createElement('li'); li.dataset.i = s.i;
      li.innerHTML = `<span class="quiet">${list.length - i}</span><b></b><button type="button" class="s" title="Load this scramble"></button><span class="fix">${[['OK', 0], ['+2', 2], ['DNF', -1]].map(([n, p]) => `<button type="button" data-p="${p}" aria-pressed="${s.p === p}">${n}</button>`).join('')}<button type="button" data-del aria-label="Delete solve ${list.length - i}">Delete</button></span>`;
      li.querySelector('b').textContent = text(s); li.querySelector('.s').textContent = s.s; ol.append(li);
    });
    if (phase === 'idle') $('time').textContent = list.length ? text(list.at(-1)) : '0.00';
    const last = list.at(-1); $('lastfix').hidden = !last;
    if (last) $('lastfix').innerHTML = [['No penalty', 0], ['+2', 2], ['DNF', -1]].map(([n, p]) => `<button type="button" data-p="${p}" aria-pressed="${last.p === p}">${n}</button>`).join('') + '<button type="button" data-del>Delete</button>';
  };
  const showScramble = () => { App.title('Scrambled', 'Scramble with white on top and green in front.'); Player.load({ start: Cases.WSTART, moves: scr, at: scr.length, kind: '' }); };
  const setScramble = s => { scr = s; Store.put('scramble', s); $('scramble').textContent = s.join(' '); if (App.tab === 'timer') showScramble(); };
  const add = (t, p) => {
    const mine = chunks().filter(([k, c]) => c.session === session && k.startsWith(PRE + session + '.' + Store.device)), open = mine.find(([, c]) => c.solves.length < 100);
    const path = open ? open[0] : `${PRE}${session}.${Store.device}.${mine.length}`;
    const at = Date.now();
    Store.save(path, { session, solves: [...(open ? open[1].solves : []), { i: at.toString(36) + Math.random().toString(36).slice(2, 5), t, p, s: scr.join(' '), at }] });
  };
  const change = (i, f) => { const s = list.find(x => x.i === i); if (!s) return; const c = Store.read(s.path); Store.save(s.path, { ...c, solves: c.solves.flatMap(x => x.i === i ? f(x) : [x]) }); };
  let gone = null;
  const act = (e, i) => {
    const b = e.target.closest('button'); if (!b || !i) return;
    if (b.dataset.p) change(i, x => [{ ...x, p: +b.dataset.p }]);
    else if ('del' in b.dataset) { const s = list.find(x => x.i === i); gone = s; change(i, () => []); App.toast('Solve deleted.', 'Undo', () => { const c = Store.read(gone.path), { path, ...x } = gone; Store.save(path, { ...c, solves: [...c.solves, x] }); }); }
    else if (b.className === 's') setScramble(Cube.parse(b.textContent));
  };
  $('solves').onclick = e => act(e, e.target.closest('li')?.dataset.i);
  $('lastfix').onclick = e => act(e, list.at(-1)?.i);

  /* --- the clock --- */
  const cls = c => { for (const el of [$('clock'), $('run')]) { el.classList.toggle('arming', c === 'arming'); el.classList.toggle('ready', c === 'ready'); } };
  const frame = () => {
    const now = performance.now();
    if (phase === 'run') $('runtime').textContent = fmt(now - t0, 1);
    else if (insp) { const s = (now - insp) / 1000; $('runtime').textContent = s < 15 ? 15 - Math.floor(s) : s < 17 ? '+2' : 'DNF'; }
    else return;
    raf = requestAnimationFrame(frame);
  };
  const cancel = () => { clearTimeout(hold); cancelAnimationFrame(raf); phase = 'idle'; insp = 0; $('run').hidden = true; cls(); draw(); };
  /* `at` is when the key or finger moved, so a busy page can't shift a time or miss a hold */
  let held = 0;
  const down = at => {
    if (phase === 'run') { // stop on press, like a stackmat
      const t = Math.floor((at - t0) / 10) * 10; cancelAnimationFrame(raf); phase = 'stopped'; insp = 0; $('run').hidden = true;
      const p = insPen; add(t, p); draw(); $('time').textContent = text({ t, p }); setScramble(Cube.scramble()); return;
    }
    if (phase !== 'idle' && phase !== 'inspect') return;
    if ($('inspect').checked && !insp) { phase = 'preinspect'; cls('ready'); return; }
    phase = 'arming'; held = at; cls('arming'); if (!insp) $('time').textContent = '0.00';
    hold = setTimeout(() => { phase = 'ready'; cls('ready'); }, 300);
  };
  const up = at => {
    clearTimeout(hold);
    if (phase === 'arming' && at - held >= 300) phase = 'ready';
    if (phase === 'stopped') { phase = 'idle'; return; }
    if (phase === 'preinspect') { phase = 'inspect'; insp = at; cls(); $('run').hidden = false; frame(); return; }
    if (phase === 'arming') { phase = insp ? 'inspect' : 'idle'; cls(); if (!insp) draw(); return; }
    if (phase === 'ready') {
      const s = insp ? (at - insp) / 1000 : 0; insPen = s >= 17 ? -1 : s >= 15 ? 2 : 0;
      cancelAnimationFrame(raf); insp = 0; phase = 'run'; t0 = at; cls(); $('run').hidden = false; frame();
    }
  };
  for (const el of [$('clock'), $('run')]) {
    el.addEventListener('pointerdown', e => { e.preventDefault(); if (e.button) return; try { el.setPointerCapture(e.pointerId); } catch { /* gone */ } down(e.timeStamp); });
    el.addEventListener('pointerup', e => up(e.timeStamp)); el.addEventListener('pointercancel', () => phase === 'run' || cancel()); el.addEventListener('contextmenu', e => e.preventDefault());
  }
  const key = (e, isDown) => {
    if (phase === 'run' && isDown) { e.preventDefault(); if (!e.repeat) down(e.timeStamp); return true; }
    if (e.key === 'Escape' && isDown && phase !== 'idle') { cancel(); return true; }
    if (e.code !== 'Space') { if (!isDown && phase === 'stopped') phase = 'idle'; return false; }
    e.preventDefault(); if (isDown) { if (!e.repeat) down(e.timeStamp); } else up(e.timeStamp); return true;
  };
  $('newscramble').onclick = () => setScramble(Cube.scramble());
  $('walk').onclick = () => Scan.open(Cube.apply(Cases.WSTART, scr), 'W');
  $('session').onchange = e => { session = e.target.value; Store.put('session', session); draw(); };
  $('addsession').onclick = () => { session = String(Math.max(...sessions().map(Number)) + 1); Store.put('session', session); draw(); };
  $('inspect').checked = Store.get('inspect', false); $('inspect').onchange = e => Store.put('inspect', e.target.checked);
  $('copytimes').onclick = () => App.copy(list.map((s, i) => `${i + 1}. ${s.p === -1 ? `DNF(${fmt(s.t)})` : text(s)}   ${s.s}`).join('\n'), 'Times copied.');
  Store.on(p => { if (p.startsWith(PRE) && phase !== 'run') draw(); });
  return { enter() { draw(); showScramble(); }, leave: () => { if (phase !== 'idle') cancel(); }, key, avg, stat, fmt, get running() { return phase !== 'idle'; } };
})();
