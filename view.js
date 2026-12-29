/* The 3D cube, its player, and the small flat case diagrams. */
const HEX = { W: '#f6f7f8', Y: '#ffd000', R: '#e00016', O: '#ff6200', G: '#00ad4a', B: '#0050e6', '.': '#8b9099' };

const View = (canvas => {
  const st = { ok: false, state: Cube.SOLVED.map(() => '.'), queue: [], busy: null, yaw: -.3, pitch: .52, pose: [-.3, .52] };
  let drag = null, held = false;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let render = () => {}, paint = () => {}, pace = () => {}, group, pivot, cubies = [];
  try {
    const gl = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    gl.setPixelRatio(2); gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap; gl.autoClear = false; // two dots per pixel even on plain screens keeps the seams clean
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, .1, 80);
    // a photo studio: one big soft lamp close by, so light falls off across each side, and dim walls with soft boxes
    const room = new THREE.Scene(), glow = (w, h, power, pos) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(power, power, power), side: THREE.DoubleSide })); m.position.set(...pos); m.lookAt(0, 0, 0); room.add(m); };
    room.add(new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.MeshBasicMaterial({ color: '#6d6f74', side: THREE.BackSide })));
    glow(14, 8, 1.1, [-3, 13, 2]); glow(6, 12, 1.8, [-14, 3, 6]); glow(5, 10, 1.2, [13, 3, 3]);
    const pm = new THREE.PMREMGenerator(gl); scene.environment = pm.fromScene(room, .06).texture; pm.dispose();
    scene.add(new THREE.AmbientLight('#ffffff', 1.05));
    const lamp = new THREE.SpotLight('#fffaf2', 21, 0, .55, 1, 1); lamp.position.set(-4, 6.6, 9); scene.add(lamp, lamp.target);
    lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.radius = 5; lamp.shadow.bias = -.0006; lamp.shadow.normalBias = .02; lamp.shadow.camera.near = 6; lamp.shadow.camera.far = 18;
    const fill = new THREE.PointLight('#f1f5ff', 13, 0, 1); fill.position.set(7, 1.5, 7); scene.add(fill);
    group = new THREE.Group(); pivot = new THREE.Group(); scene.add(group); group.add(pivot);
    /* Stickerless pieces. Every visible side is a tile of solid plastic over a dark core. Towards other
       pieces its corners are round and its colour fades to black in the narrow gap; on the cube's outer edges it
       stops half way round, where the tile of the next side takes over. */
    const S = .4965, INNER = .07, OUTER = .135, tiles = {};
    const tile = (a, b) => tiles[[a, b]] ||= (() => { // a, b: where the piece sits along the tile's own two directions
      const outline = [], N = 8;
      [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([su, sv], q) => {
        const eu = a === su, ev = b === sv, rc = eu && ev ? .02 : eu || ev ? .09 : .15;
        // how far round the edge the tile goes: 45 degrees on an outer edge, all the way down elsewhere
        const from = q % 2 ? ev : eu, to = q % 2 ? eu : ev, turn = o => o ? Math.PI / 4 : Math.PI / 2;
        for (let i = 0; i <= N; i++) { const t = (q + i / N) * Math.PI / 2, k = i / N; outline.push({ su, sv, rc, n: [Math.cos(t), Math.sin(t)], max: turn(from) + (turn(to) - turn(from)) * k, wall: (from ? 0 : 1 - k) + (to ? 0 : k) }); }
      });
      const pos = [0, 0, S], nor = [0, 0, 1], shade = [1, 1, 1], uv = [.5, .5], idx = [], M = outline.length, rings = 13, mix = (a, b, k) => a + (b - a) * k;
      // one line of points round the tile: how far in from its outline, how high, which way it faces, how dark
      const ring = f => outline.forEach(o => {
        const rad = mix(OUTER, INNER, o.wall), [inn, z, t, dim] = f(o, rad), c = S - Math.max(o.rc, inn), k = Math.max(o.rc - inn, 0);
        let p = [o.su * c + o.n[0] * k, o.sv * c + o.n[1] * k, z], n = [o.n[0] * Math.sin(t), o.n[1] * Math.sin(t), Math.cos(t)];
        if (a === o.su && b === o.sv) { // the cube's own corners are round like a ball
          const q = S - rad, e = [Math.max(o.su * p[0] - q, 0), Math.max(o.sv * p[1] - q, 0), Math.max(z - q, 0)], l = Math.hypot(...e);
          if (l > rad) p = [o.su * (q + e[0] / l * rad), o.sv * (q + e[1] / l * rad), q + e[2] / l * rad];
          if (l > 1e-6) n = [o.su * e[0] / l, o.sv * e[1] / l, e[2] / l];
        }
        pos.push(...p); nor.push(...n); shade.push(dim, dim, dim); uv.push(p[0] + .5, p[1] + .5);
      });
      ring((o, rad) => [rad * 1.25, S, 0, 1]);
      for (let k = 0; k < rings - 1; k++) ring((o, rad) => { const t = o.max * k / (rings - 2); return [rad * (1 - Math.sin(t)), S - rad * (1 - Math.cos(t)), t, 1 - .98 * o.wall * Math.min(1, Math.max(0, (t - .55) / .62)) ** 1.4]; });
      // the walls lean in slightly, so two of them on one piece meet in a clean mitre,
      // and on an outer edge a small lip goes under the seam, so no light shows through
      ring((o, rad) => { const dip = rad * (1 - Math.SQRT1_2) + .04; return [mix(dip, .04, o.wall), S - mix(dip, .32, o.wall), mix(Math.PI / 4, Math.PI / 2, o.wall), mix(1, .02, o.wall)]; });
      for (let i = 0; i < M; i++) { const j = (i + 1) % M; idx.push(0, 1 + i, 1 + j); for (let k = 0; k < rings; k++) { const p = 1 + k * M, q = p + M; idx.push(p + i, q + i, q + j, p + i, q + j, p + j); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(shade, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
    })();
    // satin plastic with a fine moulded grain, not a mirror
    const gc = document.createElement('canvas'); gc.width = gc.height = 256; const gx = gc.getContext('2d'), gd = gx.createImageData(256, 256);
    for (let i = 0; i < gd.data.length; i += 4) { gd.data[i] = gd.data[i + 1] = gd.data[i + 2] = 118 + Math.random() * 20; gd.data[i + 3] = 255; } gx.putImageData(gd, 0, 0);
    const grain = new THREE.CanvasTexture(gc); grain.wrapS = grain.wrapT = THREE.RepeatWrapping; grain.anisotropy = 4;
    const VIVID = { W: '#e4e6e9', Y: '#ffc800', R: '#c8000f', O: '#ff6400', G: '#009b3a', B: '#0038c8', '.': '#7d8189' };
    // room light bouncing off satin greys the colours, so put back the saturation it takes away
    const rich = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor.rgb = clamp(mix(vec3(dot(gl_FragColor.rgb, vec3(.2126, .7152, .0722))), gl_FragColor.rgb, 1.22), 0., 1.);'); };
    const mats = Object.fromEntries(Object.entries(VIVID).map(([k, color]) => { const m = new THREE.MeshPhysicalMaterial({ color, vertexColors: true, roughness: .5, specularIntensity: .45, envMapIntensity: .55, bumpMap: grain, bumpScale: .25, clearcoat: .06, clearcoatRoughness: .4, side: THREE.DoubleSide }); if (!'W.'.includes(k)) m.onBeforeCompile = rich; return [k, m]; }));
    const dark = new THREE.MeshStandardMaterial({ color: '#060607', roughness: .9, envMapIntensity: .2 }), core = new THREE.BoxGeometry(.88, .88, .88);
    // the core plus a dark plug across each seam to the next piece, so no light shows through when you look straight along a gap
    const coreAt = (...p) => {
      const parts = [core]; p.forEach((v, i) => { if (v < 1) { const d = [.84, .84, .84], o = [0, 0, 0]; d[i] = .16; o[i] = .47; parts.push(new THREE.BoxGeometry(...d).translate(...o)); } });
      const g = new THREE.BufferGeometry(), flat = parts.map(x => x.toNonIndexed());
      for (const [k, n] of [['position', 3], ['normal', 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(flat.flatMap(x => [...x.attributes[k].array]), n));
      return g;
    };
    const side = [], byPos = new Map(), FACING = { '0,0,1': [0, 0], '0,0,-1': [0, Math.PI], '1,0,0': [0, Math.PI / 2], '-1,0,0': [0, -Math.PI / 2], '0,1,0': [-Math.PI / 2, 0], '0,-1,0': [Math.PI / 2, 0] };
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
      const c = new THREE.Group(); c.position.set(x, y, z); c.userData = [x, y, z]; c.add(new THREE.Mesh(coreAt(x, y, z), dark)); group.add(c); cubies.push(c); byPos.set([x, y, z] + '', c);
    }
    Cube.P.forEach((s, i) => {
      const e = new THREE.Euler(...FACING[s.n + ''], 0), at = new THREE.Vector3(...s.p), dir = (x, y) => Math.round(new THREE.Vector3(x, y, 0).applyEuler(e).dot(at));
      const m = side[i] = new THREE.Mesh(tile(dir(1, 0), dir(0, 1)), mats['.']); m.rotation.copy(e); m.castShadow = m.receiveShadow = true; byPos.get(s.p + '').add(m);
    });
    // the table: a shadow under the cube, drawn first so a turning layer never cuts into it
    const table = new THREE.Scene(), stand = new THREE.Group(), sc = document.createElement('canvas'); sc.width = sc.height = 256; table.add(stand);
    const g2 = sc.getContext('2d'), px = g2.createImageData(256, 256);
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { // darkest at the foot of the cube, softer further out
      const u = Math.abs(x - 127.5) / 127.5 * 4, v = Math.abs(y - 127.5) / 127.5 * 4, d = Math.hypot(Math.max(u - 1.3, 0), Math.max(v - 1.3, 0)), edge = Math.max(0, 1 - d / 2);
      px.data[(y * 256 + x) * 4 + 3] = 255 * edge * edge * (.2 + .5 * Math.exp(-d * 3.2));
    }
    g2.putImageData(px, 0, 0);
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true })); shadow.rotation.x = -Math.PI / 2; shadow.position.y = -1.56; stand.add(shadow);
    const lc = document.createElement('canvas'); lc.width = lc.height = 128; const g3 = lc.getContext('2d'), pool = g3.createRadialGradient(64, 64, 6, 64, 64, 64);
    pool.addColorStop(0, 'rgba(255,255,255,.2)'); pool.addColorStop(.35, 'rgba(255,255,255,.1)'); pool.addColorStop(.6, 'rgba(255,255,255,.02)'); pool.addColorStop(.72, 'rgba(255,255,255,0)'); g3.fillStyle = pool; g3.fillRect(0, 0, 128, 128);
    const lit = new THREE.Mesh(shadow.geometry, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(lc), transparent: true })); lit.rotation.x = -Math.PI / 2; lit.position.y = -1.57; lit.renderOrder = -1; stand.add(lit); // lamplight on a dark table; invisible on white
    let slow = 0, lean = false;
    pace = dt => { // a computer that can't keep up gets a plainer picture instead of jerky turns
      if (lean || document.hidden || dt > 3000 || performance.now() < 3000 || document.body.classList.contains('timing')) return; // loading and the still timer cube say nothing about speed
      slow = Math.max(0, slow + (dt > 34 ? Math.min(dt / 34, 5) : -1)); if (slow < 16) return;
      lean = true; lamp.castShadow = false; gl.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
      for (const m of Object.values(mats)) { m.bumpMap = null; m.clearcoat = 0; m.needsUpdate = true; } gl.setSize(canvas.clientWidth, canvas.clientHeight, false); render();
    };
    paint = () => { st.state.forEach((c, i) => side[i].material = mats[c] || mats['.']); render(); };
    render = () => { group.rotation.set(st.pitch, st.yaw, 0, 'XYZ'); stand.rotation.copy(group.rotation); gl.clear(); gl.render(table, cam); gl.clearDepth(); gl.render(scene, cam); };
    const ro = new ResizeObserver(() => {
      const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
      gl.setSize(w, h, false); cam.aspect = w / h;
      cam.position.set(0, -.12, 12.2 * Math.max(1, 1 / cam.aspect)); cam.updateProjectionMatrix(); render();
    });
    ro.observe(canvas);
    // drag to look from anywhere whenever the cube is still; the view keeps the angle it is left at, and holds it while an algorithm plays
    canvas.addEventListener('pointerdown', e => { if (held) return; drag = [e.clientX, e.clientY, st.yaw, st.pitch]; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', e => { if (!drag) return; st.yaw = drag[2] + (e.clientX - drag[0]) / 110; st.pitch = Math.max(-1.45, Math.min(1.45, drag[3] + (e.clientY - drag[1]) / 110)); render(); });
    for (const ev of ['pointerup', 'pointercancel']) canvas.addEventListener(ev, () => drag = null);
    canvas.addEventListener('dblclick', () => { if (!held) [st.yaw, st.pitch] = st.pose; render(); });
    st.ok = true;
  } catch (e) { canvas.hidden = true; document.getElementById('no3d').hidden = false; }
  /* Where to watch from, picked once per algorithm. Always facing the front, never corner-on:
     OLL from high up, as the whole question is the top; PLL a little lower, as the side colours matter too;
     F2L turned towards the slot being filled; the cross from low down. The view leans to whichever side
     turns more, and squares up when the middle slice does the work. */
  const POSE = { OLL: [.16, 1.02], PLL: [.24, .8], F2L: [.42, .5], Cross: [.26, .36], '': [.3, .52] };
  const aim = (moves = [], kind = '') => {
    const n = l => moves.filter(m => l.includes(m[0])).length, [yaw, pitch] = POSE[kind] || POSE[''];
    st.pose = [(n('Ll') > n('Rr') ? 1 : -1) * (n('M') > n('RrLl') ? .14 : yaw), pitch]; [st.yaw, st.pitch] = st.pose; render();
  };

  const hold = on => { held = on; if (on) drag = null; canvas.style.cursor = on ? 'default' : ''; };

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
    let before = 0;
    const tick = t => { if (before) pace(t - before); before = t; const k = Math.max(0, Math.min(1, (t - t0) / dur)); pivot.rotation[key] = goal * (k * k * (3 - 2 * k)); render(); if (k < 1) st.busy && (st.busy.raf = requestAnimationFrame(tick)); else finish(); };
    st.busy.raf = requestAnimationFrame(tick);
  });
  return {
    set(s) { finish(); st.state = s.slice(); paint(); },
    move(m, ms = 300) { finish(); return run(m, ms); },
    get state() { return st.state; }, aim, finish, hold, get dragging() { return !!drag; }
  };
})(document.getElementById('cube'));

