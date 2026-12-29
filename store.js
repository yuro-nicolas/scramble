/* Saved data. This browser keeps a copy; signed-in people also get theirs synced between devices. */
const Store = (() => {
  const get = (k, d) => { try { return JSON.parse(localStorage.getItem('cfop.' + k)) ?? d; } catch { return d; } };
  const put = (k, v) => { try { localStorage.setItem('cfop.' + k, JSON.stringify(v)); } catch { /* private window */ } };
  let device = get('device'); if (!device) put('device', device = Math.random().toString(36).slice(2, 8));
  // Every synced document lives in one map: path -> {data, dirty}. dirty counts edits not yet saved to the account.
  const docs = get('docs', {}), subs = new Set();
  let base = null, db = null;
  const tell = path => subs.forEach(f => f(path));
  const keep = () => put('docs', docs);
  const busy = new Set();
  const push = async path => {
    if (!db || busy.has(path)) return; busy.add(path);
    let fails = 0;
    while (docs[path]?.dirty && fails < 3) {
      const n = docs[path].dirty;
      try { await db.doc(base + path).set(docs[path].data); if (docs[path].dirty === n) docs[path].dirty = 0; keep(); }
      catch (e) { fails++; if (['invalid_argument', 'revoked', 'not_granted', 'quota_exceeded'].includes(e?.code)) break; await new Promise(r => setTimeout(r, 1500 * fails)); }
    }
    busy.delete(path);
  };
  const save = (path, data) => { docs[path] = { data, dirty: (docs[path]?.dirty || 0) + 1 }; keep(); tell(path); push(path); };
  const take = (path, snap) => { if (!snap.exists || docs[path]?.dirty || snap.metadata.hasPendingWrites) return; const data = snap.data(); if (JSON.stringify(docs[path]?.data) === JSON.stringify(data)) return; docs[path] = { data, dirty: 0 }; keep(); tell(path); };
  const linked = (async () => {
    if (!window.claude?.use) return false;
    const [d, user] = await Promise.all([claude.use('db'), claude.use('user')]), id = d && user && await user.id();
    if (!id) return false;
    db = d; base = `data/users/${id}/`;
    db.collection(base.slice(0, -1)).onSnapshot(s => s.docs.forEach(x => take(x.id, x)), () => { db = null; });
    // solves sit one level down, 100 to a document
    db.collection(base + 'lists/solves').onSnapshot(s => s.docs.forEach(x => take('lists/solves/' + x.id, x)), () => {});
    for (const p in docs) if (docs[p].dirty) push(p);
    return true;
  })().catch(() => false);
  return { get, put, save, device, linked, read: (p, d) => docs[p]?.data ?? d, paths: pre => Object.keys(docs).filter(p => p.startsWith(pre)), on: f => subs.add(f) };
})();
