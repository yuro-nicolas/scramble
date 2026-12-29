/* The 3D cube, its player, and the small flat case diagrams. */
const HEX = { W: '#f7f7f4', Y: '#ffd21f', R: '#d3202f', O: '#ff7a1a', G: '#0fa958', B: '#1f5fd6', '.': '#77707b' };

const View = (canvas => {
  const st = { ok: false, state: Cube.SOLVED.map(() => '.'), queue: [], busy: null, yaw: -.62, pitch: .5 };
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let render = () => {}, paint = () => {}, group, pivot, cubies = [];
  try {
    const gl = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    gl.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, .1, 60);
    scene.add(new THREE.AmbientLight('#ffffff', 2.7));
    const sun = new THREE.DirectionalLight('#ffffff', 1.1); sun.position.set(-3, 7, 6); scene.add(sun);
    group = new THREE.Group(); pivot = new THREE.Group(); scene.add(group); group.add(pivot);
    const rr = (w, r) => { const s = new THREE.Shape(), h = w / 2; s.moveTo(-h + r, -h); s.lineTo(h - r, -h); s.quadraticCurveTo(h, -h, h, -h + r); s.lineTo(h, h - r); s.quadraticCurveTo(h, h, h - r, h); s.lineTo(-h + r, h); s.quadraticCurveTo(-h, h, -h, h - r); s.lineTo(-h, -h + r); s.quadraticCurveTo(-h, -h, -h + r, -h); return s; };
    const bodyG = new THREE.ExtrudeGeometry(rr(.86, .1), { depth: .86, bevelEnabled: true, bevelThickness: .06, bevelSize: .06, bevelSegments: 3, curveSegments: 4 }); bodyG.translate(0, 0, -.43);
    const bodyM = new THREE.MeshStandardMaterial({ color: '#17121a', roughness: .55 });
    const stickG = new THREE.ExtrudeGeometry(rr(.8, .13), { depth: .012, bevelEnabled: true, bevelThickness: .012, bevelSize: .012, bevelSegments: 2, curveSegments: 6 });
    const mats = Object.fromEntries(Object.entries(HEX).map(([k, v]) => [k, new THREE.MeshStandardMaterial({ color: v, roughness: .42 })]));
    const stick = [], byPos = new Map();
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
      const c = new THREE.Group(); c.add(new THREE.Mesh(bodyG, bodyM)); c.position.set(x, y, z); c.userData = [x, y, z]; group.add(c); cubies.push(c); byPos.set([x, y, z] + '', c);
    }
    Cube.P.forEach((s, i) => {
      const m = new THREE.Mesh(stickG, mats['.']), n = new THREE.Vector3(...s.n);
      m.position.copy(n).multiplyScalar(.489); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
      if (s.n[2] === -1) m.rotation.set(0, Math.PI, 0);
      byPos.get(s.p + '').add(m); stick[i] = m;
    });
    paint = () => { st.state.forEach((c, i) => stick[i].material = mats[c] || mats['.']); render(); };
    render = () => { group.rotation.set(st.pitch, st.yaw, 0, 'XYZ'); gl.render(scene, cam); };
    const ro = new ResizeObserver(() => {
      const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
      gl.setSize(w, h, false); cam.aspect = w / h;
      cam.position.set(0, 0, 9.6 * Math.max(1, 1 / cam.aspect)); cam.updateProjectionMatrix(); render();
    });
    ro.observe(canvas);
    let drag = null;
    canvas.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY, st.yaw, st.pitch]; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', e => { if (!drag) return; st.yaw = drag[2] + (e.clientX - drag[0]) / 110; st.pitch = Math.max(-1.45, Math.min(1.45, drag[3] + (e.clientY - drag[1]) / 110)); render(); });
    for (const ev of ['pointerup', 'pointercancel']) canvas.addEventListener(ev, () => drag = null);
    canvas.addEventListener('dblclick', () => face());
    st.ok = true;
  } catch (e) { canvas.hidden = true; document.getElementById('no3d').hidden = false; }
  const face = () => { st.yaw = -.62; st.pitch = .5; render(); };

  const finish = () => { if (!st.busy) return; const b = st.busy; st.busy = null; cancelAnimationFrame(b.raf); clearTimeout(b.late); b.end(); };
  const run = (m, ms) => new Promise(done => {
    const [axis, layers, dir] = Cube.MOVES[m[0]], turns = m.endsWith('2') ? 2 : 1, sign = m.endsWith("'") ? -1 : 1;
    const end = () => {
      if (st.ok) { for (const c of [...pivot.children]) group.add(c); pivot.rotation.set(0, 0, 0); }
      st.state = Cube.apply(st.state, [m]); paint(); done();
    };
    if (!st.ok || calm.matches || ms < 20) return end();
    for (const c of cubies) if (layers.includes(c.userData[axis])) pivot.add(c);
    const goal = dir * sign * turns * Math.PI / 2, dur = ms * (turns === 2 ? 1.45 : 1), t0 = performance.now(), key = 'xyz'[axis];
    st.busy = { end, raf: 0, late: setTimeout(finish, dur + 400) }; // the timeout covers a hidden tab
    const tick = t => { const k = Math.max(0, Math.min(1, (t - t0) / dur)); pivot.rotation[key] = goal * (k < .5 ? 2 * k * k : 1 - 2 * (1 - k) ** 2); render(); if (k < 1) st.busy && (st.busy.raf = requestAnimationFrame(tick)); else finish(); };
    st.busy.raf = requestAnimationFrame(tick);
  });
  return {
    set(s) { finish(); st.state = s.slice(); paint(); },
    move(m, ms = 300) { finish(); return run(m, ms); },
    get state() { return st.state; }, face, finish
  };
})(document.getElementById('cube'));

