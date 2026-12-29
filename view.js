/* The 3D cube, its player, and the small flat case diagrams. */
const HEX = { W: '#f4f5f6', Y: '#ffd500', R: '#d8121f', O: '#ff6a00', G: '#00a651', B: '#0a55d0', '.': '#9a9fa8' };

const View = (canvas => {
  const st = { ok: false, state: Cube.SOLVED.map(() => '.'), queue: [], busy: null, yaw: -.68, pitch: .52, sway: 0 };
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let render = () => {}, paint = () => {}, open = () => {}, group, pivot, cubies = [];
  try {
    const gl = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    gl.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, 1, .1, 80);
    // a plain studio for the plastic to reflect: pale walls, a soft box overhead and one to the left
    const room = new THREE.Scene(), glow = (w, h, power, pos) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(power, power, power), side: THREE.DoubleSide })); m.position.set(...pos); m.lookAt(0, 0, 0); room.add(m); };
    room.add(new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.MeshBasicMaterial({ color: '#b4b6bb', side: THREE.BackSide })));
    glow(9, 6, 2.6, [0, 12, 3]); glow(4, 9, 3, [-12, 3, 5]); glow(3, 8, 1.6, [12, 2, 4]);
    const pm = new THREE.PMREMGenerator(gl); scene.environment = pm.fromScene(room, .03).texture; pm.dispose();
    scene.add(new THREE.AmbientLight('#ffffff', .8));
    const fill = new THREE.DirectionalLight('#ffffff', .75); fill.position.set(6, 1, 5); scene.add(fill);
    const sun = new THREE.DirectionalLight('#ffffff', .65); sun.position.set(-3, 7, 6); scene.add(sun);
    group = new THREE.Group(); pivot = new THREE.Group(); scene.add(group); group.add(pivot);
    /* A stickerless piece: a rounded cube made of six patches that meet along the middle of each
       rounded edge, so every side is its own solid colour of plastic right up to the seam. */
    const S = .4925, R = .125, N = 7, line = [];
    for (let i = 0; i <= N; i++) line.push(-S + R * (1 - Math.tan((1 - i / N) * Math.PI / 4)) );
    const ticks = [...line, ...line.map(v => -v).reverse()], T = ticks.length;
    const pos = [], nor = [], idx = [];
    for (const v of ticks) for (const u of ticks) {
      const c = S - R, q = [Math.max(-c, Math.min(c, u)), Math.max(-c, Math.min(c, v)), c], d = [u - q[0], v - q[1], R], l = Math.hypot(...d);
      nor.push(...d.map(x => x / l)); pos.push(...q.map((x, k) => x + d[k] / l * R));
    }
    for (let j = 0; j < T - 1; j++) for (let i = 0; i < T - 1; i++) { const a = j * T + i; idx.push(a, a + 1, a + T + 1, a, a + T + 1, a + T); }
    const patch = new THREE.BufferGeometry(); patch.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); patch.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); patch.setIndex(idx);
    const plastic = color => new THREE.MeshPhysicalMaterial({ color, emissive: color, emissiveIntensity: .1, roughness: .4, envMapIntensity: .6, clearcoat: .3, clearcoatRoughness: .25 });
    const mats = Object.fromEntries(Object.entries(HEX).map(([k, v]) => [k, plastic(k === 'W' ? '#dfe2e6' : v)])), inner = new THREE.MeshStandardMaterial({ color: '#2b2d32', roughness: .7, envMapIntensity: .5 });
    const core = new THREE.BoxGeometry(.87, .87, .87); // the dark plastic seen in the gaps
    const side = [], hidden = [], byPos = new Map(), FACING = { '0,0,1': [0, 0], '0,0,-1': [0, Math.PI], '1,0,0': [0, Math.PI / 2], '-1,0,0': [0, -Math.PI / 2], '0,1,0': [-Math.PI / 2, 0], '0,-1,0': [Math.PI / 2, 0] };
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
      const c = new THREE.Group(); c.position.set(x, y, z); c.userData = [x, y, z]; c.add(new THREE.Mesh(core, inner)); group.add(c); cubies.push(c);
      for (const n in FACING) { const m = new THREE.Mesh(patch, inner); m.rotation.set(...FACING[n], 0); c.add(m); m.visible = false; hidden.push(m); byPos.set([x, y, z] + '|' + n, m); }
    }
    Cube.P.forEach((s, i) => (side[i] = byPos.get(s.p + '|' + s.n)).visible = true);
    const inside = hidden.filter(m => !m.visible); // only a turning layer shows the insides, so skip them otherwise
    open = on => inside.forEach(m => m.visible = on);
    // soft shadow on the table
    const sc = document.createElement('canvas'); sc.width = sc.height = 128; const g2 = sc.getContext('2d'), rg = g2.createRadialGradient(64, 64, 4, 64, 64, 64);
    rg.addColorStop(0, 'rgba(20,22,28,.42)'); rg.addColorStop(.45, 'rgba(20,22,28,.17)'); rg.addColorStop(1, 'rgba(20,22,28,0)'); g2.fillStyle = rg; g2.fillRect(0, 0, 128, 128);
    const shade = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 1.7), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false })); shade.position.set(0, -2.32, -2); scene.add(shade);
    paint = () => { st.state.forEach((c, i) => side[i].material = mats[c] || mats['.']); render(); };
    render = () => { group.rotation.set(st.pitch, st.yaw + st.sway, 0, 'XYZ'); gl.render(scene, cam); };
    const ro = new ResizeObserver(() => {
      const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
      gl.setSize(w, h, false); cam.aspect = w / h;
      cam.position.set(0, -.12, 15.6 * Math.max(1, 1 / cam.aspect)); cam.updateProjectionMatrix(); render();
    });
    ro.observe(canvas);
    let drag = null, calmUntil = 0, t1 = 0, phase = 0;
    canvas.addEventListener('pointerdown', e => { st.yaw += st.sway; st.sway = 0; phase = 0; drag = [e.clientX, e.clientY, st.yaw, st.pitch]; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', e => { if (!drag) return; st.yaw = drag[2] + (e.clientX - drag[0]) / 110; st.pitch = Math.max(-1.45, Math.min(1.45, drag[3] + (e.clientY - drag[1]) / 110)); render(); });
    for (const ev of ['pointerup', 'pointercancel']) canvas.addEventListener(ev, () => { drag = null; calmUntil = performance.now() + 2500; });
    canvas.addEventListener('dblclick', () => face());
    // when left alone the cube sways a little, so its depth reads
    const drift = t => { requestAnimationFrame(drift); if (t - t1 < 32) return; const dt = Math.min(t - t1, 100); t1 = t; if (drag || t < calmUntil || calm.matches || document.body.classList.contains('timing')) return; phase += dt / 1000; st.sway = Math.sin(phase * .7) * .16; if (!st.busy) render(); };
    requestAnimationFrame(drift);
    st.ok = true;
  } catch (e) { canvas.hidden = true; document.getElementById('no3d').hidden = false; }
  const face = () => { st.yaw = -.68; st.pitch = .52; render(); };

  const finish = () => { if (!st.busy) return; const b = st.busy; st.busy = null; cancelAnimationFrame(b.raf); clearTimeout(b.late); b.end(); };
  const run = (m, ms) => new Promise(done => {
    const [axis, layers, dir] = Cube.MOVES[m[0]], turns = m.endsWith('2') ? 2 : 1, sign = m.endsWith("'") ? -1 : 1;
    const end = () => {
      if (st.ok) { for (const c of [...pivot.children]) group.add(c); pivot.rotation.set(0, 0, 0); open(false); }
      st.state = Cube.apply(st.state, [m]); paint(); done();
    };
    if (!st.ok || calm.matches || ms < 20) return end();
    for (const c of cubies) if (layers.includes(c.userData[axis])) pivot.add(c);
    open(true);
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
  const p = { start: View.state, moves: [], at: 0, playing: 0, hidden: false, loop: false };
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
    const rest = ms => new Promise(r => setTimeout(r, ms));
    while (p.playing === run) {
      while (p.playing === run && p.at < p.moves.length) { const m = p.moves[p.at++]; draw(); await View.move(m, speed() * .75); await rest(speed() * .25); }
      if (p.playing !== run || !p.loop) break;
      await rest(1600); if (p.playing !== run) break; // show the result, then start over
      p.at = 0; View.set(p.start); draw(); await rest(900);
    }
    if (p.playing === run) { stop(); draw(); }
  };
  let wait;
  const load = ({ start, moves, at = 0, auto = false, loop = false, hidden = false }) => {
    clearTimeout(wait); stop(); Object.assign(p, { start, moves, at, hidden, loop });
    View.set(Cube.apply(start, moves.slice(0, at))); draw();
    if (auto && !(loop && matchMedia('(prefers-reduced-motion: reduce)').matches)) { const mine = p.moves; wait = setTimeout(() => { if (p.moves === mine && !p.playing && p.at === 0) play(); }, 550); }
  };
  $('tokens').addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) go(+b.dataset.i + 1); });
  $('play').onclick = play; $('next').onclick = () => step(1); $('back').onclick = () => step(-1); $('first').onclick = () => go(0);
  return { load, step, play, go, stop, reveal() { p.hidden = false; draw(); }, get p() { return p; }, set onmove(f) { p.onmove = f; } };
})();

