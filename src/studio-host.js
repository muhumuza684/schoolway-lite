'use strict';
/* Studio host. The app owns the data. The Studio gets a read-only copy and hands back designs only (db.studio). */
window.StudioHost = { boot() {
  const i = MENU.findIndex((m) => m[0] === 'ds');
  if (i >= 0) MENU[i][1] = 'Report card look';
  MENU.splice(i + 1, 0, ['studio', 'Studio', 'award']);
  G.studio = G.rd; LITE.push('studio');
  // The Studio is the only place for documents. Pages that repeated it leave the menu; old shortcuts open the Studio.
  const MOVED = { rc: 'Report card', def: 'Fees defaulters', lst: 'Class list', perf: 'Results sheet', rd: null, ds: null };
  for (let n = MENU.length - 1; n >= 0; n--) if (Object.prototype.hasOwnProperty.call(MOVED, MENU[n][0])) MENU.splice(n, 1);
  Object.keys(MOVED).forEach((id) => { P[id] = () => { ui.studioOpen = MOVED[id] ? { doc: MOVED[id] } : null; ui.cur = 'studio'; return P.studio(); }; });
  document.addEventListener('click', (e) => { if (e.target.closest('[data-n="studio"]')) ui.studioOpen = null; }, true);
  const banner = '<a data-n="studio" role="link" tabindex="0" class="studio-banner"><b>🎨 Studio</b><span>Report cards, class lists, marksheets, defaulters, certificates, ID cards and more. Design and print them all here.</span><em>Open Studio →</em></a>';
  const home = P.ov; P.ov = () => (lv('studio') ? banner : '') + home();
  document.head.insertAdjacentHTML('beforeend', '<style>.side a[data-n="studio"],.side a[data-n="studio"].on{background:linear-gradient(120deg,#4f46e5,#9333ea,#db2777);color:#fff;font-weight:800;box-shadow:0 6px 16px #6d28d944;margin:4px 0}.studio-banner{display:block;cursor:pointer;color:#fff;border-radius:22px;padding:24px;margin-bottom:18px;background:linear-gradient(120deg,#4f46e5,#9333ea,#ec4899);box-shadow:0 12px 30px #6d28d944}.studio-banner b{display:block;font-size:28px}.studio-banner span{display:block;margin:4px 0 14px}.studio-banner em{font-style:normal;font-weight:800;background:#fff;color:#6d28d9;border-radius:99px;padding:8px 18px;display:inline-block}</style>');
  P.studio = () => db.stu.length
    ? '<iframe id="studio-frame" title="Studio" src="studio/studio.html" style="width:100%;height:calc(100vh - 110px);min-height:600px;border:0;border-radius:16px"></iframe>'
    : hd('Studio', 'Register at least one learner first. The Studio designs documents from your real records.');

  function snapshot() {
    const names = {}; (db.subs || []).forEach((s) => { names[s.id] = s.name; });
    const subjects = (db.subs || []).filter((s) => !s.arch).map((s) => s.name);
    const csub = {}; C.forEach((c) => { const ids = (db.csub || {})[c]; if (ids) csub[c] = ids.map((id) => names[id]).filter(Boolean); });
    const extra = db.extra || {}, remarks = db.remarks || {};
    const more = (s) => Object.assign({}, extra[s.id], remarks[db.term.n + '|' + db.term.y + '|' + s.id]);
    const learners = db.stu.map((s) => Object.assign({
      id: s.id, name: s.name, cls: s.cls, stream: s.st || '', sex: '', house: '', dob: '', lin: s.lin || '',
      board: /board/i.test(s.type || '') ? 'Boarding' : 'Day', parent: s.pn || '', ph: s.par || '',
      due: due(s), opening: bfs(s), paid: paid(s),
      pays: PAY().filter((p) => p.stu === s.name).map((p) => ({ no: p.rc, date: p.d, amt: +p.amt, how: p.m || '' }))
    }, more(s)));
    const marks = {};
    db.stu.forEach((s) => subjects.forEach((x) => { const v = subj(s, x); if (v != null) marks[s.id + x + 'Mark'] = v; }));
    return {
      school: { name: db.prof.name, addr: db.prof.addr || '', tel: db.prof.tel || '' },
      next: T1.nextBegins() || '', term: db.term.n, year: db.term.y, classes: C.slice(), subjects, csub, learners, marks,
      ple: db.ple.map((r) => [String(r[0]), r[1]]), cbc: db.cbc.map((r) => [r[0], r[1]]), div: db.div.slice(0, 4).map((r) => r[2])
    };
  }

  addEventListener('message', (e) => {
    const f = document.getElementById('studio-frame');
    if (!f || e.source !== f.contentWindow || !e.data) return;
    if (e.data.sw === 'ready') f.contentWindow.postMessage({ sw: 'data', data: snapshot(), design: db.studio || '', open: ui.studioOpen || null }, '*');
    if (e.data.sw === 'save' && typeof e.data.design === 'string' && e.data.design.length < 8e6 && lv('studio') === 2) db.studio = e.data.design;
  });
} };
