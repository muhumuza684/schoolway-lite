'use strict';
/* Runs inside the Studio when it is part of the app. */
if (window.parent !== window) (() => {
  canSave = false; // no pupil records in browser storage
  const HIDE = ['Learners', 'Term marksheets', 'Forms and entry', 'Tracker', 'Subjects', 'Settings', 'Online and history'];
  let ready = false, last = '';
  // Marks are fetched one class at a time, when that class is first shown.
  let lazy = false; try { lazy = typeof window.parent.SW_classMarks === 'function'; } catch (err) { lazy = false; }
  const loaded = new Set();
  const need = (cls) => {
    if (!lazy || !ready || loaded.has(cls)) return false;
    Object.assign(marks, window.parent.SW_classMarks(cls)); loaded.add(cls); return true;
  };
  const draw0 = draw;
  draw = function () { need(D.cls); draw0.apply(this, arguments); if (need(D.cls)) draw0.apply(this, arguments); };

  // Big classes are printed 50 learners at a time.
  const BATCH = 50, PER_LEARNER = ['Report card', 'Fee receipt', 'Clearance slip', 'Certificate', 'ID card', 'Admission letter', 'Transcript'];
  let busy = false;
  async function batch(ids, from) {
    const part = ids.slice(from, from + BATCH), keep = D.stu, html = [];
    for (let i = 0; i < part.length; i += 10) {
      part.slice(i, i + 10).forEach((id) => { D.stu = id; html.push(page()); }); D.stu = keep;
      say('Preparing ' + (from + Math.min(i + 10, part.length)) + ' of ' + ids.length);
      await new Promise((r) => setTimeout(r));
    }
    $('#v').innerHTML = html.join(''); document.body.classList.add('preview'); decorate();
    addEventListener('afterprint', () => {
      draw(); const next = from + part.length;
      if (next < ids.length && confirm('Learners ' + (from + 1) + ' to ' + next + ' of ' + ids.length + ' were sent to print. Print the next ' + Math.min(BATCH, ids.length - next) + '?')) batch(ids, next);
      else busy = false;
    }, { once: true });
    setTimeout(() => print(), 200);
  }
  const act0 = act;
  act = (a) => {
    if (a !== 'Whole class PDF' || !PER_LEARNER.includes(D.doc) || STU.length <= BATCH) return act0(a);
    if (!busy) { busy = true; batch(STU.map((s) => s.id), 0).catch((err) => { busy = false; say('Could not prepare the class: ' + err.message); }); }
  };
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
    if (e.source !== parent || !e.data) return;
    if (e.data.sw === 'flush') { saveAll(); return; }
    if (e.data.sw === 'saved') { say(e.data.ok ? 'Saved' : 'Design NOT saved: ' + e.data.why); return; }
    if (e.data.sw !== 'data') return;
    // Anything typed into the app is shown as text here, never read as page code.
    const plain = (v) => typeof v === 'string' ? (v.startsWith('data:') ? v : v.replace(/</g, '\u2039').replace(/>/g, '\u203a').replace(/"/g, '\u201d'))
      : Array.isArray(v) ? v.map(plain) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, y]) => [plain(k), plain(y)])) : v;
    const x = plain(e.data.data);
    SET.pleSubs = x.ple4; SET.nocount = x.nocount; K.motto = '';
    SET.sample = false; SET.next = SET.ends = ''; // never print sample dates
    const t = DOCS.indexOf('Timetable'); if (t >= 0) DOCS.splice(t, 1); // the app has no timetable to read
    SET.next = x.next; SET.term = x.term; SET.year = x.year; SET.csub = x.csub; SET.past = x.past || {}; SET.grades = x.ple; SET.g.olv = x.cbc;
    if (x.alv && x.alv.length) SET.g.alv = x.alv;
    if (x.nur && x.nur.length) { DESC.splice(0, DESC.length, ...x.nur); LEVELS.splice(0, LEVELS.length, ...x.nur.map((r) => r[0])); }
    window.SW_REMARKS = x.remarks || null; SET.div = x.div; SET.staff = [];
    subs = x.subjects; CLS.splice(0, CLS.length, ...x.classes);
    ALL.splice(0, ALL.length, ...x.learners);
    for (const k in marks) delete marks[k]; Object.assign(marks, x.marks); loaded.clear();
    const exams = x.exams || ['Mark'];                        // terms kept by 0.5.0 have one mark
    EX.splice(0, EX.length, ...exams); exams.forEach((k) => { D[k] = true; }); D.exam = exams[0];
    if (e.data.design) try {
      let o = JSON.parse(e.data.design);
      Object.assign(K, o.K); Object.assign(D, o.D); Object.assign(cols, o.cols); blocks = o.blocks; saved = o.saved; tpls.splice(0, tpls.length, ...o.tpls);
      ['ly', 'design', 'rc', 'words', 'bdg', 'colst', 'footer', 'flag', 'pal'].forEach((k) => { if (o[k] !== undefined) SET[k] = o[k]; });
    } catch (err) { say('Saved designs could not be read'); }
    Object.assign(K, x.school); if (K.motto === 'Learning for life') K.motto = ''; D.past = '';
    D.cls = ALL.some((a) => a.cls === D.cls) ? D.cls : ALL[0].cls; D.stream = '';
    const all = ['BOT', 'MID', 'EOT', 'School assessment', 'Mark'].concat(exams);
    if (SET.rc) SET.rc = SET.rc.filter((c) => !all.includes(c.k) || exams.includes(c.k));
    const rc = rcols(); for (let n = rc.length - 1; n >= 0; n--) if (all.includes(rc[n].k) && !exams.includes(rc[n].k)) rc.splice(n, 1);
    exams.forEach((k, i) => { const had = rc.find((c) => c.k === k); if (had) had.on = true; else rc.splice(1 + i, 0, { k, l: k, on: true }); });
    const fin = rc.find((c) => c.k === 'avg'); if (fin) { fin.on = exams.length > 1; fin.l = 'Final'; }
    tab = 'Home';
    const open = e.data.open;
    if (open) { tab = 'Documents'; D.doc = open.doc; }
    ready = true; draw(); last = design();
  });
  setInterval(saveAll, 1500);
  ['pointerdown', 'keydown', 'wheel'].forEach((e) => addEventListener(e, () => { try { window.parent.SW_touch(); } catch (err) { /* not inside the app */ } }, { capture: true, passive: true }));
  parent.postMessage({ sw: 'ready', lazy }, '*');
})();