/* Flat diagrams, drawn from a cube state in colour letters. */
const Diagram = (() => {
  const box = (x, y, w, h, c, r = 3) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${HEX[c] || HEX['.']}"/>`;
  const top = (s, arrows) => {
    let g = '<rect x="13" y="13" width="74" height="74" rx="7" fill="#1c1e22"/>';
    for (let i = 0; i < 9; i++) g += box(16 + (i % 3) * 23.3, 16 + (i / 3 | 0) * 23.3, 21.4, 21.4, s[i]);
    for (let k = 0; k < 3; k++) {
      const a = 17.5 + k * 23.3;
      g += box(a, 90, 18.4, 7, s[18 + k], 2) + box(a, 3, 18.4, 7, s[45 + 2 - k], 2) + box(90, a, 7, 18.4, s[9 + 2 - k], 2) + box(3, a, 7, 18.4, s[36 + k], 2);
    }
    if (arrows) g += arrows.map(([a, b, both]) => {
      const p = i => [26.7 + (i % 3) * 23.3, 26.7 + (i / 3 | 0) * 23.3], [x1, y1] = p(a), [x2, y2] = p(b), d = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / d, uy = (y2 - y1) / d;
      const head = (x, y, s) => `<path d="M${x} ${y}L${x - s * ux * 7 - uy * 4.5} ${y - s * uy * 7 + ux * 4.5}L${x - s * ux * 7 + uy * 4.5} ${y - s * uy * 7 - ux * 4.5}Z" fill="#1c1e22"/>`;
      return `<path d="M${x1 + ux * (both ? 6 : 0)} ${y1 + uy * (both ? 6 : 0)}L${x2 - ux * 6} ${y2 - uy * 6}" stroke="#1c1e22" stroke-width="2.6"/>` + head(x2, y2, 1) + (both ? head(x1, y1, -1) : '');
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
    let g = `<polygon points="${hull}" fill="#1c1e22" stroke="#1c1e22" stroke-width="3" stroke-linejoin="round"/>`;
    for (const [f, o] of [['U', 0], ['F', 18], ['R', 9]]) for (let i = 0; i < 9; i++) g += quad(f, i, s[o + i]);
    return `<svg viewBox="0 0 100 100" aria-hidden="true">${g}</svg>`;
  };
  return { top, iso };
})();