/* Player: a start position and a list of moves, with a place in that list. */
const Player = (() => {
  const $ = id => document.getElementById(id);
  const p = { start: View.state, moves: [], at: 0, playing: 0, hidden: false, loop: false, wait: 0 };
  let shown = null;
  const speed = () => 1050 - +$('speed').value;
  const draw = () => {
    View.hold(!!p.playing);
    const key = p.hidden + p.moves.join(' ');
    if (key !== shown) { shown = key; $('tokens').innerHTML = p.hidden ? '<span class="quiet">Algorithm hidden</span>' : p.moves.map((m, i) => `<button type="button" data-i="${i}" aria-label="Go to move ${i + 1}, ${m}">${m}</button>`).join(''); }
    [...$('tokens').querySelectorAll('[data-i]')].forEach((b, i) => b.className = i < p.at ? 'past' : i === p.at ? 'now' : '');
    $('player').hidden = !p.moves.length;
    $('play').textContent = p.wait ? `Starts in ${p.wait}` : p.playing ? 'Pause' : p.at >= p.moves.length ? 'Replay' : 'Play';
    $('back').disabled = $('first').disabled = p.at === 0; $('next').disabled = p.at >= p.moves.length;
    const now = $('tokens').querySelector('.now') || $('tokens').lastElementChild;
    if (now) $('tokens').scrollTo({ left: now.offsetLeft - $('tokens').clientWidth / 2 + now.offsetWidth / 2, behavior: 'smooth' });
    p.onmove?.(p);
  };
  let clock;
  const stop = () => { p.playing = 0; p.wait = 0; clearInterval(clock); };
  const go = i => { stop(); p.at = i; View.set(Cube.apply(p.start, p.moves.slice(0, i))); draw(); };
  const step = d => {
    stop();
    if (d > 0 && p.at < p.moves.length) { const m = p.moves[p.at++]; draw(); return View.move(m, Math.min(speed(), 420)); }
    if (d < 0 && p.at > 0) { const m = p.moves[--p.at]; draw(); return View.move(Cube.inv1(m), Math.min(speed(), 420)); }
  };
  const play = async () => {
    if (p.playing) { stop(); return draw(); }
    stop();
    if (p.at >= p.moves.length) { View.set(p.start); p.at = 0; }
    const run = p.playing = Math.random() || 1; draw();
    const rest = ms => new Promise(r => setTimeout(r, ms));
    while (p.playing === run) {
      while (p.playing === run && p.at < p.moves.length) { const m = p.moves[p.at++]; draw(); await View.move(m, speed() * .92); await rest(speed() * .08); }
      if (p.playing !== run || !p.loop) break;
      await rest(1600); if (p.playing !== run) break; // show the result, then start over
      const c = $('cube').style; c.opacity = 0; await rest(260); // fade over the jump back
      if (p.playing === run) { p.at = 0; View.set(p.start); draw(); }
      c.opacity = ''; await rest(2500);
    }
    if (p.playing === run) { stop(); draw(); }
  };
  const load = ({ start, moves, at = 0, auto = false, loop = false, hidden = false, kind = null }) => {
    stop(); Object.assign(p, { start, moves, at, hidden, loop });
    if (kind !== null) View.aim(moves, kind);
    View.set(Cube.apply(start, moves.slice(0, at)));
    if (auto && !loop) play(); // moves the person typed or asked for
    else if (auto && !matchMedia('(prefers-reduced-motion: reduce)').matches) { // hold still on the case first, so it can be read
      p.wait = 3; clock = setInterval(() => { if (View.dragging) return; if (--p.wait > 0) draw(); else play(); }, 1000);
    }
    draw();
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
