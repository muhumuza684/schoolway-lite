'use strict';
/* Runs inside the Studio when it is part of the app. */
if (window.parent !== window) (() => {
  canSave = false; // no pupil records in browser storage
  const HIDE = ['Learners', 'Term marksheets', 'Forms and entry', 'Tracker', 'Subjects', 'Settings', 'Online and history'];
  let ready = false, last = '';
  const design = () => J({ K, D, cols, blocks, tpls, saved, ly: SET.ly, design: SET.design, rc: SET.rc, words: SET.words, bdg: SET.bdg, colst: SET.colst, footer: SET.footer, flag: SET.flag, pal: SET.pal });
  saveAll = () => { if (!ready) return; const d = design(); if (d !== last) { last = d; parent.postMessage({ sw: 'save', design: d }, '*'); } };
  HIDE.forEach((t) => delete NAV[t]);
  HOME.forEach((g) => { g[1] = g[1].filter((x) => !HIDE.includes(x[3])); });
  for (let n = IDX.length - 1; n >= 0; n--) if (HIDE.includes(IDX[n].t)) IDX.splice(n, 1);

  for (let n = HOME.length - 1; n >= 0; n--) if (!HOME[n][1].length) HOME.splice(n, 1);
  // School name, address and phone are set once, in the app's School Profile.
  const kit = T['School kit'];
  T['School kit'] = () => { const [a, v] = kit(); const box = document.createElement('div'); box.innerHTML = a;
    box.querySelectorAll('[data-s="K.name"],[data-s="K.addr"],[data-s="K.tel"]').forEach((i) => i.closest('label').remove()); return [box.innerHTML, v]; };

  addEventListener('message', (e) => {
    if (e.source !== parent || !e.data || e.data.sw !== 'data') return;
    const x = e.data.data;
    SET.sample = false; SET.next = SET.ends = ''; // never print sample dates
    const t = DOCS.indexOf('Timetable'); if (t >= 0) DOCS.splice(t, 1); // the app has no timetable to read
    SET.next = x.next; SET.term = x.term; SET.year = x.year; SET.csub = x.csub; SET.grades = x.ple; SET.g.olv = x.cbc; SET.div = x.div; SET.staff = [];
    subs = x.subjects; CLS.splice(0, CLS.length, ...x.classes);
    ALL.splice(0, ALL.length, ...x.learners);
    for (const k in marks) delete marks[k]; Object.assign(marks, x.marks);
    EX.splice(0, EX.length, 'Mark'); D.Mark = true; D.exam = 'Mark';
    if (e.data.design) try {
      let o = JSON.parse(e.data.design);
      Object.assign(K, o.K); Object.assign(D, o.D); Object.assign(cols, o.cols); blocks = o.blocks; saved = o.saved; tpls.splice(0, tpls.length, ...o.tpls);
      ['ly', 'design', 'rc', 'words', 'bdg', 'colst', 'footer', 'flag', 'pal'].forEach((k) => { if (o[k] !== undefined) SET[k] = o[k]; });
    } catch (err) { say('Saved designs could not be read'); }
    Object.assign(K, x.school); D.Mark = true; D.past = '';
    D.cls = ALL.some((a) => a.cls === D.cls) ? D.cls : ALL[0].cls; D.stream = '';
    if (SET.rc) SET.rc = SET.rc.filter((c) => !['BOT', 'MID', 'EOT'].includes(c.k));
    const rc = rcols(); for (let n = rc.length - 1; n >= 0; n--) if (['BOT', 'MID', 'EOT'].includes(rc[n].k)) rc.splice(n, 1);
    if (!rc.some((c) => c.k === 'Mark')) rc.splice(1, 0, { k: 'Mark', l: 'Mark', on: true });
    if (!e.data.design) rc.forEach((c) => { if (c.k === 'avg') c.on = false; }); // one final mark, so no separate average
    tab = 'Home';
    const open = e.data.open;
    if (open) { tab = 'Documents'; D.doc = open.doc; }
    draw(); ready = true; last = design();
  });
  setInterval(saveAll, 1500);
  parent.postMessage({ sw: 'ready' }, '*');
})();
