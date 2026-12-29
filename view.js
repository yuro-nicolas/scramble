/* The 3D cube, its player, and the small flat case diagrams. */
const HEX = { W: '#f6f7f8', Y: '#ffd000', R: '#e00016', O: '#ff6200', G: '#00ad4a', B: '#0050e6', '.': '#8b9099' };

const View = (canvas => {
  const st = { ok: false, state: Cube.SOLVED.map(() => '.'), queue: [], busy: null, yaw: -.68, pitch: .52, sway: 0 };
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let render = () => {}, paint = () => {}, group, pivot, cubies = [];
  try {
    const gl = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    gl.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, 1, .1, 80);
    // a dark studio with soft boxes: the colours come from the lamps, and the gloss only picks up the boxes
    const room = new THREE.Scene(), glow = (w, h, power, pos) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(power, power, power), side: THREE.DoubleSide })); m.position.set(...pos); m.lookAt(0, 0, 0); room.add(m); };
    room.add(new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.MeshBasicMaterial({ color: '#26272a', side: THREE.BackSide })));
    glow(12, 2.2, 2.2, [0, 9, -10]); glow(3, 10, 5, [-13, 4, 3]); glow(2.5, 9, 4, [12, 5, -3]);
    const pm = new THREE.PMREMGenerator(gl); scene.environment = pm.fromScene(room, .02).texture; pm.dispose();
    scene.add(new THREE.AmbientLight('#ffffff', 2.25));
    const sun = new THREE.DirectionalLight('#ffffff', 1.15); sun.position.set(-3, 8, 6); scene.add(sun);
    group = new THREE.Group(); pivot = new THREE.Group(); scene.add(group); group.add(pivot);
    /* Stickerless pieces. Every visible side is a tile of solid plastic over a dark core. Towards other
       pieces its corners are round and its colour fades to black in the narrow gap; on the cube's outer edges it
       stops half way round, where the tile of the next side takes over. */
    const S = .4975, R = .055, tiles = {};
    const tile = (a, b) => tiles[[a, b]] ||= (() => { // a, b: where the piece sits along the tile's own two directions
      const outline = [], N = 8;
      [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([su, sv], q) => {
        const eu = a === su, ev = b === sv, rc = eu && ev ? .02 : eu || ev ? .075 : .125;
        // how far round the edge the tile goes: 45 degrees on an outer edge, all the way down elsewhere
        const from = q % 2 ? ev : eu, to = q % 2 ? eu : ev, turn = o => o ? Math.PI / 4 : Math.PI / 2;
        for (let i = 0; i <= N; i++) { const t = (q + i / N) * Math.PI / 2, k = i / N; outline.push({ su, sv, rc, n: [Math.cos(t), Math.sin(t)], max: turn(from) + (turn(to) - turn(from)) * k, wall: (from ? 0 : 1 - k) + (to ? 0 : k) }); }
      });
      const pos = [0, 0, S], nor = [0, 0, 1], shade = [1, 1, 1], idx = [], M = outline.length, rings = 10;
      // one line of points round the tile: how far in from its outline, how high, which way it faces, how dark
      const ring = f => outline.forEach(o => { const [inn, z, t, dim] = f(o), c = S - Math.max(o.rc, inn), k = Math.max(o.rc - inn, 0); pos.push(o.su * c + o.n[0] * k, o.sv * c + o.n[1] * k, z); nor.push(o.n[0] * Math.sin(t), o.n[1] * Math.sin(t), Math.cos(t)); shade.push(dim, dim, dim); });
      for (let k = 0; k < rings; k++) ring(o => { const t = o.max * k / (rings - 1); return [R * (1 - Math.sin(t)), S - R * (1 - Math.cos(t)), t, 1 - .97 * o.wall * Math.min(1, Math.max(0, (t - .3) / .5))]; });
      // the walls lean in slightly, so two of them on one piece meet in a clean mitre
      // and on an outer edge a small lip goes under the seam, so no light shows through
      const mix = (a, b, k) => a + (b - a) * k, dip = R * (1 - Math.SQRT1_2) + .05;
      ring(o => [mix(dip, .04, o.wall), S - mix(dip, .32, o.wall), mix(Math.PI / 4, Math.PI / 2, o.wall), mix(1, .03, o.wall)]);
      for (let i = 0; i < M; i++) { const j = (i + 1) % M; idx.push(0, 1 + i, 1 + j); for (let k = 0; k < rings; k++) { const p = 1 + k * M, q = p + M; idx.push(p + i, q + i, q + j, p + i, q + j, p + j); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(shade, 3)); g.setIndex(idx); return g;
    })();
    const VIVID = { W: '#eef0f3', Y: '#ffd000', R: '#e00016', O: '#ff5c00', G: '#00b04a', B: '#0050e6', '.': '#8b9099' };
    const mats = Object.fromEntries(Object.entries(VIVID).map(([k, color]) => [k, new THREE.MeshPhysicalMaterial({ color, vertexColors: true, roughness: .5, envMapIntensity: .8, clearcoat: .8, clearcoatRoughness: .16, side: THREE.DoubleSide })]));
    const dark = new THREE.MeshStandardMaterial({ color: '#060607', roughness: .9, envMapIntensity: .2 }), core = new THREE.BoxGeometry(.94, .94, .94);
    const side = [], byPos = new Map(), FACING = { '0,0,1': [0, 0], '0,0,-1': [0, Math.PI], '1,0,0': [0, Math.PI / 2], '-1,0,0': [0, -Math.PI / 2], '0,1,0': [-Math.PI / 2, 0], '0,-1,0': [Math.PI / 2, 0] };
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
      const c = new THREE.Group(); c.position.set(x, y, z); c.userData = [x, y, z]; c.add(new THREE.Mesh(core, dark)); group.add(c); cubies.push(c); byPos.set([x, y, z] + '', c);
    }
    Cube.P.forEach((s, i) => {
      const e = new THREE.Euler(...FACING[s.n + ''], 0), at = new THREE.Vector3(...s.p), dir = (x, y) => Math.round(new THREE.Vector3(x, y, 0).applyEuler(e).dot(at));
      const m = side[i] = new THREE.Mesh(tile(dir(1, 0), dir(0, 1)), mats['.']); m.rotation.copy(e); byPos.get(s.p + '').add(m);
    });
    // soft shadow on the table
    const sc = document.createElement('canvas'); sc.width = sc.height = 128; const g2 = sc.getContext('2d'), rg = g2.createRadialGradient(64, 64, 4, 64, 64, 64);
    rg.addColorStop(0, 'rgba(20,22,28,.42)'); rg.addColorStop(.45, 'rgba(20,22,28,.17)'); rg.addColorStop(1, 'rgba(20,22,28,0)'); g2.fillStyle = rg; g2.fillRect(0, 0, 128, 128);
    const shade = new THREE.Mesh(new THREE.PlaneGeometry(7, 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false })); shade.position.set(0, -2.95, -5); scene.add(shade);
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
      if (st.ok) { for (const c of [...pivot.children]) group.add(c); pivot.rotation.set(0, 0, 0); }
      st.state = Cube.apply(st.state, [m]); paint(); done();
    };
    if (!st.ok || calm.matches || ms < 20) return end();
    for (const c of cubies) if (layers.includes(c.userData[axis])) pivot.add(c);
    const goal = dir * sign * turns * Math.PI / 2, dur = ms * (turns === 2 ? 1.5 : 1), t0 = performance.now(), key = 'xyz'[axis];
    st.busy = { end, raf: 0, late: setTimeout(finish, dur + 400) }; // the timeout covers a hidden tab
    const tick = t => { const k = Math.max(0, Math.min(1, (t - t0) / dur)); pivot.rotation[key] = goal * (k * k * (3 - 2 * k)); render(); if (k < 1) st.busy && (st.busy.raf = requestAnimationFrame(tick)); else finish(); };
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
  let shown = null;
  const speed = () => 1050 - +$('speed').value;
  const draw = () => {
    const key = p.hidden + p.moves.join(' ');
    if (key !== shown) { shown = key; $('tokens').innerHTML = p.hidden ? '<span class="quiet">Algorithm hidden</span>' : p.moves.map((m, i) => `<button type="button" data-i="${i}" aria-label="Go to move ${i + 1}, ${m}">${m}</button>`).join(''); }
    [...$('tokens').querySelectorAll('[data-i]')].forEach((b, i) => b.className = i < p.at ? 'past' : i === p.at ? 'now' : '');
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
      while (p.playing === run && p.at < p.moves.length) { const m = p.moves[p.at++]; draw(); await View.move(m, speed() * .92); await rest(speed() * .08); }
      if (p.playing !== run || !p.loop) break;
      await rest(1600); if (p.playing !== run) break; // show the result, then start over
      const c = $('cube').style; c.opacity = 0; await rest(260); // fade over the jump back
      if (p.playing === run) { p.at = 0; View.set(p.start); draw(); }
      c.opacity = ''; await rest(800);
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
