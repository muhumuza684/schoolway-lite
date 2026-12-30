'use strict';
/* 0.6.0: BOT/MID/EOT, typed entry, safe uploads, subjects per learner. */
window.Marks = {
  ORDER: ['BOT', 'MID', 'EOT', 'School assessment'],
  exams() { const r = (t) => { const i = Marks.ORDER.indexOf(t); return i < 0 ? 99 : i; }; return db.exm.map((e) => e.title).sort((a, b) => r(a) - r(b)); },
  olevel: (cls) => /^S[1-4]$/.test(cls),
  alevel: (cls) => /^S[56]$/.test(cls),
  weight(title, cls) { const e = db.exm.find((x) => x.title === title) || {}; return Number((Marks.olevel(cls) ? e.wtS ?? e.wt : e.wt) || 0); },
  weights(cls) { return Object.fromEntries(Marks.exams().map((e) => [e, Marks.weight(e, cls)])); },
  value(exam, cls, sub, id) { return db.mk[[exam, cls, sub, id].join('|')]; },
  ix: null,
  /** Look things up once, not once per learner: large schools stay quick. */
  indexed(fn) {
    if (Marks.ix) return fn();
    const ix = { any: new Set(), loose: new Map(), pay: new Map() };
    for (const k in db.mk) { const p = k.split('|'); ix.any.add(p[2] + '|' + p[3]); ix.loose.set(p[0] + '|' + p[2] + '|' + p[3], db.mk[k]); }
    PAY().forEach((p) => { if (!ix.pay.has(p.sid)) ix.pay.set(p.sid, []); ix.pay.get(p.sid).push(p); });
    Marks.ix = ix; try { return fn(); } finally { Marks.ix = null; }
  },
  any(s, sub) { if (Marks.ix) return Marks.ix.any.has(sub + '|' + s.id); return Object.keys(db.mk).some((k) => { const p = k.split('|'); return p[2] === sub && p[3] === s.id; }); },
  /** Final mark: every weighted exam must be there. */
  final(s, sub) {
    let total = 0, sum = 0;
    for (const e of Marks.exams()) {
      const w = Marks.weight(e, s.cls); if (!w) continue;
      let v = Marks.value(e, s.cls, sub, s.id);
      if (v === undefined && Marks.ix) v = Marks.ix.loose.get(e + '|' + sub + '|' + s.id);
      else if (v === undefined) { const k = Object.keys(db.mk).find((x) => { const p = x.split('|'); return p[0] === e && p[2] === sub && p[3] === s.id; }); v = k && db.mk[k]; }
      if (v === undefined || v === 'ABS') return null;
      total += +v * w; sum += w;
    }
    return sum ? Math.round(total / sum) : null;
  },
  classSubs(cls) { return T1_examined(cls); },
  /** The subjects on this learner's report card. */
  takes(s) {
    const all = Marks.classSubs(s.cls), chosen = (db.combo || {})[s.id];
    if (Marks.alevel(s.cls)) {
      if (chosen && chosen.length) return all.filter((x) => chosen.includes(x.id) || x.name === 'General Paper').map((x) => x.name);
      return all.filter((x) => x.name === 'General Paper' || Marks.any(s, x.name)).map((x) => x.name);
    }
    return all.filter((x) => x.type !== 'optional' || Marks.any(s, x.name)).map((x) => x.name);
  },
  csv(text) {
    const first = text.split(/\r?\n/)[0] || '', d = first.includes('\t') ? '\t' : first.includes(';') && !first.includes(',') ? ';' : ',';
    const rows = [[]]; let cell = '', q = false;
    text = text.replace(/^\uFEFF/, '');
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
      else if (c === '"' && !cell.trim()) { q = true; cell = ''; }
      else if (c === d) { rows[rows.length - 1].push(cell.trim()); cell = ''; }
      else if (c === '\n') { rows[rows.length - 1].push(cell.trim()); rows.push([]); cell = ''; }
      else cell += c;
    }
    rows[rows.length - 1].push(cell.trim());
    return rows.filter((r) => r.some((x) => x));
  },
  clean(v) { v = String(v ?? '').trim(); if (!v) return ''; if (/^abs(ent)?$/i.test(v)) return 'ABS'; const n = Number(v); return n >= 0 && n <= 100 && /^\d+(\.\d+)?$/.test(v) ? String(n) : null; },
  match(id, name, list) {
    const norm = (x) => String(x || '').toLowerCase().replace(/[,.]/g, ' ').split(/\s+/).filter(Boolean).join(' ');
    if (id) { const s = list.find((x) => x.id.toLowerCase() === id.toLowerCase()); if (s) return { s }; }
    const hit = list.filter((x) => norm(x.name) === norm(name || id));
    return hit.length === 1 ? { s: hit[0] } : { why: hit.length ? 'Two learners have this name: use the ID' : 'No learner with this ID or full name' };
  },
  /** Turn a file into changes, or a message saying why it was refused. */
  read(text, cls, sub, list, oneExam) {
    let rows = Marks.csv(text); if (!rows.length) return { error: 'The file is empty.' };
    const low = (x) => x.toLowerCase(), exams = Marks.exams();
    const headed = rows[0].some((h) => ['id', 'name', 'mark'].includes(low(h)) || exams.some((e) => low(e) === low(h)));
    let idAt = -1, nameAt = 0, cols = [{ at: 1, exam: oneExam }];
    if (headed) {
      const head = rows.shift(); idAt = -1; nameAt = -1; cols = [];
      const bad = [];
      head.forEach((h, at) => {
        const e = exams.find((x) => low(x) === low(h));
        if (low(h) === 'id') idAt = at; else if (/^(name|student|learner)( name)?$/i.test(h)) nameAt = at;
        else if (low(h) === 'mark') cols.push({ at, exam: oneExam }); else if (e) cols.push({ at, exam: e }); else if (h) bad.push(h);
      });
      if (bad.length) return { error: 'Column not recognised: ' + bad.join(', ') + '. Use ID, Name, Mark, ' + exams.join(', ') + '.' };
      if ((idAt < 0 && nameAt < 0) || !cols.length) return { error: 'The file needs an ID or Name column and a marks column.' };
      if (new Set(cols.map((c) => c.exam)).size !== cols.length) return { error: 'Two columns are for the same exam.' };
    } else if (rows.some((r) => r.length !== 2)) return { error: 'Add a heading row (ID, Name, ' + exams.join(', ') + ') when there are more than two columns.' };
    const changes = [], problems = [], seen = new Set();
    rows.forEach((r) => {
      const who = (idAt >= 0 && r[idAt]) || r[nameAt] || '', m = Marks.match(idAt >= 0 ? r[idAt] : r[nameAt], nameAt >= 0 ? r[nameAt] : '', list);
      if (!m.s) return problems.push([who, m.why]);
      cols.forEach((c) => {
        const v = Marks.clean(r[c.at]); if (v === '') return;
        if (v === null) return problems.push([who, c.exam + ': "' + r[c.at] + '" is not a mark (0 to 100, or ABS)']);
        const key = [c.exam, cls, sub, m.s.id].join('|');
        if (seen.has(key)) return problems.push([who, c.exam + ': listed twice']);
        seen.add(key); changes.push({ key, name: m.s.name, exam: c.exam, old: db.mk[key], v });
      });
    });
    return { changes: changes.filter((c) => c.old !== c.v), problems };
  },
  apply(changes, what) {
    db.lastMarks = changes.map((c) => ({ key: c.key, old: c.old === undefined ? null : c.old }));
    changes.forEach((c) => { if (c.v === '') delete db.mk[c.key]; else db.mk[c.key] = c.v; });
    logit(what + ': ' + changes.length + ' marks'); tst(changes.length + ' marks saved.'); render();
  },
  upgrade() {
    db.combo = db.combo || {};
    if (db.fix060) return;
    const add = (title, wt) => { if (!db.exm.some((x) => x.title.toLowerCase() === title.toLowerCase())) db.exm.push({ title, wt }); };
    add('BOT', 0); add('MID', 0); add('EOT', 0);
    Object.keys(db.mk).forEach((k) => {                          // one-mark sheets from older versions are end of term
      const p = k.split('|'); if (p[0] !== 'Term marks') return;
      p[0] = 'EOT'; const to = p.join('|'); if (db.mk[to] === undefined) { db.mk[to] = db.mk[k]; delete db.mk[k]; }
    });
    if (!db.exm.some((x) => +x.wt > 0)) db.exm.find((x) => x.title === 'EOT').wt = 100;
    if ((db.secs || []).includes('sec')) { add('School assessment', 0); T1.addSet('al'); }
    db.fix060 = 1;
  },
  boot() {
    const starter = T1.starter; T1.starter = function () { starter.call(T1); if ((db.secs || []).includes('sec')) T1.addSet('al'); db.combo = {}; delete db.lastMarks; db.exm = []; db.fix060 = 0; Marks.upgrade(); };
    if (db.setup || db.stf.length) Marks.upgrade(); else db.combo = db.combo || {};

    const inClass = () => db.stu.filter((s) => s.cls === ui.mkc);
    const taking = (sub) => inClass().filter((s) => !Marks.alevel(s.cls) || !((db.combo[s.id] || []).length) || Marks.takes(s).includes(sub));
    P.mk = () => {
      if (!CL().includes(ui.mkc)) ui.mkc = CL()[0];
      if (!SUT(ui.mkc).includes(ui.mks)) ui.mks = SUT(ui.mkc)[0];
      const exams = Marks.exams(), L = taking(ui.mks), p = ui.mkp, sec = (db.secs || []).includes('sec');
      if (!exams.includes(ui.mke)) ui.mke = exams.includes('EOT') ? 'EOT' : exams[0];
      let h = hd('Marks', 'Type marks or upload a file. Use ABS for a learner who was absent.') +
        '<div class="card"><div class="st"><label>Class<select data-u="mkc">' + opt(CL(), ui.mkc) + '</select></label><label>Subject<select data-u="mks">' + opt(SUT(ui.mkc), ui.mks) + '</select></label></div>' +
        tb(['ID', 'Name'].concat(exams, 'Final'), L.map((s) => [s.id, E(s.name)].concat(exams.map((e) => '<input style="width:70px" inputmode="decimal" data-m="' + s.id + '" data-e="' + E(e) + '" value="' + E(Marks.value(e, s.cls, ui.mks, s.id) ?? '') + '">'), Marks.final(s, ui.mks) ?? '-')), 'No learners in this class.') +
        '<button class="pb" data-a="mkgrid">Save typed marks</button>' + (db.lastMarks ? ' <button class="ob" data-a="mkundo">Undo last save</button>' : '') + '</div>';
      h += '<div class="card"><h3>Upload a file</h3><div class="st"><label>A column called Mark, or a file with no headings, is for<select data-u="mke">' + opt(exams, ui.mke) + '</select></label><label>File (CSV)<input type="file" id="mkf" accept=".csv,.txt"></label></div><button class="ob" data-a="mktpl">Download a blank sheet for this class</button></div>';
      if (p) h += '<div class="card"><h3>Check before saving: ' + E(p.f) + '</h3>' + (p.error ? '<div class="warn">' + E(p.error) + '</div>' :
        (p.problems.length ? '<div class="warn"><b>' + p.problems.length + ' not saved:</b>' + p.problems.map((x) => '<p>' + E(x[0]) + ' · ' + E(x[1]) + '</p>').join('') + '</div>' : '') +
        (p.changes.some((c) => c.old !== undefined) ? '<div class="warn"><b>' + p.changes.filter((c) => c.old !== undefined).length + ' marks will be replaced.</b></div>' : '') +
        tb(['Learner', 'Exam', 'Old', 'New'], p.changes.map((c) => [E(c.name), E(c.exam), c.old ?? '-', c.v]), 'Nothing new in this file.') +
        (p.changes.length ? '<button class="pb" data-a="mksave">Save ' + p.changes.length + ' marks</button> ' : '')) + '<button class="ob" data-a="mkcancel">Close</button></div>';
      if (Marks.alevel(ui.mkc)) {
        const subs = Marks.classSubs(ui.mkc).filter((x) => x.name !== 'General Paper');
        h += '<div class="card"><h3>Subjects each learner takes (General Paper is always included)</h3>' + inClass().map((s) => '<p><b>' + E(s.name) + '</b><br>' + subs.map((x) => '<label style="display:inline-block;margin-right:10px"><input type="checkbox" data-combo="' + s.id + '" value="' + x.id + '"' + ((db.combo[s.id] || []).includes(x.id) ? ' checked' : '') + '> ' + E(x.name) + '</label>').join('') + '</p>').join('') + '</div>';
      }
      if (Roles.head()) h += '<div class="card"><h3>How the final mark is worked out</h3><p class="mut">Weights in percent. 0 means the exam is shown but not counted.' + (sec ? ' The new O-level usually uses School assessment 20 and EOT 80.' : '') + '</p>' +
        tb(['Exam', sec ? 'All classes except S1 to S4' : 'Weight'].concat(sec ? ['S1 to S4'] : []), exams.map((e) => { const x = db.exm.find((y) => y.title === e), box = (f, v) => '<input type="number" min="0" max="100" style="width:80px" data-wt="' + E(e) + '" data-f="' + f + '" value="' + v + '">'; return [E(e), box('wt', x.wt)].concat(sec ? [box('wtS', x.wtS ?? x.wt)] : []); }), '') + '</div>';
      h += '<div class="card"><h3>Final marks in ' + E(ui.mkc) + '</h3>' + tb(['Subject', 'Complete'], SUT(ui.mkc).map((x) => { const l = taking(x); return [E(x), l.filter((s) => Marks.final(s, x) !== null).length + ' of ' + l.length]; }), '') + '</div>';
      return h;
    };
    ACT.mkgrid = () => {
      if (lv('mk') !== 2) return;
      const changes = [], bad = [];
      document.querySelectorAll('input[data-m][data-e]').forEach((i) => {
        const v = Marks.clean(i.value), key = [i.dataset.e, ui.mkc, ui.mks, i.dataset.m].join('|'), old = db.mk[key];
        if (v === null) { bad.push(i.value); i.style.borderColor = 'red'; } else if (v !== (old ?? '')) changes.push({ key, old, v });
      });
      if (bad.length) return tst('Nothing saved. Not a mark: ' + bad.join(', '));
      if (!changes.length) return tst('No changes.');
      Marks.apply(changes, 'Typed ' + ui.mkc + ' ' + ui.mks);
    };
    ACT.mksave = () => { const p = ui.mkp; if (!p || !p.changes || lv('mk') !== 2) return; ui.mkp = null; Marks.apply(p.changes, 'Uploaded ' + p.f); };
    ACT.mkcancel = () => { ui.mkp = null; render(); };
    ACT.mkundo = () => ask('Undo the last save?', db.lastMarks.length + ' marks go back to what they were.', false, () => {
      db.lastMarks.forEach((c) => { if (c.old === null) delete db.mk[c.key]; else db.mk[c.key] = c.old; }); delete db.lastMarks; tst('Undone.'); render();
    });
    ACT.mktpl = () => {
      const q = (x) => '"' + String(x).replace(/"/g, '""') + '"', a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([[['ID', 'Name'].concat(Marks.exams())].concat(taking(ui.mks).map((s) => [s.id, s.name])).map((r) => r.map(q).join(',')).join('\r\n')], { type: 'text/csv' }));
      a.download = ui.mkc + '-' + ui.mks + '-marks.csv'; a.click();
    };
    document.addEventListener('change', (e) => {
      const t = e.target;
      if (t.id === 'mkf') {
        const f = t.files[0]; if (!f) return;
        const r = new FileReader();
        r.onload = () => { ui.mkp = Object.assign({ f: f.name }, Marks.read(String(r.result), ui.mkc, ui.mks, taking(ui.mks), ui.mke)); render(); };
        r.readAsText(f);
      } else if (t.dataset.u === 'mkc' || t.dataset.u === 'mks') { ui.mkp = null; }
      else if (t.dataset.wt && lv('mk') === 2) {
        const n = Number(t.value), x = db.exm.find((y) => y.title === t.dataset.wt);
        if (!(n >= 0 && n <= 100)) return tst('Use 0 to 100.');
        if (t.dataset.f === 'wt' && x.wtS === undefined && (db.secs || []).includes('sec')) x.wtS = x.wt;
        x[t.dataset.f] = n; render();
      } else if (t.dataset.combo && lv('mk') === 2) {
        db.combo[t.dataset.combo] = [...document.querySelectorAll('input[data-combo="' + t.dataset.combo + '"]:checked')].map((i) => i.value); render();
      }
    });
    const page = P.mk; P.mk = () => Marks.indexed(page);
    /* Nursery notes follow the learner, not the name. */
    const nar = SP.nar; if (nar) {
      const kids = () => db.stu.filter((x) => secOf(x.cls) === 'nur');
      nar.f[0] = sel('who', 'Child', () => kids().map(Records.label));
      const made = nar.mk;
      nar.mk = (r) => { const s = kids().find((x) => Records.label(x) === r.who); delete r.who; if (s) { r.cid = s.id; r.child = s.name; } r.y = db.term.y; r.term = db.term.n; if (made) made(r); };
    }
  },
  notes(s) {
    if (!(db.nar || []).length) return [];
    const unique = Records.everyone().filter((x) => x.name === s.name).length === 1;
    return (db.nar || []).filter((x) => (x.cid ? x.cid === s.id : unique && x.child === s.name) && x.term === db.term.n && (!x.y || x.y === db.term.y)).map((x) => [x.area || '', x.lv || '', x.cm || '']);
  }
};
