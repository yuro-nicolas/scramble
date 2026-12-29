/* Tabs, keyboard and small helpers. */
var App = (() => {
  const $ = id => document.getElementById(id), TABS = { learn: () => Learn, moves: () => Moves, timer: () => Timer, scan: () => Scan };
  let tab = '', bye;
  const route = () => {
    const next = TABS[location.hash.slice(1)] ? location.hash.slice(1) : 'learn'; if (next === tab) return;
    if (tab) TABS[tab]().leave?.(); tab = next; document.body.classList.remove('shrink'); document.body.classList.toggle('timing', tab === 'timer'); // the cube keeps still so nothing competes with the clock
   
    for (const t in TABS) $(t).hidden = t !== tab;
    document.querySelectorAll('nav a').forEach(a => a.hash === '#' + tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    $('panel').scrollTop = 0; TABS[tab]().enter();
  };
  const typing = e => /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) && !/range|checkbox/.test(e.target.type);
  addEventListener('keydown', e => {
    if (tab === 'timer' && !typing(e) && Timer.key(e, true)) return;
    if (typing(e) || e.target.type === 'range') return;
    if (tab === 'moves' && !e.repeat && Moves.press(e)) return e.preventDefault();
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); Player.step(1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); Player.step(-1); }
  });
  addEventListener('keyup', e => { if (tab === 'timer' && !typing(e)) Timer.key(e, false); });
  addEventListener('hashchange', route);
  const toast = (text, label, act) => {
    const t = $('toast'); t.textContent = text + ' ';
    if (label) { const b = document.createElement('button'); b.type = 'button'; b.className = 'main'; b.textContent = label; b.onclick = () => { act(); t.hidden = true; }; t.append(b); }
    t.hidden = false; clearTimeout(bye); bye = setTimeout(() => t.hidden = true, label ? 7000 : 3000);
  };
  /* dark mode: follows the viewer or the system until the button is used */
  const root = document.documentElement, night = matchMedia('(prefers-color-scheme: dark)');
  const dark = () => (root.dataset.mode || root.dataset.theme || (night.matches ? 'dark' : 'light')) === 'dark';
  const sign = () => { const d = dark(); $('mode').setAttribute('aria-label', d ? 'Switch to light mode' : 'Switch to dark mode'); $('mode').title = d ? 'Light mode' : 'Dark mode';
    $('mode').innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d ? '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>' : '<path d="M20 14.2A8.2 8.2 0 0 1 9.8 4a8.2 8.2 0 1 0 10.2 10.2Z"/>'}</svg>`; };
  $('mode').onclick = () => { root.dataset.mode = dark() ? 'light' : 'dark'; Store.put('mode', root.dataset.mode); sign(); };
  night.addEventListener('change', sign); const themed = new MutationObserver(sign); themed.observe(root, { attributes: true, attributeFilter: ['data-theme'] }); sign();
  return {
    get tab() { return tab; }, toast, start() { Learn.draw(); route(); setTimeout(Solver.warm, 400); },
    title(t, h) { $('title').textContent = t; $('hint').textContent = h; },
    async copy(text, ok) { try { await navigator.clipboard.writeText(text); toast(ok); } catch { toast('Copying is blocked here.'); } }
  };
})();
App.start();
