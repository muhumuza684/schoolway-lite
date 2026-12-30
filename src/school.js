'use strict';
/* 0.10.0: learner and parent sign-in, automatic sign-out, school-set grades, consent and personal data. */
window.School = {
  typeOf(secs) {
    const k = ['nur', 'pri', 'sec'].filter((x) => secs.includes(x)).join('+');
    return { nur: 'nur', pri: 'pri', sec: 'sec', 'nur+pri': 'np', 'pri+sec': 'ps', 'nur+sec': 'ns', 'nur+pri+sec': 'all' }[k] || db.type;
  },

  /* ---------- sign-in ---------- */
  normId(id) {
    const m = String(id || '').trim().toUpperCase().replace(/\s+/g, '').match(/^(?:J-?)?(STU|PAR|STF)-?(\d{1,6})$/);
    return m ? 'J-' + m[1] + '-' + m[2].padStart(4, '0') : String(id || '').trim().toUpperCase();
  },
  familyScreen() {
    return '<div class="lg"><div class="card" style="text-align:center"><h1>Learner or parent</h1><p class="mut">Use the ID and PIN on your slip from the school.</p>' +
      '<form data-k="login" style="text-align:left"><label>ID<input name="id" placeholder="STU-0001 or PAR-0001" autocomplete="off" required></label>' +
      '<label>6-digit PIN<input name="pin" type="password" inputmode="numeric" maxlength="6" autocomplete="off" required></label><button class="pb">Sign in</button></form>' +
      '<p><button class="ob" data-a="lgm" data-r="pick">' + ic('back') + ' Staff sign-in</button></p></div></div>';
  },

  /* ---------- automatic sign-out on a shared computer ---------- */
  IDLE: { family: 2 * 60e3, staff: 15 * 60e3 },
  last: Date.now(),
  touch() { School.last = Date.now(); },
  async tick() {
    if (db.demo || !['a', 's', 'p'].includes(ui.role)) return School.touch();
    const limit = ui.role === 'a' ? School.IDLE.staff : School.IDLE.family;
    if (Date.now() - School.last < limit) return;
    School.touch();
    if (window.SW_flush) await window.SW_flush();
    ui.dlg = null; ui.role = null; ui.user = null; ui.lg = 'pick'; ui.pn = ''; ui.cur = 'ov'; render();
    tst('Signed out because nobody was using Schoolway.');
  },

  /* ---------- grades and boundaries ---------- */
  SCALES: [['nur', 'nur', 'Nursery: developmental levels'], ['pri', 'ple', 'Primary: PLE grades'], ['sec', 'cbc', 'S1 to S4: competency grades'], ['sec', 'alv', 'S5 and S6: A-level grades']],
  ALEVEL: [['A', 80, 100, 'Excellent'], ['B', 70, 79.99, 'Very good'], ['C', 60, 69.99, 'Good'], ['D', 55, 59.99, 'Fair'], ['E', 50, 54.99, 'Pass'], ['O', 40, 49.99, 'Subsidiary pass'], ['F', 0, 39.99, 'Fail']],
  gradeCard(key, title) {
    const can = lv('gr') === 2, rows = db[key].map((r) => [r[0], r[1], r[3]]);
    for (let i = 0; i < ((ui.more || {})[key] || 0); i++) rows.push(['', '', '']);
    const box = (name, v, extra) => '<input name="' + name + '" value="' + E(String(v)) + '"' + (can ? '' : ' disabled') + extra + '>';
    return '<form class="card" data-k="scale"><h3>' + title + '</h3><input type="hidden" name="key" value="' + key + '">' +
      tb(['Grade', 'Lowest mark', 'Highest mark', 'Descriptor'], rows.map((r, i) => [box('g' + i, r[0], ' style="width:90px"'), box('m' + i, r[1], ' type="number" step="0.01" min="0" max="100"'), db[key][i] ? String(db[key][i][2]) : '-', box('d' + i, r[2], '')]), '') +
      (can ? '<p class="mut">Clear a grade name to remove that row.</p><button class="pb">Save these grades</button> <button type="button" class="ob" data-a="scaleadd" data-r="' + key + '">Add a grade</button>' : '') + '</form>';
  },
  saveScale(r) {
    const rows = [];
    for (let i = 0; r['g' + i] !== undefined; i++) {
      const g = r['g' + i].trim(); if (!g) continue;
      const raw = String(r['m' + i]).trim(), min = Number(raw);
      if (raw === '' || !(min >= 0 && min <= 100)) return tst('Give ' + g + ' a lowest mark from 0 to 100.');
      rows.push([g, min, 0, r['d' + i].trim()]);
    }
    if (rows.length < 2) return tst('Keep at least two grades.');
    if (new Set(rows.map((x) => x[0].toLowerCase())).size !== rows.length) return tst('Two grades have the same name.');
    if (new Set(rows.map((x) => x[1])).size !== rows.length) return tst('Two grades start at the same mark.');
    rows.sort((a, b) => b[1] - a[1]);
    if (rows[rows.length - 1][1] !== 0) return tst('The last grade must start at 0, so every mark has a grade.');
    rows.forEach((x, i) => { x[2] = i ? +(rows[i - 1][1] - 0.01).toFixed(2) : 100; });
    db[r.key] = rows; if (ui.more) delete ui.more[r.key];
    logit('Changed grade boundaries (' + r.key + ')'); tst('Grades saved. Report cards use them now.'); render();
  },

  /* ---------- consent and personal data ---------- */
  officer() { db.dpo = db.dpo || { name: '', tel: '', reg: '', until: '' }; return db.dpo; },
  noConsent() { return db.stu.filter((s) => !s.cn); },
  regWarning() {
    const d = School.officer();
    if (!d.reg) return 'No data protection registration number is recorded.';
    if (d.until && d.until < td()) return 'The data protection registration expired on ' + d.until + '.';
    return '';
  },
  notice() {
    const d = School.officer();
    return '<p><b>What we keep:</b> the learner\'s name, class, date registered, ID numbers, parent or guardian name and phone, fees and payments, attendance and marks.</p>' +
      '<p><b>Why:</b> to run the school, collect fees, teach and report progress.</p><p><b>Who sees it:</b> only staff whose job needs it. Parents and learners see only their own records.</p>' +
      '<p><b>Where it is kept:</b> on the school\'s own computer and its backups.</p><p><b>How long:</b> while the learner is at the school, and afterwards only as long as the law or unpaid fees require.</p>' +
      '<p><b>Your rights:</b> you may ask to see, correct or delete your child\'s details, or withdraw consent. Ask ' + (d.name ? E(d.name) + (d.tel ? ' (' + E(d.tel) + ')' : '') : 'the Head Teacher') + '. You may also complain to the Personal Data Protection Office.</p>';
  },
  page() {
    const d = School.officer(), miss = School.noConsent(), cls = ui.prc && CL().includes(ui.prc) ? ui.prc : CL()[0];
    const list = db.stu.filter((s) => s.cls === cls), gone = (db.left || []).filter((s) => !s.erased), warn = School.regWarning();
    const field = (n, l, v, t) => '<label>' + l + '<input name="' + n + '" type="' + (t || 'text') + '" value="' + E(v || '') + '"></label>';
    return hd('Privacy & consent', 'Consent from parents, and the school\'s duties over personal data.', '<button class="ob nb" data-a="pcf">' + ic('print') + ' Print consent forms for this class</button>') +
      (warn ? '<div class="card"><p><b>' + warn + '</b> Schools that keep personal data must register with the Personal Data Protection Office.</p></div>' : '') +
      '<div class="card"><h3>Consent record</h3><p><b>' + miss.length + '</b> of ' + db.stu.length + ' learners have no signed consent recorded.</p><label>Class<select data-u="prc">' + opt(CL(), cls) + '</select></label>' +
      tb(['Learner', 'Signed form received', 'Their data'], list.map((x) => [E(x.name) + '<br><small class="mut">' + x.id + '</small>', '<input type="checkbox" data-cn="' + x.id + '"' + (x.cn ? ' checked' : '') + '> ' + (x.cn || ''), '<button class="ob nb" data-a="pexp" data-r="' + x.id + '">Download</button>']), 'No learners in this class.') + '</div>' +
      '<form class="card" data-k="dpo"><h3>Who is responsible</h3>' + field('name', 'Data protection officer', d.name) + field('tel', 'Officer phone', d.tel) + field('reg', 'Registration number (Personal Data Protection Office)', d.reg) + field('until', 'Registration valid until', d.until, 'date') + '<button class="pb">Save</button></form>' +
      '<div class="card"><h3>Privacy notice</h3>' + School.notice() + '<small>A starting text based on the Data Protection and Privacy Act, 2019. Ask a lawyer to check it for your school.</small></div>' +
      '<div class="card"><h3>Learners who have left</h3><p class="mut">Remove names and contacts you no longer need. Money records stay. Older backups still hold the details.</p>' +
      tb(['Learner', 'Class', 'Left on', ''], gone.map((x) => [E(x.name), x.cls, x.lt || '-', '<button class="ob nb" data-a="perase" data-r="' + x.id + '">Remove personal details</button>']), 'Nobody has left.') + '</div>' +
      '<div class="pf">' + list.map((x) => '<div style="page-break-after:always;padding:24px"><h2>' + E(db.prof.name) + ': parent or guardian consent</h2>' + School.notice() +
        '<p>I, ______________________________, parent or guardian of <b>' + E(x.name) + '</b> (' + x.cls + ', ' + x.id + '), have read this notice and agree that the school may keep and use these details for the purposes above.</p>' +
        '<p>Signature: ______________ &nbsp; Phone: ______________ &nbsp; Date: ____________</p></div>').join('') + '</div>';
  },
  /** Everything held about one learner, for a parent who asks. */
  record(id) {
    const s = db.stu.concat(db.left || []).find((x) => x.id === id); if (!s) return '';
    const { pin: _p, pinh: _h, fails: _f, lk: _l, ...who } = s;
    const rows = [['Section', 'Item', 'Value']];
    Object.entries(who).forEach(([k, v]) => rows.push(['Details', k, typeof v === 'object' ? JSON.stringify(v) : v]));
    (db.par || []).filter((p) => (p.kids || []).includes(id)).forEach((p) => rows.push(['Parent', p.name, p.ph || '']));
    db.pay.filter((p) => p.sid === id).forEach((p) => rows.push(['Payment', p.d + ' ' + p.rc + (p.v ? ' (voided)' : ''), p.amt]));
    Object.keys(db.mk).filter((k) => k.endsWith('|' + id)).forEach((k) => rows.push(['Mark', k.split('|').slice(0, 3).join(' '), db.mk[k]]));
    Object.keys(db.att).filter((k) => k.endsWith('|' + id)).forEach((k) => rows.push(['Attendance', k.split('|')[0], db.att[k]]));
    return rows.map((r) => r.map((v) => { let t = String(v ?? ''); if (/^[=+\-@]/.test(t)) t = "'" + t; return '"' + t.replace(/"/g, '""') + '"'; }).join(',')).join('\r\n');
  },
  erase(id) {
    const s = (db.left || []).find((x) => x.id === id); if (!s) return;
    const old = s.name, label = 'Removed learner ' + id;
    Object.assign(s, { name: label, pn: '', par: '', lin: '', code: '', lr: '', erased: td() });
    delete s.pin; delete s.pinh;
    db.par = db.par.filter((p) => { if (!(p.kids || []).includes(id)) return true; p.kids = p.kids.filter((k) => k !== id); return p.kids.length > 0; });
    db.pay.forEach((p) => { if (p.sid === id) p.stu = label; });
    Object.keys(db.mk).forEach((k) => { if (k.endsWith('|' + id)) delete db.mk[k]; });
    Object.keys(db.att).forEach((k) => { if (k.endsWith('|' + id)) delete db.att[k]; });
    (db.hist || []).forEach((t) => t.snap.learners.forEach((l) => { if (l.id === id) Object.assign(l, { name: label, par: '', pn: '', lin: '', notes: [] }); }));
    ['nar', 'dlg'].forEach((k) => { if (db[k]) db[k] = db[k].filter((x) => x.child !== old); });
    db.log.forEach((l) => { l.m = String(l.m).split(old).join(label); if (l.w === old) l.w = label; });
    logit('Removed personal details of ' + id); tst('Personal details removed.'); render();
  },

  /** Asked by the Restore menu. Resolves true only for the head teacher who types their PIN. */
  confirmRestore() {
    if (!SW_exists()) return Promise.resolve(true);
    if (!(ui.role === 'a' && ui.user === db.stf[0]) || document.getElementById('rsask')) return Promise.resolve(false);
    return new Promise((done) => {
      const box = document.createElement('div'); box.id = 'rsask'; box.className = 'ov';
      box.innerHTML = '<form class="card" role="dialog" aria-modal="true"><h3>Restore a backup</h3><p class="mut">This replaces all the school\'s data. Type your PIN to continue.</p><label>Your PIN<input type="password" inputmode="numeric" maxlength="6" autocomplete="off"></label><button class="pb">Continue</button> <button type="button" class="ob">Cancel</button></form>';
      document.body.appendChild(box);
      const end = (v) => { box.remove(); done(v); };
      box.querySelector('button.ob').onclick = () => end(false);
      box.querySelector('form').onsubmit = async (e) => {
        e.preventDefault(); e.stopPropagation();
        const me = ui.user, pn = box.querySelector('input').value;
        if (lockLeft(me)) { tst('Too many wrong tries. Try again later.'); return end(false); }
        if (await pinOk(me, pn)) { clearFail(me); return end(true); }
        noteFail(me); tst('Wrong PIN.'); box.querySelector('input').value = '';
      };
      box.querySelector('input').focus();
    });
  },

  boot() {
    window.SW_confirmRestore = School.confirmRestore;
    db.alv = db.alv || School.ALEVEL.map((r) => r.slice());
    School.officer();
    const staffLogin = login;
    login = function () {
      if (ui.lg === 'fam') return School.familyScreen();
      const h = staffLogin.apply(this, arguments);
      return db.demo || ui.lg === 'fgt' ? h : h.replace(/<\/div><\/div>$/, '<p><button class="ob" style="width:100%;justify-content:center" data-a="lgm" data-r="fam">Learner or parent sign-in</button></p></div></div>');
    };
    const signIn = auth;
    auth = function (id, pn) { School.touch(); return signIn(School.normId(id), pn); };

    ['pointerdown', 'keydown', 'wheel'].forEach((e) => addEventListener(e, School.touch, { capture: true, passive: true }));
    window.SW_touch = School.touch;
    setInterval(School.tick, 5000);

    P.gr = () => hd('Grading Setup', 'Set your own grades and boundaries. Report cards follow them.') +
      School.SCALES.filter((s) => db.secs.includes(s[0])).map((s) => School.gradeCard(s[1], s[2])).join('') +
      (db.secs.includes('pri') ? '<div class="card"><h3>Primary divisions (total of the four core grades)</h3>' + tb(['Division', 'Lowest total', 'Highest total'], db.div.map((r, i) => [r[0], ...[1, 2].map((j) => '<input type="number" value="' + r[j] + '" data-g="div|' + i + '|' + j + '"' + (lv('gr') === 2 ? '' : ' disabled') + '>')]), '') + '</div>' : '') +
      (db.secs.includes('sec') ? '<div class="card"><h3>Secondary final mark</h3><p>Set each exam\'s weight under Examination Papers. The final mark follows those weights.</p></div>' : '');

    LITE.push('priv'); G.priv = 1;
    P.priv = School.page;
    ACT.scaleadd = (t) => { ui.more = ui.more || {}; ui.more[t.dataset.r] = (ui.more[t.dataset.r] || 0) + 1; render(); };
    ACT.pexp = (t) => {
      if (lv('priv') !== 2) return tst('Your role cannot do that.');
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\uFEFF' + School.record(t.dataset.r)], { type: 'text/csv' })); a.download = t.dataset.r + '-record.csv'; a.click();
      logit('Downloaded the record of ' + t.dataset.r);
    };
    ACT.perase = (t) => {
      if (lv('priv') !== 2) return tst('Your role cannot do that.');
      ask('Remove personal details?', 'Name, contacts, marks and attendance of this leaver are deleted. This cannot be undone.', false, () => School.erase(t.dataset.r));
    };
  },

  form(k, r) {
    if (k === 'scale') { if (lv('gr') === 2) School.saveScale(r); else tst('Your role cannot do that.'); return true; }
    if (k === 'dpo') { db.dpo = { name: r.name.trim(), tel: r.tel.trim(), reg: r.reg.trim(), until: r.until }; logit('Updated data protection details'); tst('Saved.'); render(); return true; }
    return false;
  },
};
