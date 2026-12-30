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

  function marksOf(list, subjects, exams) {
    const marks = {};
    list.forEach((s) => subjects.forEach((x) => exams.forEach((e) => { const v = Marks.value(e, s.cls, x, s.id); if (v !== undefined) marks[s.id + x + e] = v === 'ABS' ? v : +v; })));
    return marks;
  }

  function snapshot(noMarks) {
    const names = {}; (db.subs || []).forEach((s) => { names[s.id] = s.name; });
    const subjects = (db.subs || []).filter((s) => !s.arch).map((s) => s.name);
    const csub = {}; C.forEach((c) => { const ids = (db.csub || {})[c]; if (ids) csub[c] = ids.map((id) => names[id]).filter(Boolean); });
    const extra = db.extra || {}, remarks = db.remarks || {};
    const more = (s) => Object.assign({}, extra[s.id], remarks[db.term.n + '|' + db.term.y + '|' + s.id]);
    const learners = db.stu.map((s) => Object.assign({
      id: s.id, name: s.name, cls: s.cls, stream: s.st || '', sex: '', house: '', dob: '', lin: s.lin || '',
      takes: Marks.takes(s), wt: Marks.weights(s.cls), notes: Marks.notes(s),
      board: /board/i.test(s.type || '') ? 'Boarding' : 'Day', parent: s.pn || '', ph: s.par || '',
      due: due(s), opening: bfs(s), paid: paid(s),
      pays: PAY().filter((p) => p.sid === s.id).map((p) => ({ no: p.rc, date: p.d, amt: +p.amt, how: p.m || '' }))
    }, Roles.attendance(s.id), Object.fromEntries(Object.entries(more(s)).filter(([, v]) => v !== ''))));
    const exams = Marks.exams();
    const marks = noMarks ? {} : marksOf(db.stu, subjects, exams);
    return {
      ple4: ['ENG', 'MTH', 'SCI', 'SST'].map((c) => ((db.subs || []).find((s) => !s.arch && s.code === c) || {}).name),
      nocount: Object.fromEntries(C.map((c) => [c, (csub[c] || []).filter((n) => !SUC(c).includes(n))])),
      school: { name: db.prof.name, addr: db.prof.addr || '', tel: db.prof.tel || '' },
      next: T1.nextBegins() || '', term: db.term.n, year: db.term.y, classes: C.slice(), subjects, csub, learners, marks, exams,
      ple: db.ple.map((r) => [String(r[0]), r[1]]), cbc: db.cbc.map((r) => [r[0], r[1]]),
      alv: (db.alv || []).map((r) => [r[0], r[1]]), nur: db.nur.map((r) => [r[0], r[1]]),
      remarks: Object.fromEntries(['nur', 'ple', 'cbc', 'alv'].map((k) => [k, Object.fromEntries((db[k] || []).map((r) => [String(r[0]), r[3] || '']))])), div: db.div.slice(0, 4).map((r) => r[2])
    };
  }

  window.SW_snapshot = () => Marks.indexed(() => snapshot());
  /** The term chosen above the Studio: a kept copy, or today's records. */
  let shown = null;                                        // what the Studio now on screen was given
  window.SW_classMarks = (cls) => {
    if (!shown) return {};
    const { data, past } = shown;
    if (!past) return Marks.indexed(() => marksOf(db.stu.filter((s) => s.cls === cls), data.subjects, data.exams));
    const ids = data.learners.filter((l) => l.cls === cls).map((l) => l.id);
    return Object.fromEntries(Object.entries(past).filter(([k]) => ids.some((id) => k.startsWith(id))));
  };
  function view(lazy) {
    const all = db.hist || [], at = all.findIndex((h) => h.n + ' ' + h.y === ui.sterm);
    const data = at < 0 ? Marks.indexed(() => snapshot(lazy)) : JSON.parse(JSON.stringify(all[at].snap));
    shown = lazy ? { data, past: at < 0 ? null : data.marks } : null;
    if (lazy) data.marks = {};
    if (!Roles.seesFees()) data.learners.forEach((l) => { l.due = l.opening = l.paid = 0; l.pays = []; });
    data.past = {};
    all.slice(0, at < 0 ? all.length : at).forEach((h) => Object.keys(h.sum || {}).forEach((id) => (data.past[id] = data.past[id] || []).push([h.y, h.n, h.sum[id][0], h.sum[id][1]])));
    return data;
  }

  /* Pictures are kept as pictures in the database; the saved design only names them. */
  const api = () => (!db.demo && window.schoolway && window.schoolway.assetPut ? window.schoolway : null);
  const URLS = new Map();                                   // picture id -> data URL
  async function pack(design) {
    if (!api()) return design;
    const found = new Set(design.match(/data:image\/(?:png|jpeg|webp|gif|svg\+xml);base64,[A-Za-z0-9+\/=]+/g) || []);
    for (const url of found) {
      const at = url.indexOf(','), raw = atob(url.slice(at + 1)), bytes = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
      const r = await api().assetPut(url.slice(5, url.indexOf(';')), bytes);
      URLS.set(r.id, url); design = design.split(url).join('asset:' + r.id);
    }
    return design;
  }
  async function unpack(design) {
    if (!api()) return design;
    for (const ref of new Set(design.match(/asset:[0-9a-f]{24}/g) || [])) {
      const id = ref.slice(6);
      if (!URLS.has(id)) {
        const a = await api().assetGet(id); if (!a) continue;
        let raw = ''; const b = new Uint8Array(a.bytes);
        for (let i = 0; i < b.length; i += 32768) raw += String.fromCharCode.apply(null, b.subarray(i, i + 32768));
        URLS.set(id, 'data:' + a.mime + ';base64,' + btoa(raw));
      }
      design = design.split(ref).join(URLS.get(id));
    }
    return design;
  }
  let queue = Promise.resolve();                            // one save at a time, in order
  StudioHost.idle = () => queue;
  async function keepDesign(design, frame) {
    let why = '';
    try {
      const small = await pack(design);
      if (small.length < 8e6) db.studio = small; else why = 'the design is too large';
    } catch (err) { console.error(err); why = 'a picture could not be stored'; }
    if (why) tst('Design NOT saved: ' + why + '.');
    if (frame.contentWindow) frame.contentWindow.postMessage({ sw: 'saved', ok: !why, why }, '*');
  }
  // Designs saved by older versions hold the pictures inside the text.
  if (db.studio && db.studio.includes('data:image/')) { const old = db.studio; queue = pack(old).then((d) => { if (db.studio === old) db.studio = d; }).catch((err) => console.error(err)); }

  addEventListener('message', (e) => {
    const f = document.getElementById('studio-frame');
    if (!f || e.source !== f.contentWindow || !e.data) return;
    if (e.data.sw === 'ready') queue = queue.then(async () => {
      const design = await unpack(db.studio || '');
      if (f.contentWindow) f.contentWindow.postMessage({ sw: 'data', data: view(!!e.data.lazy), design, open: ui.studioOpen || null }, '*');
    }).catch((err) => console.error(err));
    if (e.data.sw === 'save' && typeof e.data.design === 'string' && lv('studio') === 2) {
      const design = e.data.design; queue = queue.then(() => keepDesign(design, f));
    }
  });
} };