/* Player: a start position and a list of moves, with a place in that list. */
const Player = (() => {
  const $ = id => document.getElementById(id);
  const p = { start: View.state, moves: [], at: 0, playing: 0, hidden: false };
  const speed = () => 1050 - +$('speed').value;
  const draw = () => {
    $('tokens').innerHTML = p.hidden ? '<span class="quiet">Algorithm hidden</span>' : p.moves.map((m, i) => `<button type="button" data-i="${i}" class="${i < p.at ? 'past' : i === p.at ? 'now' : ''}" aria-label="Go to move ${i + 1}, ${m}">${m}</button>`).join('');
    $('player').hidden = !p.moves.length;
    $('play').textContent = p.playing ? 'Pause' : p.at >= p.moves.length ? 'Replay' : 'Play';
    $('back').disabled = $('first').disabled = p.at === 0; $('next').disabled = p.at >= p.moves.length;
    const now = $('tokens').querySelector('.now') || $('tokens').lastElementChild;
    if (now) $('tokens').scrollTo({ left: now.offsetLeft - $('tokens').clientWidth / 2 + now.offsetWidth / 2, behavior: 'smooth' });
    p.onmove?.(p);
  };
  const stop = () => { p.playing = 0; };
  const go = i => { stop(); p.at = i; View.set(Cube.apply(p.start, p.moves.slice(0, i))); draw(); };
  const step = d => {
    stop();
    if (d > 0 && p.at < p.moves.length) { const m = p.moves[p.at++]; draw(); return View.move(m, Math.min(speed(), 420)); }
    if (d < 0 && p.at > 0) { const m = p.moves[--p.at]; draw(); return View.move(Cube.inv1(m), Math.min(speed(), 420)); }
  };
  const play = async () => {
    if (p.playing) { stop(); return draw(); }
    if (p.at >= p.moves.length) { View.set(p.start); p.at = 0; }
    const run = p.playing = Math.random() || 1; draw();
    while (p.playing === run && p.at < p.moves.length) {
      const m = p.moves[p.at++]; draw(); await View.move(m, speed() * .75);
      await new Promise(r => setTimeout(r, speed() * .25));
    }
    if (p.playing === run) { stop(); draw(); }
  };
  let wait;
  const load = ({ start, moves, at = 0, auto = false, hidden = false }) => {
    clearTimeout(wait); stop(); Object.assign(p, { start, moves, at, hidden });
    View.set(Cube.apply(start, moves.slice(0, at))); draw();
    if (auto) { const mine = p.moves; wait = setTimeout(() => { if (p.moves === mine && !p.playing && p.at === 0) play(); }, 550); }
  };
  $('tokens').addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) go(+b.dataset.i + 1); });
  $('play').onclick = play; $('next').onclick = () => step(1); $('back').onclick = () => step(-1); $('first').onclick = () => go(0);
  return { load, step, play, go, stop, reveal() { p.hidden = false; draw(); }, get p() { return p; }, set onmove(f) { p.onmove = f; } };
})();

