'use strict';
/* Report card details: what teachers write about a learner. Term items are kept per term; birth date and gender stay with the learner. */
window.LearnerDetails = { boot() {
  db.extra = db.extra || {}; db.remarks = db.remarks || {};
  MENU.splice(MENU.findIndex((m) => m[0] === 'mk') + 1, 0, ['det', 'Report card details', 'doc']);
  G.det = G.mk; LITE.push('det');
  const READY = ['Excellent work. Keep it up.', 'Good performance. Aim higher.', 'Fair. Practise more at home.', 'Needs more effort and support.', 'Well behaved and hardworking.'];
  const key = (id) => db.term.n + '|' + db.term.y + '|' + id;
  P.det = () => {
    const cls = ui.detc && CL().includes(ui.detc) ? ui.detc : CL()[0]; ui.detc = cls;
    const names = SU(); if (!names.includes(ui.dets)) ui.dets = names[0];
    const box = (id, f, v, more) => '<input data-det="' + id + '|' + f + '" value="' + E(v || '') + '"' + (more || '') + '>';
    const rows = db.stu.filter((s) => s.cls === cls).map((s) => {
      const x = db.extra[s.id] || {}, r = db.remarks[key(s.id)] || {};
      const absent = Object.keys(db.att).filter((k) => k.endsWith('|' + s.id) && db.att[k] === 'Absent').length;
      return [E(s.name),
        box(s.id, 'dob', x.dob, ' type="date"'),
        '<select data-det="' + s.id + '|sex">' + opt(['', 'F', 'M'], x.sex || '') + '</select>',
        box(s.id, 'present', r.present, ' type="number" min="0"'),
        box(s.id, 'absent', r.absent, ' type="number" min="0" placeholder="' + (absent ? 'register: ' + absent : '') + '"'),
        box(s.id, 'conduct', r.conduct), box(s.id, 'tc', r.tc, ' list="ready"'), box(s.id, 'hc', r.hc, ' list="ready"'),
        box(s.id, 'cm', (r.cm || {})[ui.dets])];
    });
    return hd('Report card details', 'What you type here prints on report cards made in the Studio. ' + E(db.term.n + ' ' + db.term.y) + '.') +
      '<datalist id="ready">' + READY.map((c) => '<option value="' + E(c) + '">').join('') + '</datalist>' +
      '<div class="card"><div class="st"><label>Class<select data-u="detc">' + opt(CL(), cls) + '</select></label><label>Subject comment for<select data-u="dets">' + opt(names, ui.dets) + '</select></label></div>' +
      tb(['Learner', 'Date of birth', 'Gender', 'Days present', 'Days absent', 'Conduct', 'Class teacher comment', 'Head teacher comment', E(ui.dets || '') + ' comment'], rows, 'No learners in this class.') + '</div>';
  };
  document.addEventListener('change', (e) => {
    const d = e.target.dataset.det; if (!d || lv('det') !== 2) return;
    const [id, f] = d.split('|'), v = e.target.value.trim().slice(0, 160);
    if (f === 'dob' || f === 'sex') (db.extra[id] = db.extra[id] || {})[f] = v;
    else {
      const r = db.remarks[key(id)] = db.remarks[key(id)] || {};
      if (f === 'cm') (r.cm = r.cm || {})[ui.dets] = v; else r[f] = v;
    }
    logit('Updated report card details'); tst('Saved');
  });
} };
