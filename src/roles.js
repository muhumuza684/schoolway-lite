'use strict';
/* 0.8.0: head teacher, bursar and teacher; strong, unreadable PINs; no samples; attendance; the right year. */
window.Roles = {
  fresh: new Map(),            // PINs issued since the app opened. Never saved.
  queue: [], busy: false,
  CAN: {
    Bursar: { ov: 2, me: 2, stu: 1, fo: 2, fee: 2, pay: 2, def: 2, exp: 2, studio: 1, d1: 2, d3: 2 },
    Teacher: { ov: 2, me: 2, mk: 2, det: 2, att: 2, nar: 2, studio: 1, d2: 2 }
  },
  ANY: ['kid', 'seen', 'out', 'theme', 'menu', 'kp', 'pick', 'lgm', 'eye', 'toast', 'dno', 'dok', 'ddel', 'undo', 'cxl', 'grp', 'lang', 'wback', 'wnext', 'wfin', 'print', 'dl', 'qd',
    'spin', 'newacct', 'rccopy', 'rcprint', 'rcdone'],               // lock screen and recovery code
  /** Staff PINs from before 0.9.0 may be readable in old backups, so each person picks a new one. */
  mustChange: () => ui.role === 'a' && !!(ui.user && ui.user.newPin),
  reissue(fresh) {
    if (db.fix090) return;
    db.fix090 = 1;
    if (!fresh && !db.demo) db.stf.forEach((x) => { if (x.pin || x.pinh) x.newPin = 1; });
  },
  head() { const u = ui.user; return !!u && (u === db.stf[0] || u.role === 'School' || u.role === 'Head Teacher'); },
  limited() { return ui.role === 'a' && !Roles.head(); },
  lv(k, base) { if (!Roles.limited()) return base; return Math.min(base, (Roles.CAN[ui.user.role] || { ov: 2, me: 2 })[k] || 0); },
  seesFees: () => !Roles.limited() || lv('pay') > 0,
  allowed(name, t) {
    if (Roles.mustChange()) return ['out', 'theme', 'toast', 'dno', 'dok'].includes(name);
    if (ui.role === 'w' || (ui.role === 'a' && Roles.head()) || Roles.ANY.includes(name)) return true;
    if (ui.role !== 'a') return false;
    if (name === 'del' || name === 'edt') return lv((t && t.dataset.k) || '') === 2;
    if (name === 'feedrop') return lv('fee') === 2;
    if (name === 'scaleadd') return lv('gr') === 2;
    if (name === 'pexp' || name === 'perase') return lv('priv') === 2;
    if (name === 'void') return lv('pay') === 2;
    if (['mkgrid', 'mksave', 'mkcancel', 'mktpl', 'mkundo'].includes(name)) return lv('mk') === 2;
    return false;
  },
  weak(p) {
    const d = [...p].map(Number), step = (n) => d.every((x, i) => !i || (x - d[i - 1] + 10) % 10 === n);
    return step(0) || step(1) || step(9) || /^(\d{1,3})\1+$/.test(p);
  },
  /** True when the form must not go further. */
  form(k, r) {
    if (Roles.mustChange() && k !== 'mypin') { tst('Choose your new PIN first.'); return true; }
    if (ui.role !== 'w' && !(ui.role === 'a' && Roles.head()) && !['login', 'fgt', 'find', 'mypin'].includes(k) && !(ui.role === 'a' && lv({ feenext: 'fee', scale: 'gr', dpo: 'priv' }[k] || k) === 2)) { tst('Your role cannot do that.'); return true; }
    if (r.p1 !== undefined && /^\d{6}$/.test(r.p1) && Roles.weak(r.p1)) { tst('That PIN is too easy to guess. Avoid repeats and runs such as 123456.'); return true; }
    if (k === 'acc' && ui.edit && ui.edit.k === 'acc' && db.stf[ui.edit.i] === db.stf[0]) r.role = 'Head Teacher';
    if (k === 'mypin') { Roles.changePin(r); return true; }
    return false;
  },
  async changePin(r) {
    if (!(await pinOk(ui.user, r.old || ''))) return tst('Your current PIN is wrong.');
    if (!/^\d{6}$/.test(r.p1) || r.p1 !== r.p2) return tst('Type the same new 6-digit PIN twice.');
    if (await pinOk(ui.user, r.p1)) return tst('The new PIN must be different from the old one.');
    await setOwnPin(ui.user, r.p1); delete ui.user.newPin; Roles.fresh.delete(ui.user.id); logit('Changed own PIN'); tst('PIN changed.'); render();
  },
  /** No readable PIN is ever written to disk. */
  async seal() {
    if (db.demo || !window.schoolway || !window.schoolway.hashPin) return;
    for (const r of db.stf) if (r.pin) { const p = String(r.pin); r.pinh = await window.schoolway.hashPin(p); Roles.fresh.set(r.id, p); delete r.pin; }
    for (const r of db.stu.concat(db.left || [], db.par || [])) if (r.pin) { const p = String(r.pin); delete r.pin; delete r.pinh; Roles.fresh.set(r.id, p); Roles.queue.push([r, p]); }
    if (!Roles.busy && Roles.queue.length) {
      Roles.busy = true;
      (async () => { while (Roles.queue.length) { const [r, p] = Roles.queue.shift(); if (Roles.fresh.get(r.id) === p) r.pinh = await window.schoolway.hashPin(p); } Roles.busy = false; })();
    }
  },
  pinText(x) { return Roles.fresh.get(x.id) || x.pin || (x.pinh ? 'Set' : 'Not issued'); },
  today() {
    const d = new Date(), m = d.getMonth() + 1, late = m === 12 && d.getDate() > 14;
    return { n: late || m <= 4 ? 'Term 1' : m <= 8 ? 'Term 2' : 'Term 3', y: d.getFullYear() + (late ? 1 : 0) };
  },
  setYear() {
    if (db.terms && +db.terms.y !== +db.term.y) { db.terms.y = db.term.y; db.terms.list.forEach((t) => { t.s = t.e = ''; }); db.terms.next1 = ''; }
  },
  attendance(id) {
    const all = Object.keys(db.att).filter((k) => k.endsWith('|' + id)), away = all.filter((k) => db.att[k] === 'Absent').length;
    return all.length ? { present: all.length - away, absent: away } : {};
  },
  upgrade(fresh) {
    if (db.fix080) return;
    db.fix080 = 1;
    if (fresh) return;
    db.stf.forEach((x) => { if (x.role === 'School') x.role = 'Head Teacher'; });
    db.stu.concat(db.left || [], db.par || []).forEach((x) => { delete x.pin; delete x.pinh; });   // old backups hold the old ones
    db.notes = (db.notes || []).filter((n) => !(n.title === 'Welcome to the new term' && /Classes start on Monday/.test(n.body)));
    const t = Roles.today(); if (t.n !== db.term.n || t.y !== +db.term.y) db.askTerm = 1;
  },
  /** The role list above does the limiting, so each role's position starts open. */
  positions() {
    ['Head Teacher', 'Bursar', 'Teacher'].forEach((name) => { const had = db.pos.find((p) => p.name === name), ab = [2, 2, 2, 2, 2, 2]; if (had) had.ab = ab; else db.pos.push({ name, up: name === 'Head Teacher' ? '' : 'Head Teacher', team: 'Leadership', ab }); });
  },
  boot(fresh) {
    Roles.upgrade(fresh); Roles.reissue(fresh); Roles.setYear();
    Roles.positions();

    SP.acc.d = 'People who can sign in on this computer. The head teacher does everything. A bursar handles fees. A teacher handles marks and attendance.';
    SP.acc.f.splice(1, 0, sel('role', 'Role', ['Teacher', 'Bursar', 'Head Teacher']));
    SP.acc.c.splice(1, 0, ['Role', 'role']);
    const made = SP.acc.mk; SP.acc.mk = (r) => { const role = r.role; made(r); r.role = role; };
    const y = SP.exm && SP.exm.f.find((x) => x[0] === 'yr'); if (y) Object.defineProperty(y, 4, { get: () => String(db.term.y), configurable: true });

    LITE.push('att', 'pins'); G.att = G.mk;                        // PIN slips need their page
    if (!MENU.some((m) => m[0] === 'att')) MENU.splice(MENU.findIndex((m) => m[0] === 'mk') + 1, 0, ['att', 'Attendance', 'check']);
    GR.push(['att', 'Attendance', 'Daily attendance register', ['att']]);
    ui.attd = ui.attd || td();
    const att = P.att; P.att = () => { if (!CL().includes(ui.attc)) ui.attc = CL()[0]; if (!ST.includes(ui.atts)) ui.atts = ST[0]; return att(); };

    P.me = () => hd('My profile', E((ui.user || {}).name || '') + ' · ' + E((ui.user || {}).role || '')) +
      '<form class="card" data-k="mypin" style="max-width:420px"><h3>Change my PIN</h3>' + [['old', 'Current PIN'], ['p1', 'New PIN'], ['p2', 'New PIN again']].map((f) => '<label>' + f[1] + '<input name="' + f[0] + '" type="password" inputmode="numeric" maxlength="6" autocomplete="off"></label>').join('') + '<button class="pb">Change PIN</button></form>';

    const pins = P.pins; P.pins = () => '<div class="card"><p>PINs are stored scrambled, so they can only be read just after they are made. To print slips for a class, make new ones.</p><div class="st"><label>Class<select data-u="pinc">' + opt(CL(), ui.pinc || CL()[0]) + '</select></label></div><button class="ob" data-a="pinclass">New PINs for this class and its parents</button></div>' + pins();
    ACT.pinclass = () => {
      const c = ui.pinc || CL()[0], kids = db.stu.filter((s) => s.cls === c);
      if (!kids.length) return tst('No learners in ' + c + '.');
      ask('New PINs for ' + c + '?', 'Old PINs for this class and its parents stop working. Print the slips before closing the app.', false, async () => {
        kids.forEach(issuePin); db.par.filter((p) => (p.kids || []).some((id) => kids.some((s) => s.id === id))).forEach(issuePin);
        await Roles.seal(); tst('New PINs made.'); render();
      });
    };

    const home = P.ov;
    P.ov = () => {
      let h = '';
      if (Roles.head() && db.askTerm) {
        const t = Roles.today();
        h += '<div class="card warn"><b>Which term is it now?</b><p>The app says ' + E(db.term.n + ' ' + db.term.y) + '. Today’s date suggests ' + t.n + ' ' + t.y + '.</p><div class="st"><label>Term<select id="atn">' + opt(TERMS(), t.n) + '</select></label><label>Year<input id="aty" type="number" value="' + t.y + '"></label></div><button class="ob" data-a="setterm">Confirm</button></div>';
      }
      const full = db.stf.filter((x) => x.role === 'Head Teacher').length;
      if (Roles.head() && full > 1) h += '<div class="card warn"><b>' + full + ' accounts have full access.</b><p>Under Accounts, give each person the right role.</p></div>';
      return h + home();
    };
    ACT.setterm = () => {
      const n = $('#atn').value, yr = +$('#aty').value;
      if (!(yr >= 2020 && yr <= 2100)) return tst('Type a real year.');
      const marks = Object.keys(db.mk).length || db.pay.some((p) => !p.v && !p.old);
      if (marks && (n !== db.term.n || yr !== +db.term.y) && !db.confirmTerm) { db.confirmTerm = 1; return tst('This term already has marks or payments. Press Confirm again to rename it, or use Term rollover to start a new one.'); }
      db.term = { n, y: yr }; delete db.askTerm; delete db.confirmTerm; Roles.setYear(); tst('Term set to ' + n + ' ' + yr + '.'); render();
    };

    Object.keys(ACT).forEach((name) => { const fn = ACT[name]; ACT[name] = function (t) { if (!Roles.allowed(name, t)) return tst('Your role cannot do that.'); return fn.apply(this, arguments); }; });
    document.addEventListener('change', (e) => {
      if (!Roles.limited()) return;
      const t = e.target; if (t.dataset.u) return;
      const need = t.dataset.link ? 'pay' : t.dataset.det ? 'det' : t.dataset.combo || t.id === 'mkf' ? 'mk' : ui.cur;
      if (t.dataset.wt || t.dataset.g || lv(need) !== 2) { e.stopImmediatePropagation(); tst('Your role cannot do that.'); render(); }
    }, true);
    const draw = render;
    render = function () {
      if (Roles.mustChange()) {
        $('#app').innerHTML = '<div style="max-width:420px;margin:8vh auto;padding:0 16px"><form class="card" data-k="mypin"><h3>Choose a new PIN</h3><p class="mut">' + E(ui.user.name) + ', older backup files may show your old PIN. Pick a different one to continue.</p>' +
          [['old', 'Current PIN'], ['p1', 'New PIN'], ['p2', 'New PIN again']].map((f) => '<label>' + f[1] + '<input name="' + f[0] + '" type="password" inputmode="numeric" maxlength="6" autocomplete="off"></label>').join('') +
          '<button class="pb">Save and continue</button> <button type="button" class="ob" data-a="out">Sign out</button></form></div>';
        return;
      }
      if (Roles.limited() && ui.cur && !lv(ui.cur)) ui.cur = 'ov'; return draw.apply(this, arguments); };
  }
};
