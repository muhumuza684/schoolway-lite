'use strict';
/* 0.5.0: every term is kept, payments follow the learner ID, promotion only moves up one class. */
window.Records = {
  everyone() { return db.stu.concat(db.left || []); },
  label(s) { return s.name + ' · ' + s.cls + ' · ' + s.id; },
  /** Freeze the term now on screen. Old report cards reprint from this copy. */
  keep(marksOnly) { return Marks.indexed(() => Records.keep0(marksOnly)); },
  keep0(marksOnly) {
    const snap = window.SW_snapshot(), sum = {};
    if (marksOnly) { Object.assign(snap, marksOnly); snap.learners.forEach((l) => { l.due = l.opening = l.paid = 0; l.pays = []; }); }
    db.stu.forEach((s) => {
      const took = Marks.takes(s), names = SUC(s.cls).filter((n) => took.includes(n)), got = names.map((n) => Marks.final(s, n)).filter((v) => v !== null);
      if (!got.length) return;
      const total = got.reduce((a, b) => a + b, 0), full = got.length === names.length;
      sum[s.id] = [full ? total : 'Incomplete', full ? Math.round(total / names.length) : '-'];
    });
    db.hist.push({ y: snap.year, n: snap.term, at: td(), mk: db.mk, att: marksOnly ? {} : db.att, snap, sum });
  },
  previousTerm() {
    const n = +db.term.n.slice(-1), max = db.type === 'ter' ? 2 : 3, word = db.term.n.slice(0, -1);
    return n > 1 ? { term: word + (n - 1), year: db.term.y } : { term: word + max, year: db.term.y - 1 };
  },
  async nextTerm() {
    try { if (window.schoolway) await window.schoolway.safety('before-new-term'); }
    catch (e) { return tst('Could not make a backup, so nothing was changed.'); }
    db.nar.forEach((x) => { if (!x.y) x.y = db.term.y; });
    Records.keep();
    Records.everyone().forEach((x) => { db.bf[x.id] = due(x) + bfs(x) - paid(x); });
    (db.left || []).forEach((x) => { x.closed = 1; });              // leavers keep their balance, no new fee
    db.pay.forEach((x) => { if (!x.v) x.old = 1; });
    Records.closeFees();                                            // after the balances, which use this term's fees
    db.mk = {}; db.att = {}; delete db.askMarks; delete db.lastMarks;
    const n = +db.term.n.slice(-1), max = db.type === 'ter' ? 2 : 3, word = db.type === 'ter' ? 'Semester ' : 'Term ';
    db.term = n < max ? { n: word + (n + 1), y: db.term.y } : { n: word + '1', y: +db.term.y + 1 };
    Roles.setYear();
    logit('Started ' + db.term.n + ' ' + db.term.y);
    tst('Now ' + db.term.n + ' ' + db.term.y + '.' + (n === max ? ' Run Academic Promotion next.' : ''));
    render();
  },
  /** Keep this term's fee table, then bring in any fees already set for the next term. */
  closeFees() {
    db.feeh = db.feeh || {};
    db.feeh[db.term.n + ' ' + db.term.y] = db.fee.map((x) => ({ ...x }));
    const next = db.feeNext || [];
    db.fee = db.fee.filter((x) => !next.some((n) => n.cls === x.cls)).concat(next);
    delete db.feeNext;
  },
  form(k, r) {
    if (k !== 'feenext') return false;
    const day = Checks.money(r.day), board = Checks.money(r.board);
    if (!r.cls || String(r.day || '').trim() === '' || day === null || board === null) { tst('Fees must be whole numbers, 0 or more.'); return true; }
    db.feeNext = (db.feeNext || []).filter((x) => x.cls !== r.cls).concat({ cls: r.cls, day, board, inst: r.inst || '1' });
    logit('Set next term fees for ' + r.cls); tst('Saved for next term. This term is unchanged.'); render(); return true;
  },
  feeTable(rows, drop) {
    return tb(['Class', 'Day tuition', 'Boarding extra', ...(drop ? [''] : [])],
      rows.map((x) => [E(x.cls), U(+x.day), U(+x.board), ...(drop ? ['<button type="button" class="ob nb" data-a="feedrop" data-r="' + E(x.cls) + '">Remove</button>'] : [])]));
  },
  targets(a) {
    const next = C[C.indexOf(a) + 1];
    if (a === 'S6' || !next) return ['Completed school'];
    if (a === 'P7') return (db.secs || []).includes('sec') ? [next, 'Completed school'] : ['Completed school'];
    return [next];
  },
  promote(a, b) {
    if (!Records.targets(a).includes(b)) return tst(a + ' can only move to ' + Records.targets(a).join(' or ') + '.');
    if (b !== 'Completed school' && db.stu.some((s) => s.cls === b)) return tst(b + ' still has learners. Move ' + b + ' up first.');
    const ids = db.stu.filter((s) => s.cls === a).map((s) => s.id);
    if (!ids.length) return tst('No learners in ' + a + '.');
    ask('Move ' + ids.length + ' learners from ' + a + ' to ' + b + '?', 'You can undo this afterwards.', false, () => {
      if (b === 'Completed school') {
        const newYear = db.hist.length && db.term.n.slice(-1) === '1';
        db.stu = db.stu.filter((s) => { if (!ids.includes(s.id)) return true; s.lt = td(); s.lr = b; if (newYear) s.closed = 1; db.left.push(s); return false; });
      } else db.stu.forEach((s) => { if (ids.includes(s.id)) s.cls = b; });
      db.lastPro = { a, b, ids }; logit('Promoted ' + a + ' to ' + b); tst(ids.length + ' learners moved.'); render();
    });
  },
  undoPromotion() {
    const p = db.lastPro; if (!p) return;
    if (p.b === 'Completed school') db.left = db.left.filter((s) => { if (!p.ids.includes(s.id)) return true; delete s.lt; delete s.lr; delete s.closed; s.cls = p.a; db.stu.push(s); return false; });
    else db.stu.forEach((s) => { if (p.ids.includes(s.id) && s.cls === p.b) s.cls = p.a; });
    delete db.lastPro; logit('Undid promotion of ' + p.a); tst('Promotion undone.'); render();
  },
  unlinked() { return db.pay.filter((p) => !p.sid && !p.v && !p.old); },
  boot(fresh) {
    if (!Array.isArray(db.hist)) db.hist = [];
    if (!db.fix050) {                              // once, on data made before 0.5.0
      const all = Records.everyone();
      db.pay.forEach((p) => { if (p.sid) return; const m = all.filter((s) => s.name === p.stu); if (m.length === 1) p.sid = m[0].id; });
      if (!fresh && Object.keys(db.mk).length) db.askMarks = 1;   // old versions did not record the term
      db.fix050 = 1;
    }
    const pay = SP.pay;
    pay.f[0] = sel('who', 'Student', () => db.stu.map(Records.label));
    const made = pay.mk;
    pay.mk = (r) => {
      const s = db.stu.find((x) => Records.label(x) === r.who); delete r.who;
      if (s) { r.sid = s.id; r.stu = s.name; }
      made(r);
      if (s) db.notes[db.notes.length - 1].kid = s.id;
    };
    const home = P.ov;
    P.ov = () => {
      let h = '';
      if (db.askMarks && Roles.head()) h += '<div class="card warn"><b>Which term are the saved marks for?</b><p>' + Object.keys(db.mk).length + ' marks were kept when a new term started.</p><button class="ob" data-a="mkcur">' + E(db.term.n + ' ' + db.term.y) + ' (now)</button> <button class="ob" data-a="mkprev">' + E(Records.previousTerm().term + ' ' + Records.previousTerm().year) + '</button></div>';
      const u = Records.unlinked();
      if (u.length && lv('pay') === 2) h += '<div class="card warn"><b>' + u.length + ' payment(s) need a learner.</b><p>More than one learner, or none, has this name. Check the receipt book.</p>' +
        u.map((p) => '<p>' + E(p.rc) + ' · ' + E(p.stu) + ' · ' + U(+p.amt) + ' <select data-link="' + E(p.rc) + '"><option value="">Choose learner</option>' + opt(Records.everyone().map(Records.label), '') + '</select></p>').join('') + '</div>';
      return h + home();
    };
    const page = gen;                                 // the fee page is a form page, so extend it here
    gen = (k) => {
      if (k !== 'fee') return page(k);
      const can = lv('fee') === 2, next = db.feeNext || [], past = Object.keys(db.feeh || {}).reverse();
      const term = past.includes(ui.feet) ? ui.feet : past[0];
      return page(k) +
        '<div class="g2">' + (can ? '<form class="card" data-k="feenext"><h3>Fees for next term</h3><p class="mut">Only if they change. These start when you start the next term.</p>' +
          '<label>Class<select name="cls">' + opt(C, C[0]) + '</select></label><label>Day student tuition (UGX)<input name="day" inputmode="numeric"></label><label>Boarding surcharge (UGX)<input name="board" inputmode="numeric" value="0"></label><label>Instalments<select name="inst">' + opt(['1', '2', '3'], '1') + '</select></label><button class="pb">Save for next term</button></form>' : '') +
        (next.length ? '<div class="card"><h3>Set for next term</h3>' + Records.feeTable(next, can) + '</div>' : '') + '</div>' +
        (past.length ? '<div class="card"><h3>Fees in past terms</h3><label>Term<select data-u="feet">' + opt(past, term) + '</select></label>' + Records.feeTable(db.feeh[term]) + '</div>' : '');
    };
    ACT.feedrop = (t) => { db.feeNext = (db.feeNext || []).filter((x) => x.cls !== t.dataset.r); render(); };
    ACT.mkcur = () => { delete db.askMarks; render(); };
    ACT.mkprev = () => { Records.keep(Records.previousTerm()); db.mk = {}; delete db.askMarks; delete db.lastMarks; tst('Marks moved to the previous term.'); render(); };
    document.addEventListener('change', (e) => {
      const rc = e.target.dataset.link; if (!rc) return;
      const p = db.pay.find((x) => x.rc === rc && !x.sid), s = Records.everyone().find((x) => Records.label(x) === e.target.value);
      if (!p || !s || lv('pay') !== 2) return;
      p.sid = s.id; p.stu = s.name; logit('Linked ' + rc + ' to ' + s.id); tst('Payment linked.'); render();
    });
    P.roll = () => hd('Term rollover', 'Close this term and start the next one.') + '<div class="card"><h3>Now: ' + E(db.term.n + ' ' + db.term.y) + '</h3><p>Starting the next term will:</p><ul><li>back up everything,</li><li>keep this term\'s report cards, so you can reprint them in the Studio,</li><li>start the new term with empty marks,</li><li>carry each learner\'s balance forward.</li></ul><p class="mut">Enter and print all marks first: a closed term cannot be edited.</p>' + (lv('roll') === 2 ? '<button class="pb" data-a="roll">Start next term</button>' : '') + '</div>';
    ACT.roll = () => ask('Close ' + db.term.n + ' ' + db.term.y + '?', 'Its marks and report cards are kept and can no longer be edited.', false, Records.nextTerm);
    P.pro = () => {
      const from = C.filter((c) => db.stu.some((s) => s.cls === c)).reverse(), a = from.includes(ui.proa) ? ui.proa : from[0];
      return hd('Academic Promotion', 'At the start of a new year, move the top class first, then work down.') +
        (a ? '<form class="card" data-k="pro"><h3>Move a class up</h3><label>From<select name="a" data-u="proa">' + opt(from, a) + '</select></label><label>To<select name="b">' + opt(Records.targets(a), Records.targets(a)[0]) + '</select></label><button class="pb">Promote</button></form>' : '<div class="card">No learners to promote.</div>') +
        (db.lastPro ? '<div class="card"><p>Last move: ' + E(db.lastPro.a + ' to ' + db.lastPro.b) + ' (' + db.lastPro.ids.length + ')</p><button class="ob" data-a="unpro">Undo</button></div>' : '');
    };
    ACT.unpro = () => Records.undoPromotion();
    const studio = P.studio;
    P.studio = () => (db.hist.length && db.stu.length
      ? '<label>Term<select data-u="sterm">' + opt(['Current term'].concat(db.hist.map((h) => h.n + ' ' + h.y).reverse()), ui.sterm || 'Current term') + '</select></label>'
      : '') + studio();
  }
};
