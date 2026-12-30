'use strict';
/* 0.7.0: wrong entries are refused with a reason. */
window.Checks = {
  ok: new WeakSet(),
  /** Ugandan numbers, stored as 0XXXXXXXXX. '' stays ''; null means not a phone number. */
  phone(v) {
    const t = String(v || '').replace(/[\s()-]/g, ''); if (!t) return '';
    const m = t.match(/^(?:\+?256|0)([347]\d{8})$/); return m ? '0' + m[1] : null;
  },
  money(v) { const t = String(v ?? '').replace(/[,\s]/g, ''); return t === '' ? 0 : /^\d+$/.test(t) && +t <= 1e9 ? +t : null; },
  stream(v, cls) {
    const t = String(v || '').trim().replace(/\s+/g, ' '); if (!t) return '';
    const own = String((db.cls.find((c) => c.name === cls) || {}).st || '').split(',').map((x) => x.trim());
    return own.concat(ST).find((x) => x.toLowerCase() === t.toLowerCase()) || t[0].toUpperCase() + t.slice(1).toLowerCase();
  },
  everyone: () => db.stu.concat(db.left || []),
  taken(field, v, self, list) { const t = String(v || '').trim().toLowerCase(); return t && (list || Checks.everyone()).find((s) => s !== self && String(s[field] || '').trim().toLowerCase() === t); },
  fullFee(cls, type) { const f = db.fee.find((x) => x.cls === cls); return f ? +f.day + (String(type || '')[0] === 'B' ? +f.board : 0) : 0; },
  level(name) { return /^P[1-7]$/i.test(name) ? 'pri' : /^S[1-6]$/i.test(name) ? 'sec' : SEC.nur.c.some((x) => x.toLowerCase() === name.toLowerCase()) ? 'nur' : ''; },
  nextReceipt() {
    let n = db.pay.length, rc;
    do { rc = 'RCP-' + db.term.y + '-' + String(++n).padStart(3, '0'); } while (db.pay.some((p) => String(p.rc).toLowerCase() === rc.toLowerCase()));
    return rc;
  },
  confirm(f, title, msg) { if (Checks.ok.has(f)) return false; ask(title, msg, false, () => { Checks.ok.add(f); sub(f); }); return true; },
  /** True when the form must not be saved yet. Also tidies the values in r. */
  form(k, r, f) {
    const no = (m) => { tst(m); return true; };
    const self = ui.edit && ui.edit.k === k ? db[k][ui.edit.i] : null;
    for (const key of ['par', 'ph', 'tel']) {
      if (r[key] === undefined || k === 'fgt') continue;
      const parts = String(r[key]).split(key === 'tel' ? /[\/,]/ : /$^/).map(Checks.phone);
      if (parts.includes(null)) return no('"' + r[key] + '" is not a phone number. Use for example 0771234567.');
      r[key] = parts.join(' / ');
    }
    if (k === 'stu') {
      r.name = String(r.name || '').trim().replace(/\s+/g, ' ');
      r.lin = String(r.lin || '').trim(); r.code = String(r.code || '').trim();
      const lin = Checks.taken('lin', r.lin, self), code = Checks.taken('code', r.code, self);
      if (lin) return no('That LIN already belongs to ' + lin.name + ' (' + lin.id + ').');
      if (code) return no('That payment code already belongs to ' + code.name + ' (' + code.id + ').');
      const d = Checks.money(r.disc), full = Checks.fullFee(r.cls, r.type);
      if (d === null) return no('The discount must be a whole number, 0 or more.');
      if (full && d > full && r.full !== 'Yes') return no('The discount is more than the fee of ' + U(full) + '. For a learner who pays nothing, set Full bursary to Yes.');
      r.disc = d; r.st = Checks.stream(r.st, r.cls);
      if (!self && !db.demo) {
        if (!/^Yes/.test(r.consent || '')) return no('Get the parent or guardian\'s signed consent first. Print forms under Privacy & consent.');
        r.cn = td();
      }
      delete r.consent;
    }
    if (k === 'fee') {
      const day = Checks.money(r.day), board = Checks.money(r.board);
      if (day === null || board === null) return no('Fees must be whole numbers, 0 or more.');
      r.day = day; r.board = board;
      const old = db.fee.find((x) => x.cls === r.cls);
      if (old && !self && Checks.confirm(f, 'Replace the fees for ' + r.cls + '?', 'Day ' + U(old.day) + ' becomes ' + U(day) + '. Boarding extra ' + U(old.board) + ' becomes ' + U(board) + '. Closed terms keep their old fees.')) return true;
    }
    if (k === 'cls') {
      r.name = String(r.name || '').trim();
      if (!r.name) return false;
      const lv0 = Checks.level(r.name);
      if (lv0 && !db.secs.includes(lv0)) return no(r.name + ' is not a level this school teaches.');
      if (lv0) r.name = lv0 === 'nur' ? SEC.nur.c.find((x) => x.toLowerCase() === r.name.toLowerCase()) : r.name.toUpperCase();
      if (db.cls.some((c) => c !== self && c.name.toLowerCase() === r.name.toLowerCase())) return no(r.name + ' already exists. Use Edit next to it.');
      r.sec = lv0 || db.secs.find((x) => SEC[x].n === r.lvl); if (r.sec) r.lvl = SEC[r.sec].n;
      r.st = [...new Map(String(r.st || '').split(',').map((x) => x.trim()).filter(Boolean).map((x) => [x.toLowerCase(), Checks.stream(x)])).values()].join(', ');
    }
    if (k === 'pay') {
      const amt = Checks.money(r.amt), bf = Checks.money(r.bf);
      if (!amt || bf === null) return no('Amounts must be whole numbers. The payment must be more than 0.');
      r.amt = amt; r.bf = bf;
      if (!TERMS().includes(r.term)) return no('Choose Term 1, 2 or 3.');
      if (!(Math.abs(+r.yr - db.term.y) <= 1)) return no('The year must be between ' + (db.term.y - 1) + ' and ' + (+db.term.y + 1) + '.');
      r.rc = String(r.rc || '').trim();
      if (r.rc && db.pay.some((p) => String(p.rc).toLowerCase() === r.rc.toLowerCase())) return no('Receipt ' + r.rc + ' has already been used.');
      const s = db.stu.find((x) => Records.label(x) === r.who);
      if (!s) return no('Choose the learner.');
      if (amt > owe(s) + bf && Checks.confirm(f, 'More than the balance', s.name + ' owes ' + U(owe(s) + bf) + '. Record ' + U(amt) + '?')) return true;
      if (!r.rc) r.rc = Checks.nextReceipt();
    }
    if (k === 'reg' && r.cls) r.st = Checks.stream(r.st, r.cls);
    return false;
  },
  /** Learner import: Name, Class, Stream, Day or Boarding, Parent, Phone, LIN. */
  parse(text) {
    const R = Marks.csv(text); if (R[0] && /^(student |learner )?name$/i.test(R[0][0])) R.shift();
    const seen = new Set(db.stu.map((x) => x.name.toLowerCase().replace(/\s+/g, ' ') + '|' + x.cls)), lins = new Set();
    return R.map((r) => {
      const c = C.find((x) => x.toLowerCase() === (r[1] || '').toLowerCase()), name = (r[0] || '').replace(/\s+/g, ' '), ph = Checks.phone(r[5]), lin = r[6] || '';
      const o = { name, cls: c || r[1] || '', st: Checks.stream(r[2], c) || ST[0], type: /board/i.test(r[3] || '') ? 'Boarding Student' : 'Day Student', pn: r[4] || '', par: ph === null ? r[5] : ph, lin, code: '', disc: 0 };
      const key = name.toLowerCase() + '|' + c;
      o.e = !name ? 'Missing name' : !c ? 'Unknown class (put names with commas in quotes)' : ph === null ? 'Bad phone' : lin && (Checks.taken('lin', lin) || lins.has(lin.toLowerCase())) ? 'LIN already used' : seen.has(key) ? 'Likely duplicate' : '';
      if (!o.e) { seen.add(key); if (lin) lins.add(lin.toLowerCase()); }
      return o;
    });
  },
  problems() {
    const out = [], count = {}, seen = {};
    Checks.everyone().forEach((s) => {
      const who = s.name + ' (' + s.id + ')';
      if (Checks.phone(s.par) === null) out.push(who + ': phone "' + s.par + '"');
      if (+s.disc < 0) out.push(who + ': negative discount');
      const full = Checks.fullFee(s.cls, s.type); if (full && +s.disc > full && s.full !== 'Yes') out.push(who + ': discount more than the fee');
      ['lin', 'code'].forEach((k) => { const v = String(s[k] || '').trim().toLowerCase(); if (!v) return; const o = seen[k + v]; if (o) out.push(who + ': same ' + (k === 'lin' ? 'LIN' : 'payment code') + ' as ' + o); else seen[k + v] = s.id; });
    });
    db.fee.forEach((x) => { if (+x.day < 0 || +x.board < 0) out.push(x.cls + ': negative fee'); });
    db.pay.forEach((p) => { if (!p.v) count[p.rc] = (count[p.rc] || 0) + 1; if (!p.v && !(+p.amt > 0)) out.push(p.rc + ': amount ' + p.amt); });
    Object.keys(count).forEach((rc) => { if (count[rc] > 1) out.push('Receipt ' + rc + ' is used ' + count[rc] + ' times'); });
    return out;
  },
  boot(fresh) {
    if (!fresh && !db.fix070) db.stu.forEach((s) => { s.st = Checks.stream(s.st, s.cls); });
    db.fix070 = 1;
    SP.stu.f.splice(SP.stu.f.findIndex((x) => x[0] === 'disc') + 1, 0, sel('full', 'Full bursary (pays nothing)', ['No', 'Yes']));
    const y = SP.pay.f.find((x) => x[0] === 'yr'); Object.defineProperty(y, 4, { get: () => String(db.term.y), configurable: true });
    ACT.impdup = () => { db.imp.forEach((x) => { if (x.e === 'Likely duplicate') x.e = ''; }); render(); };
    const imp = P.imp; P.imp = () => { const n = db.imp.filter((x) => x.e === 'Likely duplicate').length; return imp() + (n ? '<div class="card"><p>' + n + ' learner(s) look already registered and will be skipped. If they are different people with the same name:</p><button class="ob" data-a="impdup">Include them</button></div>' : ''); };
    const home = P.ov;
    P.ov = () => { const l = Roles.head() ? Checks.problems() : []; return (l.length ? '<details class="card warn"><summary><b>' + l.length + ' record(s) need fixing</b></summary>' + l.slice(0, 100).map((x) => '<p>' + E(x) + '</p>').join('') + '</details>' : '') + home(); };
  }
};