/* Flat diagrams, drawn from a cube state in colour letters. */
const Diagram = (() => {
  const box = (x, y, w, h, c, r = 3) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${HEX[c] || HEX['.']}"/>`;
  const top = (s, arrows) => {
    let g = '<rect x="13" y="13" width="74" height="74" rx="7" fill="#17121a"/>';
    for (let i = 0; i < 9; i++) g += box(16 + (i % 3) * 23.3, 16 + (i / 3 | 0) * 23.3, 21.4, 21.4, s[i]);
    for (let k = 0; k < 3; k++) {
      const a = 17.5 + k * 23.3;
      g += box(a, 90, 18.4, 7, s[18 + k], 2) + box(a, 3, 18.4, 7, s[45 + 2 - k], 2) + box(90, a, 7, 18.4, s[9 + 2 - k], 2) + box(3, a, 7, 18.4, s[36 + k], 2);
    }
    if (arrows) g += arrows.map(([a, b, both]) => {
      const p = i => [26.7 + (i % 3) * 23.3, 26.7 + (i / 3 | 0) * 23.3], [x1, y1] = p(a), [x2, y2] = p(b), d = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / d, uy = (y2 - y1) / d;
      const head = (x, y, s) => `<path d="M${x} ${y}L${x - s * ux * 7 - uy * 4.5} ${y - s * uy * 7 + ux * 4.5}L${x - s * ux * 7 + uy * 4.5} ${y - s * uy * 7 - ux * 4.5}Z" fill="#17121a"/>`;
      return `<path d="M${x1 + ux * (both ? 6 : 0)} ${y1 + uy * (both ? 6 : 0)}L${x2 - ux * 6} ${y2 - uy * 6}" stroke="#17121a" stroke-width="2.6"/>` + head(x2, y2, 1) + (both ? head(x1, y1, -1) : '');
    }).join('');
    return `<svg viewBox="0 0 100 100" aria-hidden="true">${g}</svg>`;
  };
  const iso = s => {
    const c = Math.cos(Math.PI / 6) * 15.4, h = 7.7, v = 15.6;
    const at = (x, y, z) => [50 + (x - z) * c, 3 + (x + z) * h - y * v];
    const quad = (f, i, col) => {
      const r = i / 3 | 0, k = i % 3, e = .07, cor = [[k + e, r + e], [k + 1 - e, r + e], [k + 1 - e, r + 1 - e], [k + e, r + 1 - e]];
      const m = { U: (a, b) => at(a, 0, b), F: (a, b) => at(a, -b, 3), R: (a, b) => at(3, -b, 3 - a) }[f];
      return `<polygon points="${cor.map(([a, b]) => m(a, b).map(n => n.toFixed(1)).join()).join(' ')}" fill="${HEX[col] || HEX['.']}"/>`;
    };
    const hull = [at(0, 0, 0), at(3, 0, 0), at(3, -3, 0), at(3, -3, 3), at(0, -3, 3), at(0, 0, 3)].map(p => p.map(n => n.toFixed(1)).join()).join(' ');
    let g = `<polygon points="${hull}" fill="#17121a" stroke="#17121a" stroke-width="3" stroke-linejoin="round"/>`;
    for (const [f, o] of [['U', 0], ['F', 18], ['R', 9]]) for (let i = 0; i < 9; i++) g += quad(f, i, s[o + i]);
    return `<svg viewBox="0 0 100 100" aria-hidden="true">${g}</svg>`;
  };
  return { top, iso };
})();
