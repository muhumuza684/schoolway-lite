/* Schoolway Tier 1: foundations.
   Loaded BEFORE the main page script. Everything here is looked up lazily (db, ui, P, ACT ... exist only after the
   main script has run), so T1.boot() is called by the main script once the saved data has been loaded.

   Adds:  school-created subjects and assessments, teacher assignments, terms and dates,
          recovery code for Forgot PIN, first-run gate, and helpers for pictures stored in the database. */
'use strict';

/* ------------------------------------------------------------------ subjects (used by the main script) */
const T1_TYPES = { core: 'Core (everyone takes it)', optional: 'Optional (learner chooses)', nonexam: 'Not examined' };
const T1_SCALES = { '': 'School default', ple: 'Primary (PLE)', cbc: 'Secondary (CBC)', nur: 'Nursery (developmental)' };

function T1_byOrd(a, b) { return (a.ord || 0) - (b.ord || 0) || a.name.localeCompare(b.name); }
function T1_classMatch(s, cls) {
  if (!cls) return true;
  if (s.sec && s.sec.length && !s.sec.includes(secOf(cls))) return false;
  const only = String(s.only || '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
  return !only.length || only.includes(String(cls).toLowerCase());
}
/** Examined subjects a class takes (counting or not), in the school's order. A class with its own list (Subjects by class) uses it. */
function T1_examined(cls) {
  const ids = cls && db.csub && db.csub[cls];
  return db.subs.filter((s) => !s.arch && s.type !== 'nonexam' && (ids ? ids.includes(s.id) : T1_classMatch(s, cls))).sort(T1_byOrd);
}
function T1_counts(s, cls) { const o = s.countsBy && s.countsBy[secOf(cls)]; return o === undefined ? s.counts : o; }
/** Subjects that COUNT toward totals, average, position and aggregates (used by report cards and rankings). */
function SUC(cls) { return T1_examined(cls).filter((s) => T1_counts(s, cls)).map((s) => s.name); }
/** Subjects marks can be entered for. A teacher who has been given subjects only sees their own. */
function SUT(cls) {
  const all = T1_examined(cls).map((s) => s.name); const r = T1.myAssign();
  if (!r) return all;
  return all.filter((n) => { const s = db.subs.find((x) => x.name === n); return r.some((a) => a.sub === s.id && (!a.cls || a.cls === cls)); });
}

const T1 = {
  /* ---------------------------------------------------------------- data version and new collections */
  migrate() {
    const d = db;
    ['subs', 'tsa', 'tpl', 'imports', 'issued'].forEach((k) => { if (!Array.isArray(d[k])) d[k] = []; });
    if (!d.csub || typeof d.csub !== 'object' || Array.isArray(d.csub)) d.csub = {};
    if (!d.brand || typeof d.brand !== 'object') d.brand = {};
    if (!d.terms) d.terms = { y: (d.term && d.term.y) || new Date().getFullYear(), list: [{ n: 'Term 1', s: '', e: '' }, { n: 'Term 2', s: '', e: '' }, { n: 'Term 3', s: '', e: '' }], next1: '' };
    if (!d.v) {                                      // first run of Tier 1 on an older database: keep the four built-in subjects
      if (!d.subs.length) ['English', 'Mathematics', 'Science', 'Social Studies'].forEach((n, i) => d.subs.push(T1.mkSub(n, '', { ord: i + 1 })));
      d.v = 1;
    }
    T1.materialize();
  },
  nextId(list, p) { return p + '-' + String(list.reduce((m, x) => Math.max(m, parseInt(String(x.id).split('-')[1], 10) || 0), 0) + 1).padStart(3, '0'); },
  mkSub(name, code, o = {}) {
    const c = (code || name.replace(/[^A-Za-z]/g, '').slice(0, 3)).toUpperCase();
    return { id: T1.nextId(db.subs, 'SUB'), name, code: c, sec: o.sec || [], only: o.only || '', type: o.type || 'core', counts: o.counts !== false, pass: o.pass ?? null, scale: o.scale || '', ord: o.ord || (db.subs.length + 1), arch: false };
  },
  /** Every class gets its own subject list (copied from the old level rules the first time), so teachers can fine-tune each class. */
  materialize() {
    (db.cls || []).forEach((c) => { if (!Array.isArray(db.csub[c.name])) db.csub[c.name] = db.subs.filter((s) => !s.arch && T1_classMatch(s, c.name)).map((s) => s.id); });
  },
  /** A newly created subject is added to the classes its level rules match. */
  place(sub) { (db.cls || []).forEach((c) => { const l = db.csub[c.name]; if (Array.isArray(l) && !l.includes(sub.id) && T1_classMatch(sub, c.name)) l.push(sub.id); }); },
  classIds(cls) { T1.materialize(); return db.csub[cls] || []; },
  saveClass(r) {
    const cls = r.cls; if (!cls || !(db.cls || []).some((c) => c.name === cls)) return 'Choose a class first.';
    const ids = db.subs.filter((s) => !s.arch && r['s_' + s.id]).map((s) => s.id);
    db.csub[cls] = ids;
    db.tsa = db.tsa.filter((a) => !(a.cls === cls));                         // class teachers are rewritten from the screen
    ids.forEach((id) => { const t = r['t_' + id]; if (t && db.stf.some((x) => x.id === t)) db.tsa.push({ id: T1.nextId(db.tsa, 'TSA'), stf: t, sub: id, cls }); });
    T1.sync(); return '';
  },
  copyClass(from, to) {
    if (!from || !to || from === to || !Array.isArray(db.csub[from])) return 'Choose a class to copy from.';
    db.csub[to] = db.csub[from].slice(); return '';
  },
  /** Give every class in the same level the same list as this one. */
  applyLevel(cls) {
    const sec = secOf(cls); let n = 0;
    (db.cls || []).forEach((c) => { if (c.name !== cls && c.sec === sec) { db.csub[c.name] = (db.csub[cls] || []).slice(); n++; } });
    return n;
  },
  sync() { SUB.length = 0; SUB.push(...db.subs.filter((s) => !s.arch && s.type !== 'nonexam' && s.counts).sort(T1_byOrd).map((s) => s.name)); },
  marksFor(name) { return Object.keys(db.mk).filter((k) => k.split('|')[2] === name).length; },

  /* ---------------------------------------------------------------- starter sets (all editable, nothing is locked) */
  SETS: {
    nur: { label: 'Nursery learning areas', sec: ['nur'], type: 'core', counts: false, list: [['Language development', 'LAN'], ['Number work', 'NUM'], ['Environment', 'ENV'], ['Health habits', 'HEA'], ['Creative arts', 'ART']] },
    pri: { label: 'Primary: PLE subjects', sec: ['pri'], type: 'core', list: [['English', 'ENG'], ['Mathematics', 'MTH'], ['Science', 'SCI'], ['Social Studies', 'SST']] },
    pri2: { label: 'Primary: extra subjects', sec: ['pri'], type: 'optional', counts: false, list: [['Religious Education', 'RE'], ['Local Language', 'LL'], ['Creative Arts and PE', 'CAP']] },
    sec: { label: 'Secondary: S1 to S6 core subjects', sec: ['sec'], type: 'core', list: [['English', 'ENG'], ['Mathematics', 'MTH'], ['Biology', 'BIO'], ['Chemistry', 'CHE'], ['Physics', 'PHY'], ['Geography', 'GEO'], ['History', 'HIS'], ['Religious Education', 'RE'], ['Entrepreneurship', 'ENT']] },
    sec2: { label: 'Secondary: S1 to S4 optional', sec: ['sec'], only: 'S1, S2, S3, S4', type: 'optional', list: [['Kiswahili', 'KIS'], ['ICT', 'ICT'], ['Agriculture', 'AGR'], ['Art and Design', 'ART']] },
    al: { label: 'A-level: S5 and S6 extras', sec: ['sec'], only: 'S5, S6', type: 'core', list: [['General Paper', 'GP'], ['Subsidiary ICT', 'SICT'], ['Subsidiary Mathematics', 'SMT'], ['Economics', 'ECO'], ['Literature in English', 'LIT']] },
  },
  /** A subject two levels both take (English, Mathematics) is shared, not skipped. */
  share(sub, st) {
    const add = (st.sec || []).filter((k) => sub.sec && sub.sec.length && !sub.sec.includes(k));
    if (!add.length) return false;
    add.forEach((k) => { sub.sec = sub.sec.concat(k); if (st.type === 'core' && !sub.counts) sub.countsBy = { ...(sub.countsBy || {}), [k]: true }; });
    T1.materialize();
    (db.cls || []).forEach((c) => { const l = db.csub[c.name]; if (add.includes(c.sec) && Array.isArray(l) && !l.includes(sub.id)) l.push(sub.id); });
    return true;
  },
  /** Upgrade for combined schools: give S classes the shared subjects they were missing. */
  fixShared() {
    if (!(db.secs || []).includes('sec') || !(db.secs || []).includes('pri')) return;
    const st = T1.SETS.sec;
    st.list.forEach(([name]) => { const s = db.subs.find((x) => x.name.toLowerCase() === name.toLowerCase()); if (s && s.sec && s.sec.includes('pri')) T1.share(s, st); });
    T1.sync();
  },
  addSet(key) {
    const st = T1.SETS[key]; let n = 0;
    st.list.forEach(([name, code]) => {
      const had = db.subs.find((s) => s.name.toLowerCase() === name.toLowerCase());
      if (had) { if (T1.share(had, st)) n++; return; }
      const sub = T1.mkSub(name, code, { sec: st.sec, only: st.only, type: st.type, counts: st.counts }); db.subs.push(sub); T1.materialize(); T1.place(sub); n++;
    });
    T1.sync(); return n;
  },
  /** Used by the setup wizard: start a new school with subjects that match the levels it chose. */
  starter() {
    db.subs = []; db.tsa = []; db.csub = {};
    const secs = db.secs || ['pri'];
    if (secs.includes('nur')) T1.addSet('nur');
    if (secs.includes('pri')) { T1.addSet('pri'); T1.addSet('pri2'); }
    if (secs.includes('sec')) { T1.addSet('sec'); }
    db.subs.forEach((s, i) => { s.ord = i + 1; });
    T1.sync();
  },

  /* ---------------------------------------------------------------- subject rules (also unit tested) */
  saveSub(r) {
    const name = String(r.name || '').trim();
    if (!name) return 'Please type the subject name.';
    if (name.length > 40) return 'The subject name is too long (40 letters at most).';
    if (name.includes('|')) return 'The subject name cannot contain the | sign.';
    const self = db.subs.find((x) => x.id === r.id);
    if (db.subs.some((x) => x !== self && x.name.toLowerCase() === name.toLowerCase())) return `A subject called "${name}" already exists.`;
    let code = String(r.code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) || name.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || 'SUB';
    if (db.subs.some((x) => x !== self && x.code === code)) { let i = 2; while (db.subs.some((x) => x !== self && x.code === code.slice(0, 5) + i)) i++; code = code.slice(0, 5) + i; }
    const pass = String(r.pass ?? '').trim() === '' ? null : Number(r.pass);
    if (pass !== null && !(pass >= 0 && pass <= 100)) return 'The pass mark must be a number from 0 to 100.';
    const sec = Object.keys(SEC).filter((k) => r['sec_' + k]);
    const only = String(r.only || '').split(',').map((x) => x.trim()).filter(Boolean).join(', ');
    const type = T1_TYPES[r.type] ? r.type : 'core';
    const scale = T1_SCALES[r.scale] !== undefined ? r.scale : '';
    const fields = { name, code, type, counts: !!r.counts && type !== 'nonexam', pass, scale };
    if (self) {
      if (self.name !== name) T1.rename(self.name, name);
      Object.assign(self, fields); delete self.countsBy;
    } else { const sub = { id: T1.nextId(db.subs, 'SUB'), ...fields, sec, only, ord: db.subs.length + 1, arch: false }; db.subs.push(sub); T1.materialize(); T1.place(sub); }
    T1.sync(); return '';
  },
  /** Renaming keeps every mark: the keys that hold marks are rewritten in one go. */
  rename(oldName, newName) {
    const out = {}; let n = 0;
    for (const k of Object.keys(db.mk)) {
      const p = k.split('|');
      if (p[2] === oldName) { p[2] = newName; out[p.join('|')] = db.mk[k]; n++; } else out[k] = db.mk[k];
    }
    db.mk = out; return n;
  },
  moveSub(id, dir) {
    const l = db.subs.filter((s) => !s.arch).sort(T1_byOrd), i = l.findIndex((s) => s.id === id), j = i + dir;
    if (i < 0 || j < 0 || j >= l.length) return;
    [l[i], l[j]] = [l[j], l[i]]; l.forEach((s, k) => { s.ord = k + 1; }); T1.sync();
  },
  archSub(id, on) { const s = db.subs.find((x) => x.id === id); if (s) { s.arch = on; T1.sync(); } },
  delSub(id) {
    const s = db.subs.find((x) => x.id === id); if (!s) return '';
    if (T1.marksFor(s.name)) return `"${s.name}" already has marks, so it cannot be deleted. Archive it instead.`;
    db.subs = db.subs.filter((x) => x !== s); db.tsa = db.tsa.filter((a) => a.sub !== id); Object.keys(db.csub).forEach((c) => { db.csub[c] = db.csub[c].filter((x) => x !== id); }); T1.sync(); return '';
  },

  /* ---------------------------------------------------------------- teachers and subjects */
  isAdmin() { return lv('subs') >= 2; },
  /** Assignments of the signed-in teacher, or null when they are not limited (admins, or a teacher with no assignments yet). */
  myAssign() {
    if (!ui.user || !db.stf.includes(ui.user) || T1.isAdmin()) return null;
    const r = db.tsa.filter((a) => a.stf === ui.user.id);
    return r.length ? r : null;
  },
  cls(list) { const r = T1.myAssign(); if (!r || r.some((a) => !a.cls)) return list; return list.filter((c) => r.some((a) => a.cls === c)); },
  addAssign(r) {
    const s = db.subs.find((x) => x.name === r.sub), t = db.stf.find((x) => x.id === r.stf);
    if (!s || !t) return 'Choose a teacher and a subject.';
    const cls = r.cls === 'All classes' ? '' : r.cls || '';
    if (db.tsa.some((a) => a.stf === t.id && a.sub === s.id && a.cls === cls)) return 'That teacher already has this subject.';
    db.tsa.push({ id: T1.nextId(db.tsa, 'TSA'), stf: t.id, sub: s.id, cls }); return '';
  },

  /* ---------------------------------------------------------------- assessments (exams) */
  addExam(r) {
    const title = String(r.title || '').trim(), wt = Number(r.wt);
    if (!title) return 'Please type the assessment name, for example MID or End of term.';
    if (title.includes('|')) return 'The assessment name cannot contain the | sign.';
    if (!(wt > 0 && wt <= 100)) return 'The weight must be a number from 1 to 100.';
    if (db.exm.some((x) => String(x.title).toLowerCase() === title.toLowerCase())) return `"${title}" already exists.`;
    db.exm.push({ title, wt }); return '';
  },
  delExam(title) {
    if (Object.keys(db.mk).some((k) => k.split('|')[0] === title)) return `"${title}" already has marks, so it cannot be removed.`;
    db.exm = db.exm.filter((x) => x.title !== title); return '';
  },

  /* ---------------------------------------------------------------- terms and dates */
  saveTerms(r) {
    const list = db.terms.list.map((t, i) => ({ n: t.n, s: r['s' + i] || '', e: r['e' + i] || '' }));
    for (const t of list) if (t.s && t.e && t.e < t.s) return `${t.n} ends before it starts.`;
    for (let i = 1; i < list.length; i++) { const p = list[i - 1], c = list[i]; if (p.e && c.s && c.s <= p.e) return `${c.n} must start after ${p.n} ends.`; }
    db.terms.list = list; db.terms.next1 = r.next1 || ''; return '';
  },
  fmt(d) { if (!d) return ''; const x = new Date(d + 'T00:00:00'); return isNaN(x) ? '' : x.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }); },
  /** The date the next term begins, ready for report cards (empty when the school has not entered it). */
  nextBegins() {
    const i = db.terms.list.findIndex((t) => t.n === db.term.n);
    if (i < 0) return '';
    return T1.fmt(i < db.terms.list.length - 1 ? db.terms.list[i + 1].s : db.terms.next1);
  },

  /* ---------------------------------------------------------------- recovery code */
  hasApi() { return !!(window.schoolway && window.schoolway.hashPin && window.schoolway.verifyPin); },
  makeCode() {
    const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', b = new Uint8Array(16); crypto.getRandomValues(b);
    const c = [...b].map((v) => A[v % A.length]).join('');
    return c.match(/.{4}/g).join('-');
  },
  normCode(x) { const c = String(x || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return c.length === 16 ? c.match(/.{4}/g).join('-') : ''; },
  async newCode() {
    const code = T1.makeCode();
    db.rcv = { at: new Date().toISOString().slice(0, 10), fails: 0, lk: 0 };
    if (T1.hasApi() && !db.demo) db.rcv.h = await window.schoolway.hashPin(code); else db.rcv.p = code;
    ui.rc = code; logit('Recovery code created'); return code;
  },
  /** Returns an error message, or an empty string when the code is right. */
  async fgtCheck(input) {
    if (db.demo) return '';
    const r = db.rcv;
    if (!r || (!r.h && !r.p)) return 'This school has no recovery code yet. Ask the head teacher to open Security and create one, or to give you a new PIN.';
    if (r.lk && r.lk > Date.now()) return `Too many wrong tries. Try again in ${Math.ceil((r.lk - Date.now()) / 60000)} minutes.`;
    const code = T1.normCode(input);
    const good = code && (r.h ? (T1.hasApi() ? await window.schoolway.verifyPin(r.h, code) : false) : r.p === code);
    if (good) { r.fails = 0; r.lk = 0; return ''; }
    r.fails = (r.fails || 0) + 1; if (r.fails >= 5) { r.lk = Date.now() + 15 * 60000; r.fails = 0; }
    return 'That recovery code is not right.';
  },
  rcScreen(inPage) {
    return `<div class="card" style="max-width:560px;margin:${inPage ? '0' : '40px'} auto"><h3>Save your recovery code</h3>
      <p class="mut">This code lets the head teacher set a new PIN if people forget theirs. It is shown only once. Write it down and keep it somewhere safe, away from this computer.</p>
      <p style="font:700 26px/1.4 Consolas,monospace;letter-spacing:.08em;text-align:center;padding:14px;background:#eef1fa;color:#16213a;border-radius:10px">${E(ui.rc)}</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="ob" data-a="rcprint">Print</button><button class="ob" data-a="rccopy">Copy</button><button class="pb" data-a="rcdone">I have saved it</button></div></div>`;
  },

  /* ---------------------------------------------------------------- pictures stored in the database */
  asset: {
    ok() { return !!(window.schoolway && window.schoolway.assetPut); },
    /** Shrinks a photo so it stays small, stores it, and returns { id, mime, size }. */
    async put(file, maxPx = 1200) {
      let blob = file;
      if (/^image\/(png|jpeg|webp)$/.test(file.type)) {
        const bmp = await createImageBitmap(file), k = Math.min(1, maxPx / Math.max(bmp.width, bmp.height));
        if (k < 1) {
          const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
          c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
          blob = await new Promise((res) => c.toBlob(res, file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png', 0.9));
        }
      }
      return window.schoolway.assetPut(blob.type || file.type, await blob.arrayBuffer());
    },
    async url(id) { const a = await window.schoolway.assetGet(id); return a ? URL.createObjectURL(new Blob([a.bytes], { type: a.mime })) : ''; },
    list() { return window.schoolway.assetList(); },
    del(id) { return window.schoolway.assetDelete(id); },
  },

  /* ---------------------------------------------------------------- forms sent from the pages below */
  async form(k, r) {
    const done = (msg, ok) => { tst(msg); if (ok) { ui.sbe = null; } render(); return true; };
    if (k === 'sbsave') { const e = T1.saveSub({ ...r, id: ui.sbe || undefined }); return e ? (tst(e), true) : done('Subject saved.', true); }
    if (k === 'csave') { ui.csc = r.cls; const e = T1.saveClass(r); return e ? (tst(e), true) : done('Subjects saved for ' + r.cls + '.', false); }
    if (k === 'ccopy') { ui.csc = r.cls; const e = T1.copyClass(r.from, r.cls); return e ? (tst(e), true) : done('List copied from ' + r.from + '.', false); }
    if (k === 'tsa') { const e = T1.addAssign(r); return e ? (tst(e), true) : done('Teacher assigned.', false); }
    if (k === 'exmadd') { const e = T1.addExam(r); return e ? (tst(e), true) : done('Assessment added.', false); }
    if (k === 'trm') { const e = T1.saveTerms(r); return e ? (tst(e), true) : done('Term dates saved.', false); }
    return false;
  },

  /* ---------------------------------------------------------------- pages and actions */
  install() {
    if (T1._in) return; T1._in = true;
    const i = MENU.findIndex((m) => m[0] === 'gr');
    MENU.splice(i + 1, 0, ['subs', 'Subjects', 'book'], ['trm', 'Terms and dates', 'sync'], ['secu', 'Security', 'user']);
    Object.assign(G, { subs: 0, trm: 0, secu: 5 });
    ['subs', 'trm', 'secu'].forEach((k) => { if (!LITE.includes(k)) LITE.push(k); });
    if (GR[1] && GR[1][3]) GR[1][3].push('subs'); if (GR[3] && GR[3][3]) GR[3][3].push('trm');
    if (TYPES.nur && TYPES.nur.x) TYPES.nur.x.push('subs');        // nursery has learning areas, not subject marks
    const st = document.createElement('style');
    st.textContent = '.t1g{display:grid;gap:10px;grid-template-columns:repeat(auto-fit,minmax(190px,1fr))}.t1c{display:flex;gap:14px;flex-wrap:wrap;margin:8px 0}.t1c label{display:flex;gap:6px;align-items:center;margin:0;font-weight:400}.t1b{display:flex;gap:6px;flex-wrap:wrap}.t1b button{padding:4px 9px;min-height:30px}.t1m{color:var(--mut);font-size:12.5px}';
    document.head.appendChild(st);

    const btn = (a, r, t, c = 'ob') => `<button class="${c}" data-a="${a}" data-r="${E(r)}">${t}</button>`;

    const listPanel = () => {
      const e = db.subs.find((x) => x.id === ui.sbe) || null, act = db.subs.filter((s) => !s.arch).sort(T1_byOrd), arc = db.subs.filter((s) => s.arch);
      const secs = Object.keys(SEC).filter((k) => (db.secs || []).includes(k));
      const row = (s, i) => [`<b>${E(s.name)}</b> <span class="t1m">${E(s.code)}</span>`,
        E(Object.keys(db.csub).filter((c) => (db.csub[c] || []).includes(s.id)).join(', ') || 'No class yet'),
        E(T1_TYPES[s.type].split(' (')[0]), s.counts ? 'Yes' : 'No', s.pass == null ? '-' : s.pass, T1.marksFor(s.name),
        `<div class="t1b">${btn('subup', s.id, 'Up')}${btn('subdn', s.id, 'Down')}${btn('subedit', s.id, 'Edit')}${btn('subarch', s.id, 'Archive')}${btn('subdel', s.id, 'Delete')}</div>`];
            const stfOpts = db.stf.map((t) => `<option value="${E(t.id)}">${E(t.name)}</option>`).join('');
      return `
      <div class="card"><h3>Your subjects</h3>${tb(['Subject', 'Taken by classes', 'Type', 'Counts toward totals', 'Pass mark', 'Marks entered', ''], act.map(row), 'No subjects yet. Add one below or use a starter set.')}
        ${arc.length ? `<p class="t1m">Archived: ${arc.map((s) => E(s.name) + ' ' + btn('subunarch', s.id, 'Restore')).join(' ')}</p>` : ''}</div>
      <div class="card"><h3>${e ? 'Edit ' + E(e.name) : 'Add a subject'}</h3><form data-k="sbsave">
        <div class="t1g"><label>Name<input name="name" value="${E(e ? e.name : '')}" maxlength="40" required></label>
        <label>Short code<input name="code" value="${E(e ? e.code : '')}" maxlength="6" placeholder="Automatic"></label>
        <label>Type<select name="type">${Object.entries(T1_TYPES).map(([v, l]) => `<option value="${v}"${e && e.type === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
        <label>Pass mark (optional)<input name="pass" type="number" min="0" max="100" value="${e && e.pass != null ? e.pass : ''}"></label>
        <label>Grading scale<select name="scale">${Object.entries(T1_SCALES).map(([v, l]) => `<option value="${v}"${e && e.scale === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
        ${e ? '' : '<label>Only these classes (optional)<input name="only" placeholder="For example S5, S6"></label>'}</div>
        ${e ? '<p class="t1m">Which classes take this subject is set under Subjects by class.</p>' : `<p class="t1m" style="margin-bottom:0">Add it to every class in these levels now (you can change each class afterwards):</p><div class="t1c">${secs.map((k) => `<label><input type="checkbox" name="sec_${k}" checked> ${E(SEC[k].n)}</label>`).join('')}</div>`}
        <div class="t1c"><label><input type="checkbox" name="counts"${!e || e.counts ? ' checked' : ''}> Counts toward totals, average and position</label></div><p class="t1m" style="margin-top:0">If this is off, marks can still be entered, but the subject is left out of totals, average, position and aggregates.</p>
        <div class="t1b"><button class="pb">${e ? 'Save changes' : 'Add subject'}</button>${e ? btn('subcancel', '', 'Cancel') : ''}</div></form></div>
      <div class="card"><h3>Starter sets</h3><p class="t1m">Adds the subjects you do not have yet. You can edit or archive every one afterwards.</p>
        <div class="t1b">${Object.entries(T1.SETS).map(([k, s]) => btn('subset', k, E(s.label))).join('')}</div></div>
      <div class="card"><h3>Who teaches what</h3><p class="t1m">Once a teacher has at least one subject here, they only see their own subjects and classes when entering marks.</p>
        <form data-k="tsa"><div class="t1g"><label>Teacher<select name="stf">${stfOpts}</select></label>
        <label>Class<select name="cls"><option>All classes</option>${opt(CL(), '')}</select></label>
        <label>Subject<select name="sub">${opt(act.map((s) => s.name), '')}</select></label></div><div class="t1b" style="margin-top:8px"><button class="pb">Assign</button></div></form>
        ${tb(['Teacher', 'Class', 'Subject', ''], db.tsa.map((a) => { const s = db.subs.find((x) => x.id === a.sub), t = db.stf.find((x) => x.id === a.stf); return [E(t ? t.name : a.stf), E(a.cls || 'All classes'), E(s ? s.name : a.sub), btn('tsadel', a.id, 'Remove')]; }), 'No assignments yet.')}</div>
      <div class="card"><h3>Assessments</h3><p class="t1m">The tests and exams you record marks for, and how much each counts.</p>
        <form data-k="exmadd"><div class="t1g"><label>Name<input name="title" placeholder="MID, EOT, Test 1" required></label><label>Weight (%)<input name="wt" type="number" min="1" max="100" required></label></div>
        <div class="t1b" style="margin-top:8px"><button class="pb">Add assessment</button></div></form>
        ${tb(['Assessment', 'Weight', 'Marks entered', ''], db.exm.map((x) => [E(x.title), E(x.wt) + '%', Object.keys(db.mk).filter((k) => k.split('|')[0] === x.title).length, btn('exmdel', x.title, 'Remove')]), 'No assessments yet.')}</div>`;
    };

    const classPanel = () => {
      T1.materialize();
      const names = CL(); if (!names.length) return '<div class="card"><p>Add your classes first (Classes menu), then come back here.</p></div>';
      const cls = names.includes(ui.csc) ? ui.csc : names[0], ids = db.csub[cls] || [];
      const subs = db.subs.filter((x) => !x.arch).sort(T1_byOrd);
      const teacherOf = (id) => { const a = db.tsa.find((x) => x.cls === cls && x.sub === id); return a ? a.stf : ''; };
      const stfOpts = (cur) => `<option value="">Not assigned</option>` + db.stf.map((t) => `<option value="${E(t.id)}"${t.id === cur ? ' selected' : ''}>${E(t.name)}</option>`).join('');
      const rows = subs.map((x) => [`<input type="checkbox" name="s_${x.id}"${ids.includes(x.id) ? ' checked' : ''} aria-label="${E(x.name)}">`, `<b>${E(x.name)}</b> <span class="t1m">${E(x.code)}</span>`, E(T1_TYPES[x.type].split(' (')[0]), x.counts ? 'Yes' : 'No', `<select name="t_${x.id}">${stfOpts(teacherOf(x.id))}</select>`]);
      const others = names.filter((c) => c !== cls);
      const glance = names.map((c) => [`<b>${E(c)}</b>`, (db.csub[c] || []).length, E((db.csub[c] || []).map((id) => (db.subs.find((x) => x.id === id) || {}).name).filter(Boolean).join(', ') || 'None'), btn('csopen', c, 'Open')]);
      return `<div class="card"><h3>Subjects for one class</h3><p class="t1m">Pick a class, tick the subjects it takes, and choose who teaches each one. Streams of the same class (for example Blue and Gold) share this list.</p>
        <label>Class<select data-u="csc">${opt(names, cls)}</select></label>
        <form data-k="csave"><input type="hidden" name="cls" value="${E(cls)}">
          ${subs.length ? tb(['Taken', 'Subject', 'Type', 'Counts toward totals', 'Teacher'], rows) : '<p>No subjects yet. Add them on the School subject list tab or use a starter set.</p>'}
          <div class="t1b" style="margin-top:8px"><button class="pb">Save ${E(cls)}</button>${btn('sbtab', 'list', 'Add a new subject')}</div></form></div>
      <div class="card"><h3>Save time</h3>
        <form data-k="ccopy" class="t1b" style="align-items:end"><input type="hidden" name="cls" value="${E(cls)}"><label style="margin:0">Copy the list from<select name="from">${opt(others, others[0] || '')}</select></label><button class="ob">Copy to ${E(cls)}</button></form>
        <div class="t1b" style="margin-top:8px">${btn('cslevel', cls, 'Use ' + E(cls) + "'s list for every " + E((SEC[secOf(cls)] || {}).n || 'level') + ' class')}</div></div>
      <div class="card"><h3>All classes at a glance</h3>${tb(['Class', 'Subjects', 'Which', ''], glance)}</div>`;
    };

    P.subs = () => {
      const tab = ui.sbt === 'list' ? 'list' : 'cls';
      const tabs = `<div class="t1b" style="margin:6px 0 12px">${btn('sbtab', 'cls', 'Subjects by class', tab === 'cls' ? 'pb' : 'ob')}${btn('sbtab', 'list', 'School subject list', tab === 'list' ? 'pb' : 'ob')}</div>`;
      return hd('Subjects', 'Each class has its own subjects. They appear in marks, report cards and forms.') + tabs + (tab === 'list' ? listPanel() : classPanel());
    };

    P.trm = () => {
      const t = db.terms;
      return hd('Terms and dates', 'Enter the dates for ' + t.y + '. Report cards use them to show when the next term begins.') + `
      <div class="card"><form data-k="trm"><div class="t1g">${t.list.map((x, i) => `<div><h4 style="margin:0 0 6px">${E(x.n)}</h4><label>Starts<input type="date" name="s${i}" value="${E(x.s)}"></label><label>Ends<input type="date" name="e${i}" value="${E(x.e)}"></label></div>`).join('')}
        <div><h4 style="margin:0 0 6px">Next year</h4><label>Term 1 begins<input type="date" name="next1" value="${E(t.next1)}"></label></div></div>
        <div class="t1b" style="margin-top:10px"><button class="pb">Save dates</button></div></form>
        <p class="t1m">Current term: <b>${E(db.term.n)} ${E(db.term.y)}</b>. Next term begins: <b>${E(T1.nextBegins() || 'not entered yet')}</b>.</p></div>`;
    };

    P.secu = () => {
      if (ui.rc) return hd('Security', 'Recovery code') + T1.rcScreen(true);
      const r = db.rcv, set = r && (r.h || r.p);
      return hd('Security', 'Protect the school\'s accounts.') + `<div class="card"><h3>Recovery code</h3>
        <p>${set ? 'A recovery code was created on <b>' + E(r.at) + '</b>. Keep it safe: it is the only way to reset PINs when the head teacher forgets theirs.' : '<b>No recovery code yet.</b> Create one now. Without it, a forgotten PIN can only be fixed by the head teacher giving a new PIN.'}</p>
        <div class="t1b">${btn('rcnew', '', set ? 'Create a new recovery code' : 'Create recovery code', 'pb')}</div>
        <p class="t1m">Creating a new code stops the old one working. Teachers who forget their PIN should ask the head teacher to give them a new PIN under Access PINs.</p></div>`;
    };

    const go = () => render();
    Object.assign(ACT, {
      sbtab: (t) => { ui.sbt = t.dataset.r; go(); }, csopen: (t) => { ui.csc = t.dataset.r; ui.sbt = 'cls'; go(); },
      cslevel: (t) => { const n = T1.applyLevel(t.dataset.r); tst(n ? 'Done: ' + n + ' other classes now use this list.' : 'There are no other classes in this level.'); go(); },
      subedit: (t) => { ui.sbe = t.dataset.r; ui.sbt = 'list'; go(); }, subcancel: () => { ui.sbe = null; go(); },
      subup: (t) => { T1.moveSub(t.dataset.r, -1); go(); }, subdn: (t) => { T1.moveSub(t.dataset.r, 1); go(); },
      subarch: (t) => { T1.archSub(t.dataset.r, true); tst('Subject archived.'); go(); }, subunarch: (t) => { T1.archSub(t.dataset.r, false); go(); },
      subdel: (t) => { const s = db.subs.find((x) => x.id === t.dataset.r); if (s) ask('Delete ' + s.name + '?', 'This removes the subject. Subjects that already have marks cannot be deleted.', false, () => { const e = T1.delSub(s.id); tst(e || 'Subject deleted.'); go(); }); },
      subset: (t) => { const n = T1.addSet(t.dataset.r); tst(n ? n + ' subjects added.' : 'You already have all of these.'); go(); },
      tsadel: (t) => { db.tsa = db.tsa.filter((a) => a.id !== t.dataset.r); go(); },
      exmdel: (t) => { const e = T1.delExam(t.dataset.r); tst(e || 'Assessment removed.'); go(); },
      rcnew: () => ask('Create a new recovery code?', 'The old code will stop working. You will see the new code once.', false, async () => { await T1.newCode(); go(); }),
      rcdone: () => { ui.rc = null; go(); }, rcprint: () => print(),
      rccopy: () => { if (navigator.clipboard) navigator.clipboard.writeText(ui.rc || ''); tst('Copied.'); },
    });
  },

  /** Called by the main script after the saved data is loaded. `first` is true on a brand-new install. */
  boot(first) {
    T1.migrate(); T1.install(); T1.sync();
    if (first && window.schoolway) { ui.role = 'w'; ui.w = 1; }      // a new school goes straight to the setup wizard
  },
};

window.T1 = T1;   // the page's form handler looks the module up on window
