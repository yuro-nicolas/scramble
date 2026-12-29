const Scan = (() => {
  const $ = id => document.getElementById(id);
  const NAME = { W: 'white', Y: 'yellow', R: 'red', O: 'orange', G: 'green', B: 'blue' }, ORDER = Read.ORDER;
  const HOW = ['Hold the cube with yellow on top and green facing the camera.', 'Keep yellow on top. Turn the cube so its right side, orange, faces the camera.', 'Keep yellow on top. Turn it the same way again, to blue.', 'Keep yellow on top. Turn it once more, to red.',
    'Go back to green in front, then tip the top towards the camera so green is at the bottom of the picture.', 'Go back to green in front, then tip the bottom towards the camera so green is at the top of the picture.'];
  const real = new Set(); let sides = 0;
  let step = 0, faces = {}, shots = {}, mode = '', stream = null, facing = 'environment', timer = 0, img = null, pan = [0, 0], held = [], cube = null, brush = 'Y', plan = null, active = 0, last = null;
  const eye = $('eye'), ctx = eye.getContext('2d', { willReadFrequently: true }), video = document.createElement('video'); video.muted = true; video.playsInline = true;
  $('grid').innerHTML = '<i></i>'.repeat(9);
  const only = id => { for (const v of ['scanstart', 'capture', 'review', 'guide']) $(v).hidden = v !== id; document.body.classList.toggle('shrink', id === 'capture' || id === 'review' || id === 'scanstart'); $('panel').scrollTop = 0; };

  /* --- reading a side --- */
  const paintEye = () => {
    const src = mode === 'cam' ? video : img, w = src && (src.videoWidth || src.width), h = src && (src.videoHeight || src.height);
    if (!w) return false;
    const z = mode === 'photo' ? +$('zoom').value : 1, side = Math.min(w, h) / z;
    const lim = d => Math.max(-(d - side) / 2, Math.min((d - side) / 2, 0));
    if (mode === 'photo') { pan[0] = Math.max(-(w - side) / 2, Math.min((w - side) / 2, pan[0])); pan[1] = Math.max(-(h - side) / 2, Math.min((h - side) / 2, pan[1])); }
    const [px, py] = mode === 'photo' ? pan : [lim(w), lim(h)];
    ctx.drawImage(src, (w - side) / 2 + px, (h - side) / 2 + py, side, side, 0, 0, 480, 480); return true;
  };
  const sample = () => { // nine median colours, and how even each patch is
    const cell = 480 * .72 / 3, o = 480 * .14, s = Math.round(cell * .42);
    return [...Array(9)].map((_, i) => {
      const d = ctx.getImageData(Math.round(o + (i % 3 + .5) * cell - s / 2), Math.round(o + ((i / 3 | 0) + .5) * cell - s / 2), s, s).data, ch = [[], [], []];
      for (let k = 0; k < d.length; k += 16) for (let c = 0; c < 3; c++) ch[c].push(d[k + c]);
      ch.forEach(a => a.sort((x, y) => x - y)); const q = (a, p) => a[a.length * p | 0];
      return { rgb: ch.map(a => q(a, .5)), even: Math.max(...ch.map(a => q(a, .85) - q(a, .15))) < 42 };
    });
  };
  const look = () => {
    if (!paintEye()) return null;
    const s = sample(); [...$('grid').children].forEach((g, i) => g.style.setProperty('--c', HEX[Read.rough(s[i].rgb)] || 'transparent')); return s;
  };
  const tick = () => { // captures on its own once the right centre has been held still
    if (mode !== 'cam') return; timer = setTimeout(tick, 110);
    const s = look(); if (!s || step > 5) return;
    const seen = s.map(x => Read.rough(x.rgb)), good = s.every(x => x.even) && seen.every(Boolean) && seen[4] === ORDER[step].colour;
    const still = held.length && s.every((x, i) => x.rgb.every((v, k) => Math.abs(v - held[0][i].rgb[k]) < 22));
    held = good ? (still ? [...held, s] : [s]) : [];
    $('eyehint').textContent = good ? 'Hold still.' : seen[4] && seen[4] !== ORDER[step].colour ? `The centre looks ${NAME[seen[4]]}. This side should have a ${ORDER[step].side} centre.` : 'Fill the grid with one side of the cube. It captures by itself, or press Capture side.';
    if (held.length >= 8) snap();
  };
  const snap = () => {
    const s = look(); if (!s) { $('eyehint').textContent = mode === 'cam' ? 'The camera is still starting.' : 'Choose a photo first.'; return; }
    const f = ORDER[step].face; delete shots[f]; real.add(f); sides = real.size; faces[f] = s.map(x => x.rgb); held = [];
    const c = document.createElement('canvas'); c.width = c.height = 300; c.getContext('2d').drawImage(eye, 48, 48, 384, 384, 0, 0, 300, 300); c.toBlob(b => { if (b) shots[f] = b; offer(); }, 'image/jpeg', .85);
    $('finder').classList.add('got'); setTimeout(() => $('finder').classList.remove('got'), 350);
    const left = ORDER.findIndex(o => !faces[o.face]); if (left < 0) return finish(); step = left; img = null; ask();
  };
  const ask = () => {
    const o = ORDER[step];
    $('want').textContent = `Side ${step + 1} of 6: ${o.side} centre`; $('how').textContent = HOW[step];
    $('skipd').hidden = o.face !== 'D'; $('pick').hidden = $('zoombox').hidden = mode !== 'photo'; $('flip').hidden = mode !== 'cam';
    $('finder').classList.toggle('adjust', mode === 'photo'); if (mode !== 'cam') $('finder').classList.remove('mirror');
    if (mode === 'photo' && !img) { ctx.fillStyle = '#1c1e22'; ctx.fillRect(0, 0, 480, 480); [...$('grid').children].forEach(g => g.style.removeProperty('--c')); $('eyehint').textContent = `Choose a photo of the ${o.side} side, then drag and zoom until the stickers fit the grid.`; }
    $('snap').textContent = mode === 'photo' ? 'Use this side' : 'Capture side'; $('snap').classList.toggle('main', mode === 'cam' || !!img); $('pick').classList.toggle('main', !img);
    $('strip').innerHTML = ORDER.map((o, i) => `<button type="button" data-step="${i}" class="${i === step ? 'now' : ''}" aria-label="${faces[o.face] ? 'Redo' : 'Go to'} the ${o.side} side"><span class="mini">${[...Array(9)].map((_, k) => `<i style="${faces[o.face] ? `--c:rgb(${faces[o.face][k].join()})` : k === 4 ? `--c:${HEX[o.colour]}` : ''}"></i>`).join('')}</span></button>`).join('');
  };
  const stop = () => { clearTimeout(timer); stream?.getTracks().forEach(t => t.stop()); stream = null; if (mode === 'cam') mode = ''; };
  const begin = async m => {
    $('camerr').textContent = ''; faces = {}; shots = {}; real.clear(); sides = 0; step = 0; img = null;
    if (m === 'cam' && !await openCam()) return;
    mode = m; only('capture'); ask(); if (m === 'cam') tick();
  };
  const openCam = async () => {
    stream?.getTracks().forEach(t => t.stop());
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw 0;
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false });
      video.srcObject = stream; await video.play(); const f = stream.getVideoTracks()[0].getSettings().facingMode;
      $('finder').classList.toggle('mirror', f ? f === 'user' : !matchMedia('(pointer:coarse)').matches); return true;
    } catch (e) {
      $('camerr').textContent = e?.name === 'NotFoundError' ? 'No camera was found on this device. Use photos, your phone, or enter the colours by hand.' : 'The live camera is blocked here. If you were just asked to allow it, press the button again. Otherwise use photos: they work the same way.';
      only('scanstart'); return false;
    }
  };
  const finish = () => {
    if (mode === 'cam') stop();
    const r = Read.cube(faces); cube = r.state;
    review(r.problem ? '' : r.others ? 'More than one cube fits this scan. Compare it with yours.' : r.turned ? `I turned ${r.turned} ${r.turned === 1 ? 'side' : 'sides'} to make the pieces fit. Compare it with your cube.` : r.fixed ? 'Two similar colours were hard to tell apart. Compare red and orange with your cube.' : '');
  };

  /* --- checking the colours --- */
  const PLACE = { U: '1/2', L: '2/1', F: '2/2', R: '2/3', B: '2/4', D: '3/2' };
  // sides counts what was photographed: the offer waits until every picture is ready
  const offer = () => { $('askphotos').hidden = !(canSee && cube && sides > 0 && Object.keys(shots).length === sides && Cube.problem(cube)); };
  const review = (note = '') => {
    only('review'); const bad = Cube.problem(cube);
    $('net').innerHTML = [...Cube.FACES].map((f, k) => `<div class="f" style="grid-area:${PLACE[f]}">${cube.slice(k * 9, k * 9 + 9).map((c, i) => `<button type="button" data-i="${k * 9 + i}" ${i === 4 ? 'disabled' : ''} style="--c:${HEX[c] || HEX['.']}" aria-label="Sticker ${i + 1} of the ${NAME[cube[k * 9 + 4]]} side, ${NAME[c] || 'empty'}"></button>`).join('')}</div>`).join('');
    const n = c => cube.filter(x => x === c).length;
    $('palette').innerHTML = [...'YWROGB'].map(c => `<button type="button" data-c="${c}" aria-pressed="${c === brush}" aria-label="${NAME[c]}, ${n(c)} of 9"><i style="--c:${HEX[c]}"></i>${n(c)}/9</button>`).join('');
    $('verdict').textContent = bad ? `${bad} Pick a colour below, then press the stickers that are wrong.` : note || 'These colours make a real cube. If they match yours, continue.';
    $('accept').disabled = !!bad;
    offer();
    App.title('Your cube', 'Yellow on top, green in front. Drag to compare.'); Player.load({ start: cube.map(c => c || '.'), moves: [] });
  };
  $('net').onclick = e => { const i = e.target.dataset.i; if (i === undefined) return; cube = cube.slice(); cube[i] = brush; review(); $('net').querySelector(`[data-i="${i}"]`).focus({ preventScroll: true }); };
  $('palette').onclick = e => { const b = e.target.closest('[data-c]'); if (b) { brush = b.dataset.c; review(); } };

  /* --- the guide --- */
  const open = (state, bottom = 'W') => {
    if (Cube.problem(state)) return;
    last = state; Store.put('lastcube', { state: state.join(''), bottom });
    const h = Solver.bestHold(state, bottom); plan = Solver.solve(h.state); plan.hold = h; active = 0;
    if (App.tab !== 'scan') { location.hash = 'scan'; }
    guide();
  };
  const guide = () => {
    only('guide'); const s = plan.start, st = plan.steps, hold = `Hold it with ${NAME[plan.hold.state[31]]} at the bottom and ${NAME[plan.hold.state[22]]} in front.`, a = st[0]?.a;
    const total = st.reduce((n, x) => n + x.moves.filter(m => !'xyz'.includes(m[0])).length, 0);
    const head = { solved: 'This cube is solved', cross: 'Scrambled: start with the cross', F2L: s.pairs ? `Cross done, ${s.pairs} of 4 pairs in` : 'Cross done, pairs next', OLL: a ? `This is ${a.id}${a.name ? ', ' + a.name : ''}` : '', PLL: a ? `This is the ${a.no} perm` : 'One turn from solved' }[s.stage];
    $('found').textContent = head;
    $('foundtext').textContent = s.stage === 'solved' ? 'Scramble it and scan again, or practise a case in Learn.' : `${hold} ${st.length === 1 ? 'One step' : st.length + ' steps'}, ${total} moves to finish.`;
    $('steps').innerHTML = st.map((x, i) => `<li><button type="button" data-step="${i}" class="${x.a ? '' : 'plain'}">${x.a ? Cases.svg(x.a) : ''}<span><b>${x.title}</b> <em>${x.stage === 'F2L' ? 'F2L' : ''}</em><span class="m">${x.moves.join(' ') || 'Already done'}</span><span>${x.note}</span></span></button></li>`).join('');
    if (st.length) pickStep(0); else { App.title('Solved', ''); Player.load({ start: plan.hold.state, moves: [] }); }
    $('ask').hidden = !sampler || !st.length;
  };
  const pickStep = i => {
    active = i; const x = plan.steps[i]; [...$('steps').querySelectorAll('button')].forEach((b, k) => k === i ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'));
    App.title(x.title, i ? x.note : `Hold it with ${NAME[plan.hold.state[31]]} at the bottom and ${NAME[plan.hold.state[22]]} in front.`);
    Player.load({ start: x.from, moves: x.moves, auto: true, loop: true, kind: 'OLL PLL'.includes(x.stage) ? 'top' : 'side' }); $('answer').textContent = '';
  };
  $('steps').onclick = e => { const b = e.target.closest('[data-step]'); if (b) pickStep(+b.dataset.step); };

  /* --- Claude: answers questions, and reads the photos when the colours don't add up --- */
  let sampler = null, canSee = false, asking = null;
  (async () => { try { sampler = window.claude?.use ? await claude.use('sample') : null; canSee = !!(sampler && (await sampler.limits()).images); if (plan && !$('guide').hidden) $('ask').hidden = !plan.steps.length; } catch { /* the page works without it */ } })();
  const failed = e => e?.code === 'rate_limited' ? 'Claude is busy. Try again in a minute.' : e?.code === 'not_granted' ? 'Claude is not allowed on this page. The steps still work.' : 'Claude did not answer. Try again.';
  $('ask').onsubmit = async e => {
    e.preventDefault(); const q = $('question').value.trim(); if (!q || !sampler) return;
    asking?.abort(); const ac = asking = new AbortController(), x = plan.steps[active], out = $('answer'); out.textContent = 'Thinking.';
    try {
      const r = await sampler(`You are a friendly speedcubing coach on a CFOP trainer page. Answer in under 120 words of plain text, no markdown. The algorithms below were computed and checked by the page: explain them, do not replace them or invent other algorithms.
Whole plan: ${plan.steps.map((s, i) => `${i + 1}. ${s.title}: ${s.moves.join(' ')}`).join('; ')}
The learner is on step ${active + 1}: ${x.title}. Note: ${x.note} They have played ${Player.p.at} of ${x.moves.length} moves of it.
Cube before this step, faces U R F D L B, each read left to right and top to bottom, colours by letter: ${x.from.join('').match(/.{9}/g).join(' ')}
Question: ${q}`, { signal: ac.signal, cache: false, onText: ({ text }) => { if (asking === ac) out.textContent = text; } });
      if (asking === ac) out.textContent = r.text;
    } catch (x) { if (asking === ac && !ac.signal.aborted) out.textContent = failed(x); }
  };
  $('askphotos').onclick = async () => {
    const list = ORDER.filter(o => shots[o.face]), b = $('askphotos'); b.disabled = true; $('verdict').textContent = 'Claude is reading the photos.';
    try {
      const r = await sampler.json(`These ${list.length} photos each show one side of the same 3x3 Rubik's cube, cropped to its nine stickers. In order, their centre stickers are: ${list.map(o => o.side).join(', ')}. Read every sticker left to right, top to bottom. Red and orange are easy to confuse, so compare them across photos. Each colour appears nine times on the whole cube. Reply with only JSON: {"sides":["GWRYGBOOW", ...]}, one nine-letter string per photo in the same order, using W, Y, R, O, G, B.`, { images: list.map(o => shots[o.face]), modelTier: 'complex', cache: false });
      const s = cube.slice(); list.forEach((o, k) => { const t = String(r?.sides?.[k] || '').toUpperCase(); if (!/^[WYROGB]{9}$/.test(t)) throw 0; [...t].forEach((c, i) => { if (i !== 4) s[Cube.FACES.indexOf(o.face) * 9 + i] = c; }); });
      const z = Read.settle(s); cube = z ? z.state : s; review(z ? 'Claude read the photos and the colours now make a real cube. Compare it with yours.' : '');
    } catch (e) { $('verdict').textContent = failed(e) + ' You can also fix the stickers by hand.'; }
    b.disabled = false;
  };

  /* --- phone and computer --- */
  const born = Date.now(); let seen = Store.read('scan')?.at || 0;
  Store.on(p => { if (p !== 'scan') return; const d = Store.read('scan'); if (d.from === Store.device || d.at <= seen || d.at < born - 6e5 || Timer.running) { return; } seen = d.at; const s = [...String(d.state)]; if (s.length === 54 && !Cube.problem(s)) { stop(); open(s); App.toast('Cube received from your other device.'); } });
  $('link').textContent = LINK; $('link').href = LINK; $('qr').innerHTML = QR;
  $('copylink').onclick = () => App.copy(LINK, 'Link copied.');
  Store.linked.then(ok => { if (!ok) $('phonetext').textContent = 'Open this link on your phone to scan there. To have the cube appear here too, sign in to the same Claude account on both devices.'; });

  const begins = () => { App.title('Your cube', 'Scan it, or use photos.'); Player.load({ start: Cases.START, moves: [] }); };
  if (matchMedia('(pointer:coarse)').matches) { $('phone').hidden = true; $('sync').hidden = false; }
  if (!LINK) $('phone').hidden = true; // no address set in link.js
  $('cam').onclick = () => begin('cam'); $('photo').onclick = () => begin('photo');
  $('paint').onclick = () => { shots = {}; real.clear(); sides = 0; cube = Cases.START.map((c, i) => i % 9 === 4 ? c : ''); review(); };
  $('snap').onclick = snap; $('pick').onclick = () => $('file').click(); $('quit').onclick = $('again').onclick = $('rescan').onclick = () => { stop(); mode = ''; only('scanstart'); begins(); };
  $('flip').onclick = async () => { facing = facing === 'user' ? 'environment' : 'user'; clearTimeout(timer); if (await openCam()) tick(); };
  $('skipd').onclick = () => { const w = [225, 225, 225]; faces.D = Array(9).fill(w); real.delete('D'); delete shots.D; sides = real.size; const left = ORDER.findIndex(o => !faces[o.face]); if (left < 0) finish(); else { step = left; ask(); } };
  $('strip').onclick = e => { const b = e.target.closest('[data-step]'); if (b) { step = +b.dataset.step; held = []; img = null; ask(); } };
  $('file').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { img = await createImageBitmap(f); pan = [0, 0]; $('zoom').value = 1; ask(); look(); $('eyehint').textContent = 'Drag and zoom until each sticker fills its square.'; } catch { $('eyehint').textContent = 'That file could not be opened as a picture. Choose a JPEG or PNG.'; } };
  $('zoom').oninput = () => look();
  let drag = null;
  $('finder').addEventListener('pointerdown', e => { if (mode === 'photo' && img) { drag = [e.clientX, e.clientY, ...pan]; $('finder').setPointerCapture(e.pointerId); } });
  $('finder').addEventListener('pointermove', e => { if (!drag) return; const k = Math.min(img.width, img.height) / +$('zoom').value / $('finder').clientWidth; pan = [drag[2] - (e.clientX - drag[0]) * k, drag[3] - (e.clientY - drag[1]) * k]; look(); });
  for (const ev of ['pointerup', 'pointercancel']) $('finder').addEventListener(ev, () => drag = null);
  $('accept').onclick = () => { const s = cube; Store.save('scan', { state: s.join(''), at: Date.now(), from: Store.device }); open(s); };
  $('editcube').onclick = () => { cube = last.slice(); review(); };
  return {
    open, leave: stop,
    enter() {
      if (plan) return guide();
      const l = Store.get('lastcube'); if (l && l.state?.length === 54 && !Cube.problem([...l.state])) return open([...l.state], l.bottom);
      only('scanstart'); begins();
    }
  };
})();
