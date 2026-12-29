/* Schoolway Tier 2: the school's own look.
   Loaded after tier1.js and before the main page script. Everything is looked up lazily (db, ui, P, ACT ... exist
   only after the main script has run), so T2.boot() is called by the main script once the data is loaded.

   Adds:  brand kit (badge, flag, signature, stamp, colours, fonts), five looks, a report card built from blocks
          (used by every existing report card screen), print and PDF through Electron, and the Design Studio page. */
'use strict';

const T2_LOOKS = [['classic', 'Classic'], ['modern', 'Modern'], ['bold', 'Bold'], ['minimal', 'Minimal'], ['colourful', 'Colourful']];
const T2_FONTS = { "Georgia,serif": 'Classic serif', "'Segoe UI',Arial,sans-serif": 'Clean sans', "'Trebuchet MS',Arial,sans-serif": 'Friendly sans', "Verdana,Arial,sans-serif": 'Wide and clear' };
const T2_ROLES = ['Main colour', 'Second colour', 'Accent colour'];
const T2_PICS = [['badge', 'School badge'], ['flag', 'School flag'], ['sign', "Head teacher's signature"], ['stamp', 'School stamp']];

/* ------------------------------------------------------------------ colour maths (pure, unit tested) */
const T2_hex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
const T2_rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const T2_lum = (h) => { const [r, g, b] = T2_rgb(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const T2_ratio = (a, b) => { const x = T2_lum(a), y = T2_lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const T2_on = (h) => (T2_ratio(h, '#ffffff') >= T2_ratio(h, '#111111') ? '#ffffff' : '#111111');
const T2_dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

const T2 = {
  urls: {}, mem: {}, _pend: 0,
  sample: { id: '-', name: '[Student name]', cls: 'P5', lin: '[LIN]', type: 'Day' },
  sampleMarks: [78, 85, 66, 72, 64, 70],

  /* ---------------------------------------------------------------- colours from a picture */
  /** Finds the main colours of a picture. `d` is RGBA pixel data. White and see-through pixels are ignored. */
  quantize(d, max = 6) {
    const B = {};
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 128) continue; const r = d[i], g = d[i + 1], b = d[i + 2];
      if (r > 235 && g > 235 && b > 235) continue;
      const k = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4), o = B[k] || (B[k] = { n: 0, r: 0, g: 0, b: 0 });
      o.n++; o.r += r; o.g += g; o.b += b;
    }
    const L = Object.values(B).map((o) => ({ n: o.n, c: [o.r / o.n, o.g / o.n, o.b / o.n] })).sort((a, b) => b.n - a.n), out = [];
    for (const o of L) { if (out.every((p) => T2_dist(p, o.c) > 70)) out.push(o.c); if (out.length === max) break; }
    return out.map(T2_hex);
  },
  /** Pixel data of a picture (replaced in tests). */
  async pixels(url) {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const n = 64, c = document.createElement('canvas'); c.width = c.height = n;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, n, n);
    return x.getImageData(0, 0, n, n).data;
  },
  async paletteFrom(url) { try { return T2.quantize(await T2.pixels(url)); } catch (_) { return []; } },
  addPal(list) { const p = db.brand.pal; list.forEach((h) => { if (p.every((q) => T2_dist(T2_rgb(q), T2_rgb(h)) > 50)) p.push(h); }); db.brand.pal = p.slice(0, 8); },
  useBadge() { const p = db.brand.pal; if (!p.length) return false; db.brand.c = [p[0], p[1] || p[0], p[2] || p[1] || p[0]]; return true; },
  weak() { return db.brand.c.map((h, i) => (T2_ratio(h, T2_on(h)) < 4.5 ? T2_ROLES[i] : null)).filter(Boolean); },
  vars(b = db.brand) {
    return `--c1:${b.c[0]};--c2:${b.c[1]};--c3:${b.c[2]};--on1:${T2_on(b.c[0])};--on2:${T2_on(b.c[1])};--on3:${T2_on(b.c[2])};--ff:${b.font}`;
  },

  /* ---------------------------------------------------------------- data */
  migrate() {
    const def = { c: ['#1a3a8a', '#3aa8f5', '#a23df0'], font: "'Segoe UI',Arial,sans-serif", look: 'classic', ink: false, pal: [], email: '', web: '', centre: '', badge: '', flag: '', sign: '', stamp: '' };
    db.brand = Object.assign(def, db.brand || {});
    if (!Array.isArray(db.brand.c) || db.brand.c.length !== 3) db.brand.c = def.c;
    if (!Array.isArray(db.brand.pal)) db.brand.pal = [];
    if (!T2_LOOKS.some((l) => l[0] === db.brand.look)) db.brand.look = 'classic';
  },
  ids() { return T2_PICS.map((p) => db.brand[p[0]]).filter(Boolean); },
  readiness() {
    const b = db.brand, p = db.prof;
    const items = [['School name', p.name && p.name !== 'School name'], ['School badge', b.badge], ['Colours chosen', b.pal.length || b.c.join() !== '#1a3a8a,#3aa8f5,#a23df0'], ['Motto', db.rd.motto], ['Address', p.addr], ['Phone', p.tel],
      ["Head teacher's name", p.head], ["Head teacher's signature", b.sign], ['School stamp', b.stamp]];
    const done = items.filter((x) => x[1]).length; return { items, done, total: items.length };
  },

  /* ---------------------------------------------------------------- pictures */
  url(id) { if (!id) return ''; if (T2.urls[id]) return T2.urls[id]; T2.load(id); return ''; },
  async load(id) {
    if (!id || T2.urls[id] !== undefined) return T2.urls[id] || '';
    T2.urls[id] = null; T2._pend++;
    try {
      if (T2.mem[id]) T2.urls[id] = T2.mem[id];
      else if (T1.asset.ok()) T2.urls[id] = await T1.asset.url(id);
    } catch (_) { T2.urls[id] = ''; }
    T2._pend--; if (!T2._pend && ['ds', 'rc', 'rd'].includes(ui.cur) && !T2._quiet) render();
    return T2.urls[id] || '';
  },
  async ready() { T2._quiet = true; await Promise.all(T2.ids().map((id) => T2.load(id))); T2._quiet = false; },
  async upload(kind, file) {
    if (!/^image\/(png|jpeg|webp|svg\+xml)$/.test(file.type)) return 'Please choose a PNG, JPG, WebP or SVG picture.';
    if (file.size > 8 * 1024 * 1024) return 'That picture is larger than 8 MB.';
    let id;
    try {
      if (T1.asset.ok()) id = (await T1.asset.put(file)).id;
      else { id = 'mem-' + Date.now(); T2.mem[id] = await new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(file); }); }
    } catch (e) { return 'Could not save the picture: ' + e.message; }
    const old = db.brand[kind]; db.brand[kind] = id; delete T2.urls[id];
    await T2.load(id);
    if (kind === 'badge' || kind === 'flag') {
      T2.addPal(await T2.paletteFrom(T2.urls[id]));
      if (kind === 'badge' && !db.brand.chosen) T2.useBadge();
    }
    T2.gc(old); return '';
  },
  remove(kind) { const old = db.brand[kind]; db.brand[kind] = ''; T2.gc(old); },
  /** Delete a stored picture once nothing refers to it any more. */
  gc(id) {
    if (!id || T2_PICS.some((p) => db.brand[p[0]] === id)) return;
    delete T2.urls[id]; delete T2.mem[id];
    if (T1.asset.ok() && !String(id).startsWith('mem-')) T1.asset.del(id).catch(() => {});
  },

  /* ---------------------------------------------------------------- report card (built from blocks) */
  BLOCKS: {
    header(c) {
      const b = db.brand, p = db.prof, d = c.d, src = d.logo ? T2.url(b.badge) : '';
      const ini = String(p.name || 'S').split(' ').slice(0, 2).map((w) => w[0] || '').join('').toUpperCase();
      const line = [p.addr, p.tel, b.email, b.web].filter(Boolean).map(E).join(' · ');
      return `<div class="t2h">${d.logo ? (src ? `<img class="t2b" src="${src}" alt="">` : `<div class="t2b t2p">${E(ini)}</div>`) : ''}
        <div class="t2t"><h1>${E(p.name)}</h1>${db.rd.motto ? `<p class="t2m">${E(db.rd.motto)}</p>` : ''}<p class="t2a">${line}${b.centre ? ' · Centre no. ' + E(b.centre) : ''}</p></div>
        ${b.flag && T2.url(b.flag) ? `<img class="t2f" src="${T2.url(b.flag)}" alt="">` : ''}</div>`;
    },
    title(c) { return `<div class="t2tt">${E(c.d.title || 'Report card')}<span>${E(db.term.n)} ${E(db.term.y)}</span></div>`; },
    learner(c) {
      const s = c.s; return `<div class="t2l"><div><span>Name</span><b>${E(s.name)}</b></div><div><span>Class</span><b>${E(s.cls)}</b></div><div><span>LIN</span><b>${E(s.lin) || '-'}</b></div>${c.d.res ? `<div><span>Boarding or day</span><b>${E(s.type || '')}</b></div>` : ''}</div>`;
    },
    marks(c) {
      if (c.nr) return nTable(c.s);
      const rows = c.rows.map((x) => { const g = x[1] == null ? null : band(x[1], c.s.cls); return `<tr><td>${E(x[0])}</td><td class="n">${x[1] ?? '-'}</td><td class="g">${g ? E(g[0]) : '-'}</td><td>${g ? E(g[3] || '') : ''}</td></tr>`; }).join('');
      return `<table class="t2tb"><tr><th>Subject</th><th class="n">Mark %</th><th>Grade</th><th>Descriptor</th></tr>${rows || '<tr><td colspan="4">No subjects set for this class.</td></tr>'}</table>`;
    },
    summary(c) {
      if (c.nr) return '';
      const v = c.rows.map((x) => x[1]).filter((x) => x != null), tot = v.reduce((a, x) => a + x, 0), avg = v.length ? (tot / v.length).toFixed(1) : '-';
      const rk = c.sample ? null : rankInfo(c.s);
      return `<div class="t2s"><div><b>${v.length ? tot : '-'}</b>Total</div><div><b>${avg}</b>Average</div><div><b>${c.sample ? '[Position]' : rk ? rk.pos + ' of ' + rk.n : '-'}</b>Position</div></div>${c.sample ? '' : divLine(c.s)}`;
    },
    chart(c) { return c.d.chart && !c.nr ? `<div class="bars" style="height:80px">${c.rows.map((x) => `<div><i style="height:${x[1] || 2}%;background:var(--c1)"></i><span>${E(x[0].slice(0, 3))}</span></div>`).join('')}</div>` : ''; },
    comments(c) { return c.d.cmt ? '<div class="t2c2"><p>Class teacher\'s comment</p><i></i><p>Head teacher\'s comment</p><i></i></div>' : ''; },
    fees(c) {
      if (!c.d.fees) return ''; const nb = T1.nextBegins();
      return `<div class="t2n"><b>Next term fees:</b> ${c.sample ? '[amount]' : U(due(c.s))}${nb ? ` &nbsp; <b>Next term begins:</b> ${E(nb)}` : ''}</div>`;
    },
    signatures(c) {
      if (!c.d.sig) return ''; const b = db.brand;
      return `<div class="t2g"><div><i></i>Class teacher</div><div>${b.sign && T2.url(b.sign) ? `<img src="${T2.url(b.sign)}" alt="">` : ''}<i></i>Head teacher${db.prof.head ? ': ' + E(db.prof.head) : ''}</div><div>${b.stamp && T2.url(b.stamp) ? `<img src="${T2.url(b.stamp)}" alt="">` : ''}<i></i>School stamp</div></div>`;
    },
  },
  ORDER: ['header', 'title', 'learner', 'marks', 'summary', 'chart', 'comments', 'fees', 'signatures'],

  /** The report card for one learner (or a labelled sample when `s` is empty). Called by every report card screen. */
  card(s, d, look) {
    d = d || db.rd; const sample = !s, st = s || T2.sample, nr = !sample && secOf(st.cls) === 'nur';
    const subs = SUC(st.cls), rows = subs.map((x, i) => [x, sample ? T2.sampleMarks[i % T2.sampleMarks.length] : subj(st, x)]);
    const c = { s: st, d, nr, sample, rows };
    const b = db.brand;
    return `<div class="rep t2c" data-look="${look || b.look}" style="${T2.vars()}">${T2.ORDER.map((k) => T2.BLOCKS[k](c)).join('')}</div>`;
  },

  /* ---------------------------------------------------------------- print and PDF (what you see is what is printed) */
  can() { return !!(window.schoolway && window.schoolway.docPdf); },
  async stage(list) {
    await T2.ready();
    let x = document.getElementById('t2px'); if (x) x.remove();
    x = document.createElement('div'); x.id = 't2px'; x.className = 'px t2px' + (db.brand.ink ? ' t2ink' : '');
    x.innerHTML = list.map((s) => T2.card(s, db.rd)).join(''); document.body.appendChild(x); document.body.classList.add('ppx');
    return x;
  },
  unstage() { document.body.classList.remove('ppx'); const x = document.getElementById('t2px'); if (x) x.remove(); },
  async print(list) {
    if (!list.length) return tst('There is nothing to print yet.');
    await T2.stage(list);
    try { if (window.schoolway && window.schoolway.docPrint) await window.schoolway.docPrint(); else window.print(); } finally { T2.unstage(); }
  },
  async savePdf(list, name) {
    if (!list.length) return tst('There is nothing to save yet.');
    await T2.stage(list);
    try {
      const r = await window.schoolway.docPdf(name);
      if (r && r.ok) tst('Saved ' + name); else if (!r || !r.canceled) tst('Could not save the PDF.');
    } catch (e) { tst('Could not save the PDF: ' + e.message); } finally { T2.unstage(); }
  },

  /* ---------------------------------------------------------------- Design Studio page and its controls */
  setPath(path, v) { const [a, k] = path.split('.'); if (!db[a] || typeof db[a] !== 'object') return false; db[a][k] = v; return true; },
  refresh() { const el = document.getElementById('t2prev'); if (el) el.innerHTML = T2.card(T2.learner(), db.rd); T2.fit(); },
  learner() { return db.stu.find((x) => x.id === ui.t2s && x.cls === (ui.t2c || CL()[0])) || null; },
  fit() { const st = document.querySelector('.t2stage'); if (st) document.documentElement.style.setProperty('--t2z', Math.min(1, (st.clientWidth - 8) / 794).toFixed(3)); },

  install() {
    if (T2._in) return; T2._in = true;
    const i = MENU.findIndex((m) => m[0] === 'rd');
    MENU.splice(i + 1, 0, ['ds', 'Design Studio', 'award']);
    G.ds = G.rd; LITE.push('ds');
    GR.forEach((g) => { if (g[3] && g[3].includes('rd')) g[3].push('ds'); });
    const st = document.createElement('style');
    st.textContent = `
.t2c{background:#fff;color:#1b1e3b;font-family:var(--ff);font-size:13px;line-height:1.45;border:0;max-width:none;width:794px;min-height:1050px;padding:36px;box-sizing:border-box;position:relative}
.t2c h1{margin:0;font-size:25px;line-height:1.15;color:var(--c1)}
.t2h{display:flex;align-items:center;gap:16px}.t2t{flex:1}.t2m{margin:2px 0;font-style:italic;color:var(--c2)}.t2a{margin:0;font-size:12px;color:#555}
.t2b{width:88px;height:88px;object-fit:contain;flex:none}.t2p{display:grid;place-items:center;border-radius:50%;background:var(--c1);color:var(--on1);font-size:30px;font-weight:700}
.t2f{width:88px;height:60px;object-fit:contain;flex:none}
.t2tt{margin:16px 0 8px;font-weight:700;font-size:16px;color:var(--c1);display:flex;justify-content:space-between;align-items:baseline}.t2tt span{font-size:13px;color:#555;font-weight:400}
.t2l{display:grid;grid-template-columns:repeat(2,1fr);gap:6px 16px;margin-bottom:8px}.t2l span{display:block;color:#666;font-size:11.5px}
.t2tb{width:100%;border-collapse:collapse;margin:8px 0}.t2tb th,.t2tb td{padding:7px 9px;text-align:left}.t2tb th{background:var(--c1);color:var(--on1)}.t2tb td{border-bottom:1px solid #e3e6ef}
.t2tb .n{text-align:right}.t2tb .g{font-weight:700;color:var(--c1)}
.t2s{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:10px 0}.t2s div{border:1px solid #d9deee;padding:8px;text-align:center}.t2s b{display:block;font-size:18px;color:var(--c1)}
.t2n{margin-top:10px;padding:8px 10px;border:1px solid #e3e6ef}.t2n b{color:var(--c1)}
.t2c2 p{margin:12px 0 0;color:#444}.t2c2 i{display:block;border-bottom:1px solid #999;height:20px}
.t2g{display:grid;grid-template-columns:repeat(3,1fr);gap:20px;margin-top:30px;text-align:center;color:#555;position:relative}.t2g i{display:block;border-top:1px solid #777;margin-bottom:3px}
.t2g div{position:relative;padding-top:48px}.t2g img{position:absolute;left:50%;bottom:20px;transform:translateX(-50%);max-height:56px;max-width:90%;object-fit:contain}
.t2c .bars{display:flex;gap:6px;align-items:flex-end;margin:10px 0}.t2c .bars div{flex:1;text-align:center;font-size:11px;display:flex;flex-direction:column;justify-content:flex-end;height:100%}.t2c .bars i{display:block}
.t2c[data-look=classic]{border:6px double var(--c1)}
.t2c[data-look=classic] .t2h{flex-direction:column;text-align:center}
.t2c[data-look=classic] .t2tt{border-top:2px solid var(--c1);border-bottom:2px solid var(--c1);padding:5px;justify-content:center;gap:12px}
.t2c[data-look=classic] .t2tb th{background:none;color:var(--c1);border-bottom:2px solid var(--c1)}
.t2c[data-look=modern]{border-left:16px solid var(--c1)}
.t2c[data-look=modern] .t2tb th{background:#eef1fa;color:var(--c1)}
.t2c[data-look=modern] .t2g2,.t2c[data-look=modern] .t2tb .g{background:var(--c3);color:var(--on3);border-radius:6px;padding:1px 8px}
.t2c[data-look=modern] .t2s div{border:0;background:#eef1fa;border-radius:10px}
.t2c[data-look=bold] .t2h{background:var(--c1);color:var(--on1);margin:-36px -36px 14px;padding:22px 36px}
.t2c[data-look=bold] .t2h h1,.t2c[data-look=bold] .t2m,.t2c[data-look=bold] .t2a{color:inherit}
.t2c[data-look=bold] .t2tt{font-size:20px}.t2c[data-look=bold] .t2tb th{background:var(--c2);color:var(--on2)}
.t2c[data-look=bold] .t2s div{background:var(--c1);color:var(--on1);border:0}.t2c[data-look=bold] .t2s b{color:inherit;font-size:22px}
.t2c[data-look=minimal] h1{font-weight:300;letter-spacing:.02em}
.t2c[data-look=minimal] .t2tb th{background:none;color:#666;border-bottom:2px solid var(--c3)}.t2c[data-look=minimal] .t2tb td{border-bottom:1px solid #eee}
.t2c[data-look=minimal] .t2s div,.t2c[data-look=minimal] .t2n{border:0;border-top:1px solid #ddd}
.t2c[data-look=colourful]{background:color-mix(in srgb,var(--c3) 6%,#fff)}
.t2c[data-look=colourful] .t2h{background:color-mix(in srgb,var(--c2) 22%,#fff);border-radius:16px;padding:14px}
.t2c[data-look=colourful] .t2tb th{background:var(--c3);color:var(--on3)}
.t2c[data-look=colourful] .t2tb tr:nth-child(even) td{background:color-mix(in srgb,var(--c2) 12%,#fff)}
.t2c[data-look=colourful] .t2s div,.t2c[data-look=colourful] .t2n{border:0;border-radius:12px;background:color-mix(in srgb,var(--c2) 18%,#fff)}
.t2ink .t2c,.t2ink .t2c *{background:none!important;color:#000!important;border-color:#000!important}
body.ppx .px.t2px{padding:0!important}.t2px .t2c{break-after:page;page-break-after:always}
.t2stage{overflow:auto}#t2prev{zoom:var(--t2z,.7);width:794px;margin:0 auto;box-shadow:0 8px 30px rgba(22,33,58,.18)}
.t2lk{display:grid;grid-template-columns:repeat(2,1fr);gap:10px}.t2lk button{border:2px solid var(--bd,#dde2ef);border-radius:10px;background:#fff;padding:6px;cursor:pointer;text-align:left}
.t2lk button[aria-pressed=true]{border-color:var(--c1);box-shadow:0 0 0 2px var(--c1)}.t2th{height:130px;overflow:hidden;position:relative;border-radius:6px;border:1px solid #dde2ef}.t2th .t2c{zoom:.2;position:absolute;left:0;top:0;pointer-events:none}
.t2sw{width:36px;height:36px;border-radius:10px;border:2px solid #fff;box-shadow:0 0 0 1px #c9cfe0;cursor:pointer}
.t2r{display:grid;grid-template-columns:auto 1fr 96px;gap:8px;align-items:center;padding:6px 8px;border:1px solid #dde2ef;border-radius:10px;cursor:pointer;margin-top:6px}
.t2r[aria-pressed=true]{border-color:var(--c1);box-shadow:0 0 0 2px var(--c1) inset}.t2r input[type=color]{width:46px;height:34px;border:0;padding:0;background:none;cursor:pointer}
.t2pic{display:grid;grid-template-columns:repeat(2,1fr);gap:10px}.t2pic>div{border:1px solid #dde2ef;border-radius:10px;padding:8px}.t2pic img{width:100%;height:64px;object-fit:contain;background:#f6f7fb;border-radius:6px}
.t2lay{display:grid;grid-template-columns:minmax(300px,380px) 1fr;gap:16px;align-items:start}@media(max-width:1000px){.t2lay{grid-template-columns:1fr}}`;
    document.head.appendChild(st);

    const btn = (a, r, t, c = 'ob') => `<button class="${c}" data-a="${a}" data-r="${E(r)}">${t}</button>`;
    const inp = (path, label, ph = '') => { const [a, k] = path.split('.'); return `<label>${label}<input data-t2="${path}" value="${E((db[a] || {})[k] || '')}" placeholder="${E(ph)}"></label>`; };

    P.ds = () => {
      const b = db.brand, tab = ui.dst === 'look' ? 'look' : 'brand', rd = T2.readiness();
      const cls = CL(), c = cls.includes(ui.t2c) ? ui.t2c : cls[0], L = db.stu.filter((x) => x.cls === c);
      T2.ids().forEach((id) => T2.url(id));
      const tabs = `<div class="t1b" style="margin:6px 0 12px">${btn('t2tab', 'brand', '1. Brand kit', tab === 'brand' ? 'pb' : 'ob')}${btn('t2tab', 'look', '2. Choose a look', tab === 'look' ? 'pb' : 'ob')}</div>`;
      const bad = T2.weak();
      const brandPanel = `<div class="card"><h3>Your school</h3>${inp('prof.name', 'School name')}${inp('rd.motto', 'Motto')}${inp('prof.addr', 'Address')}${inp('prof.tel', 'Phone')}
        <div class="t1g">${inp('brand.email', 'Email')}${inp('brand.web', 'Website')}${inp('brand.centre', 'Centre number')}${inp('prof.head', "Head teacher's name")}</div>
        <label>Font style<select data-t2="brand.font">${Object.entries(T2_FONTS).map(([v, l]) => `<option value="${E(v)}"${b.font === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label></div>
      <div class="card"><h3>Pictures</h3><div class="t2pic">${T2_PICS.map(([k, l]) => `<div><b>${l}</b>${b[k] && T2.url(b[k]) ? `<img src="${T2.url(b[k])}" alt="${l}">` : '<img alt="" src="data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==">'}
        <div class="t1b" style="margin-top:6px"><label class="ob" style="margin:0;cursor:pointer;padding:6px 10px">${b[k] ? 'Replace' : 'Upload'}<input type="file" hidden accept="image/png,image/jpeg,image/webp,image/svg+xml" data-t2f="${k}"></label>${b[k] ? btn('t2rm', k, 'Remove') : ''}</div></div>`).join('')}</div>
        <p class="t1m">Pictures are kept inside Schoolway on this computer and are included in backups.</p></div>
      <div class="card"><h3>Your colours</h3>
        <p class="t1m">${b.pal.length ? 'Colours found in your pictures. Click one to use it for the selected colour below.' : 'Upload a badge and its colours appear here.'}</p>
        <div class="t1b">${b.pal.map((h) => `<button class="t2sw" style="background:${h}" title="${h}" aria-label="Use ${h}" data-a="t2sw" data-r="${h}"></button>`).join('')}</div>
        ${T2_ROLES.map((t, i) => `<div class="t2r" role="button" tabindex="0" aria-pressed="${(ui.t2r || 0) === i}" data-a="t2role" data-r="${i}"><input type="color" value="${b.c[i]}" data-t2c="${i}" aria-label="${t}"><span>${t}</span><input data-t2h="${i}" value="${b.c[i]}" aria-label="${t} code"></div>`).join('')}
        <div class="t1b" style="margin-top:8px">${btn('t2use', '', 'Use my badge colours', 'pb')}${window.EyeDropper ? '<button class="ob" data-a="t2eye">Pick from screen</button>' : ''}</div>
        <p class="t1m" id="t2warn">${bad.length ? 'Text may be hard to read on the ' + bad.join(' and ').toLowerCase() + '. Try a darker or lighter shade.' : 'Text is easy to read on all three colours.'}</p></div>
      <div class="card"><h3>Ready to use: ${rd.done} of ${rd.total}</h3><ul class="t1m" style="margin:0;padding-left:18px">${rd.items.map((x) => `<li>${x[1] ? '&#10003;' : '&#8211;'} ${E(x[0])}</li>`).join('')}</ul></div>`;
      const lookPanel = `<div class="card"><h3>Choose a look</h3><p class="t1m">Every document uses the same look, so you pick once.</p>
        <div class="t2lk">${T2_LOOKS.map(([k, l]) => `<button aria-pressed="${b.look === k}" data-a="t2look" data-r="${k}"><div class="t2th">${T2.card(null, db.rd, k)}</div><b>${l}</b></button>`).join('')}</div>
        <div class="t1c" style="margin-top:10px"><label><input type="checkbox" data-t2="brand.ink"${b.ink ? ' checked' : ''}> Ink-saving print (no colours or shading)</label></div></div>`;
      return hd('Design Studio', 'Set up your school\'s look once. Every report card uses it.') + tabs + `<div class="t2lay"><section>${tab === 'brand' ? brandPanel : lookPanel}</section>
        <section><div class="card"><div class="t1g"><label>Class<select data-u="t2c">${opt(cls, c)}</select></label>
        <label>Learner<select data-u="t2s"><option value="">Sample learner</option>${L.map((x) => `<option value="${E(x.id)}"${x.id === ui.t2s ? ' selected' : ''}>${E(x.name)}</option>`).join('')}</select></label></div>
        <div class="t1b" style="margin:8px 0">${btn('t2print', '', 'Print this report card', 'pb')}${btn('t2pdf', '', 'Save as PDF')}${btn('t2printc', '', 'Print the whole class')}${btn('t2pdfc', '', 'Save the class as one PDF')}</div></div>
        <div class="t2stage" style="margin-top:12px"><div id="t2prev">${T2.card(L.find((x) => x.id === ui.t2s) || null, db.rd)}</div></div></section></div>`;
    };

    const list = (whole) => { const c = CL().includes(ui.t2c) ? ui.t2c : CL()[0], L = db.stu.filter((x) => x.cls === c), one = L.find((x) => x.id === ui.t2s); return whole ? L : [one || null]; };
    const name = (whole) => (whole ? 'report-cards-' + (ui.t2c || CL()[0]) + '-' + td() + '.pdf' : 'report-card-' + (ui.t2s || 'sample') + '.pdf');
    Object.assign(ACT, {
      t2tab: (t) => { ui.dst = t.dataset.r; render(); },
      t2look: (t) => { db.brand.look = t.dataset.r; render(); },
      t2role: (t) => { ui.t2r = +t.dataset.r; render(); },
      t2sw: (t) => { db.brand.c[ui.t2r || 0] = t.dataset.r; db.brand.chosen = true; render(); },
      t2use: () => { if (!T2.useBadge()) return tst('Upload a badge first and its colours will appear.'); db.brand.chosen = true; render(); },
      t2eye: () => { if (window.EyeDropper) new EyeDropper().open().then((r) => { db.brand.c[ui.t2r || 0] = r.sRGBHex; db.brand.chosen = true; render(); }).catch(() => {}); },
      t2rm: (t) => { T2.remove(t.dataset.r); render(); },
      t2print: () => T2.print(list(false)), t2printc: () => T2.print(list(true)),
      t2pdf: () => (T2.can() ? T2.savePdf(list(false), name(false)) : tst('Saving PDFs needs the Schoolway desktop app. Use Print instead.')),
      t2pdfc: () => (T2.can() ? T2.savePdf(list(true), name(true)) : tst('Saving PDFs needs the Schoolway desktop app. Use Print instead.')),
    });

    /* live editing without losing the cursor: only the preview is redrawn while typing */
    document.addEventListener('input', (e) => {
      const t = e.target, b = db.brand;
      if (t.dataset.t2 && t.type !== 'checkbox' && t.tagName !== 'SELECT') { if (T2.setPath(t.dataset.t2, t.value)) T2.refresh(); }
      else if (t.dataset.t2c != null) { b.c[+t.dataset.t2c] = t.value; b.chosen = true; ui.t2r = +t.dataset.t2c; T2.refresh(); }
    });
    document.addEventListener('change', async (e) => {
      const t = e.target, b = db.brand;
      if (t.dataset.t2 && (t.type === 'checkbox' || t.tagName === 'SELECT')) { T2.setPath(t.dataset.t2, t.type === 'checkbox' ? t.checked : t.value); render(); }
      else if (t.dataset.t2h != null) { if (/^#[0-9a-f]{6}$/i.test(t.value)) { b.c[+t.dataset.t2h] = t.value.toLowerCase(); b.chosen = true; } render(); }
      else if (t.dataset.t2f && t.files && t.files[0]) { const err = await T2.upload(t.dataset.t2f, t.files[0]); if (err) tst(err); render(); }
      else if (t.dataset.t2c != null) render();
    });
    addEventListener('resize', T2.fit);
  },

  boot() { T2.migrate(); T2.install(); },
};

window.T2 = T2;
