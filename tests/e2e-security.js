// Security checks: sign-in, roles, hostile text, exports and the database file.  Run like e2e-100.js
const {_electron}=require('playwright-core'),fs=require('fs'),os=require('os'),path=require('path');
const APP=path.join(__dirname,'..'),OLD=process.env.OLD_APP;let fails=0;
const check=(n,ok,x)=>{if(!ok)fails++;console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  '+JSON.stringify(x)))};
const tmp=()=>fs.mkdtempSync(path.join(os.tmpdir(),'sw-'));
async function open(dir,app=APP){const a=await _electron.launch({executablePath:require(path.join(APP,'node_modules/electron')),args:[app,'--no-sandbox','--user-data-dir='+dir]});const p=await a.firstWindow();await p.waitForTimeout(2500);return{a,p}}
const btn=async(p,t)=>{await p.locator(`button:visible:has-text("${t}")`).last().click();await p.waitForTimeout(600)};
async function setup(p,type){await p.locator('input[placeholder^="e.g. Greenhill"]').fill('Test School');await p.getByText(type,{exact:false}).first().click();await p.getByText('Day and boarding').click();await btn(p,'Continue');await btn(p,'Confirm package');
 await p.fill('[name=nm]','Head Teacher');await p.fill('[name=ph]','0772000000');await p.fill('[name=p1]','482915');await p.fill('[name=p2]','482915');await btn(p,'Continue');await btn(p,'I have saved it');await btn(p,'Finish and open')}
const go=async(p,k)=>{await p.evaluate(k=>{ui.cur=k;ui.edit=null;render()},k);await p.waitForTimeout(200)};
const form=async(p,k,v)=>{await p.evaluate(([k,v])=>{const f=document.querySelector(`form[data-k="${k}"]`);for(const[n,x]of Object.entries(v))if(f.elements[n])f.elements[n].value=x;f.requestSubmit()},[k,v]);await p.waitForTimeout(150)};
const reg=(p,name,cls)=>form(p,'stu',{name,cls,st:'Blue',type:'Day Student',disc:'0',consent:'Yes, signed form received'});
async function marks(p,cls,sub,csv){await go(p,'mk');await p.selectOption('[data-u=mkc]',cls);await p.waitForTimeout(150);await p.selectOption('[data-u=mks]',sub);await p.waitForTimeout(150);await p.setInputFiles('#mkf',{name:'m.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});await p.waitForTimeout(250);await p.click('[data-a=mksave]');await p.waitForTimeout(150)}
async function studio(p){await go(p,'ov');await go(p,'studio');await p.waitForTimeout(2500);return p.frames().find(f=>f.url().includes('studio.html'))}
const card=async(f,cls,doc='Report card')=>{await f.evaluate(([c,d])=>{tab='Documents';D.doc=d;D.cls=c;draw()},[cls,doc]);await f.page().waitForTimeout(300);return f.evaluate(()=>[...document.querySelectorAll('.pg')].map(e=>e.innerText.replace(/\s+/g,' ')).join(' '))};
const login=async(p,pin='482915',id='J-STF-0001')=>{await p.evaluate(([i,n])=>auth(i,n),[id,pin]);await p.waitForTimeout(900)};
const flush=async p=>{await p.evaluate(()=>SW_flush());await p.waitForTimeout(200)};
const text=p=>p.locator('#app').innerText(),toast=p=>p.locator('#toast').innerText();
const out=async p=>{await p.evaluate(()=>{ui.role=null;ui.user=null;ui.lg='pick';ui.pn='';ui.dlg=null;render()})};
const WORDS={nur:/Nursery|NURSERY|Baby Class|Middle Class|Top Class|Daycare/,pri:/\bP[1-7]\b|\bPLE\b|Primary (school|division)/i,sec:/\bS[1-6]\b|\bCBC\b|O-level|A-level|Secondary/i};
async function leaks(p,secs){const bad=[];for(const k of await p.evaluate(()=>LITE.filter(x=>x!=='studio'&&lv(x)&&x!=='set'&&x!=='prof'&&!TYPES[db.type].x.includes(x)))){const t=await p.evaluate(k=>{ui.cur=k;render();return document.querySelector('#app .main, #app').innerText+' '+[...document.querySelectorAll('#app option')].map(o=>o.textContent).join(' | ')},k);
  for(const s of Object.keys(WORDS))if(!secs.includes(s)){const m=t.match(WORDS[s]);if(m)bad.push(k+':'+m[0])}}await p.evaluate(()=>{ui.cur='ov';render()});return bad}
const note=(n,x)=>console.log('INFO '+n+'  '+JSON.stringify(x));
const PAY=`"'><img src=x data-xss onerror=window.__x=1><b data-xss>`;
const snap=p=>p.evaluate(()=>{const c=JSON.parse(JSON.stringify(db));delete c.log;for(const r of [...c.stf,...c.stu,...c.par]){delete r.fl;delete r.lk}return c});
const diff=(a,b)=>[...new Set([...Object.keys(a),...Object.keys(b)])].filter(k=>JSON.stringify(a[k])!==JSON.stringify(b[k]));
const hook=p=>p.evaluate(()=>{window.__dl=[];window.print=()=>{};const o=URL.createObjectURL.bind(URL);URL.createObjectURL=b=>{b.text().then(t=>__dl.push(t));return o(b)};HTMLAnchorElement.prototype.click=function(){}});
(async()=>{
 const errs=[],net=[],watch=(p,w)=>{p.on('pageerror',e=>errs.push(w+': '+e.message));p.on('request',r=>{if(!/^(file|data|blob|devtools):/.test(r.url()))net.push(r.url())})};
 let dir=tmp(),{a,p}=await open(dir);watch(p,'head');await setup(p,'Primary school');await hook(p);
 await a.evaluate(({shell})=>{global.ext=[];shell.openExternal=async u=>{ext.push(u)}});
 const put=async(k,v)=>{await go(p,k);await form(p,k,v)};
 await put('fee',{cls:'P4',day:'100000',board:'0'});await go(p,'stu');await reg(p,'Secret Learner','P4');
 await form(p,'stu',{name:'Other Child',consent:'Yes, signed form received',cls:'P4',st:'Blue',type:'Day Student',disc:'0',pn:'Mum Other',par:'0771000002'});
 await form(p,'stu',{name:'=HYPERLINK("http://bad.example","click")',consent:'Yes, signed form received',cls:'P4',st:'Blue',type:'Day Student',disc:'0',pn:'Dad Mine',par:'0771000001'});await p.waitForTimeout(3500);
 await put('acc',{name:'Tee Cher',ph:'0772000001',role:'Teacher'});await put('acc',{name:'Bur Sar',ph:'0772000002',role:'Bursar'});await p.waitForTimeout(3000);
 const who=await p.evaluate(()=>{const f=x=>[x.id,Roles.fresh.get(x.id)];const kid=db.stu.find(s=>s.name.startsWith('=')),par=db.par.find(x=>(x.kids||[]).includes(kid.id));return{teacher:f(db.stf[1]),bursar:f(db.stf[2]),learner:f(kid),parent:par?f(par):null}});
 note('accounts',who);

 // ---- sign-in attacks
 const out2=async()=>{await out(p)};
 const sign=async(pin,id)=>{await out2();await login(p,pin,id);return p.evaluate(()=>ui.role)};
 for(let i=0;i<5;i++)await sign('000001','J-STF-0001');
 check('staff: locked after 5 wrong PINs',await sign('482915','J-STF-0001')===null);
 await flush(p);await a.close();({a,p}=await open(dir));watch(p,'head');await hook(p);
 check('staff: lock survives closing and reopening the app',await sign('482915','J-STF-0001')===null);
 for(let i=0;i<5;i++)await sign('000001',who.learner[0]);check('learner: locked after 5 wrong PINs',await sign(who.learner[1],who.learner[0])===null);
 await p.evaluate(()=>{for(const r of [...db.stf,...db.stu]){delete r.fl;delete r.lk}});
 const rc=await p.evaluate(()=>Object.keys(db.rcv||{}));check('recovery code stored scrambled only',rc.includes('h')&&!(await p.evaluate(()=>db.rcv.p)),rc);
 await out2();const tries=await p.evaluate(async()=>{const r=[];for(let i=0;i<7;i++)r.push(await T1.fgtCheck('AAAA-BBBB-CCCC-DDD'+i));return r});
 check('recovery code: locked after 5 wrong codes',/Too many/.test(tries[5]),tries.slice(-2));
 await p.evaluate(()=>{db.rcv.lk=0;db.rcv.fails=0});
 check('unknown ID is refused',await sign('482915','J-STF-9999')===null);
 check('empty PIN is refused',await sign('','J-STF-0001')===null);

 // ---- what each kind of user can reach and change
 for(const role of ['teacher','bursar','learner','parent']){
  if(!who[role]){check(role+' account exists',false);continue}
  const r=await sign(who[role][1],who[role][0]);check(role+' signs in',!!r,r);if(!r)continue;
  if(await p.locator('form[data-k=mypin]').count()&&await p.evaluate(()=>Roles.mustChange())){note(role+' forced to change PIN',1)}
  await p.evaluate(()=>{__dl.length=0});
  const before=await snap(p);
  if(role==='teacher'||role==='bursar'){
   const pages=await p.evaluate(()=>LITE.filter(k=>lv(k)));note(role+' menu pages',pages);
   const forced=await p.evaluate(()=>{const got=[];for(const k of Object.keys(P).concat('studio','priv','sec','exp','sp','pr','fr','stf','sub','rbac','docs','sms','elc')){if(lv(k))continue;ui.cur=k;try{render()}catch(e){}if(ui.cur===k)got.push(k)}ui.cur='ov';render();return got});
   check(role+' cannot force open a page they have no right to',!forced.length,forced);
   let clicks=0;for(const k of pages.concat('studio')){await go(p,k);const n=await p.locator('#app [data-a]:visible').count();
    for(let i=0;i<Math.min(n,40);i++){await go(p,k);const el=p.locator('#app [data-a]:visible').nth(i);const act=await el.getAttribute('data-a',{timeout:1000}).catch(()=>null);if(!act||['out','menu'].includes(act))continue;await el.click({timeout:1000}).catch(()=>{});clicks++;if(await p.locator('#dlg [data-a=dok]').count())await p.click('#dlg [data-a=dno]',{timeout:1000}).catch(()=>{});await p.evaluate(()=>{const x=document.querySelector('#rsask');x&&x.remove()})}}
   note(role+' buttons clicked',clicks);
   const dl=await p.evaluate(()=>__dl.join('\n'));if(role==='teacher')check('teacher downloads hold no parent phone numbers',!/0771000002/.test(dl),dl.slice(0,200));
  }
  if(!(await p.evaluate(()=>ui.role)))await sign(who[role][1],who[role][0]);
  const screen=await text(p);if(role==='learner'||role==='parent')check(role+' screen shows no other learner',!/Other Child|Secret Learner/.test(screen),screen.slice(0,400));
  // direct calls, as if someone reached the code behind the buttons
  const acts=await p.evaluate(async()=>{const bad={};const role=ui.role,user=ui.user,me=ui.me;const s=()=>{const c=JSON.parse(JSON.stringify(db));delete c.log;return c};
    for(const n of Object.keys(ACT)){if(['out','newacct','theme','lang','menu'].includes(n))continue;ui.role=role;ui.user=user;ui.me=me;ui.dlg=null;const b=s();__dl.length=0;
     const t=document.createElement('button');Object.assign(t.dataset,{r:'0',k:'stu',a:n,i:'0'});try{await ACT[n](t);if(ui.dlg&&ui.dlg.cb){const d=ui.dlg;ui.dlg=null;await d.cb('x')}}catch(e){}
     await new Promise(z=>setTimeout(z,30));const f=s(),ch=Object.keys(b).filter(k=>JSON.stringify(b[k])!==JSON.stringify(f[k]));const leak=/0771000002|Mum Other/.test(__dl.join(''));
     if(ch.length||leak)bad[n]={changed:ch,exportedParentData:leak}}
    ui.role=role;ui.user=user;ui.me=me;return bad});
  note(role+' direct action calls that changed or exported data',acts);
  const kinds=await p.evaluate(async()=>{const bad={},role=ui.role,user=ui.user,me=ui.me,s=()=>{const c=JSON.parse(JSON.stringify(db));delete c.log;return JSON.stringify(c)};
    for(const k of [...Object.keys(SP),'prof','rd','pro','mk','att','feenext','scale','dpo','find','login']){ui.role=role;ui.user=user;ui.me=me;const b=s();const f=document.createElement('form');f.dataset.k=k;
     for(const n of ['name','ph','role','cls','day','board','amt','stu','sid','a','b','title','motto','st','type','disc','email']){const i=document.createElement('input');i.name=n;i.value=n==='role'?'Head Teacher':n==='cls'||n==='a'?'P4':n==='b'?'P5':n==='amt'||n==='day'?'7':'zz';f.append(i)}
     try{await sub(f)}catch(e){}await new Promise(z=>setTimeout(z,20));if(s()!==b)bad[k]=1}
    ui.role=role;ui.user=user;ui.me=me;return Object.keys(bad)});
  note(role+' forms that changed data when submitted',kinds);
  await p.evaluate(b=>{for(const k of Object.keys(b))if(k!=='log')db[k]=b[k];ui.dlg=null},before);
 }

 // ---- CSV exports and spreadsheet formulas
 await out2();await login(p,'482915','J-STF-0001');await hook(p);
 await p.evaluate(()=>{ACT.qd({dataset:{r:'all'}})});await p.waitForTimeout(300);
 const csv=await p.evaluate(()=>__dl.join('\n'));check('learner list export cannot run a spreadsheet formula',!/(^|,)"=HYPERLINK/m.test(csv),(csv.match(/.*HYPERLINK.*/)||[''])[0].slice(0,160));

 // ---- hostile text (as from an imported list or a doctored backup)
 const n=await p.evaluate(PAY=>{const K=/^(name|nm|pn|title|motto|addr|address|tel|ph|par|lr|vr|by|m|w|a|who|note|desc|item|cat|st|email|head|remark|reason|d|label|l|g|rem)$/;let n=0;const walk=(o,d)=>{if(!o||d>5)return;for(const k of Object.keys(o)){const v=o[k];if(typeof v==='string'){if(K.test(k)&&v){o[k]=v+PAY;n++}}else walk(v,d+1)}};
   for(const c of ['prof','stu','par','stf','pay','exp','log','left','rd','docs','sms','dpo','cls','fee','sub','notes','lst','perf','scales','rem','remarks','nar'])walk(db[c],0);
   db.stu.push({id:'J-STU-X'+PAY,name:'X'+PAY,cls:'P4',st:'Blue',type:'Day Student',disc:0});for(const k of Object.keys(db.nar||{}))if(typeof db.nar[k]==='string')db.nar[k]+=PAY;return n},PAY);
 note('text fields poisoned',n);
 const hit=async(where,f=p)=>{await p.waitForTimeout(120);return await f.evaluate(s=>!!(window.__x||(s&&document.querySelector('[data-xss]'))),f!==p).catch(()=>false)?where:null};
 const found=new Set();
 for(const k of await p.evaluate(()=>LITE.concat('studio','priv','det','att','exp','sp','pr','fr','stf','sub','pins','rbac','hol','d1','d2','d3','kid'))){await p.evaluate(k=>{ui.role='a';ui.cur=k;ui.edit=null;try{render()}catch(e){}},k);const h=await hit(k);if(h)found.add(h);await p.evaluate(()=>{document.querySelectorAll('[data-xss]').forEach(e=>e.remove());window.__x=0})}
 await go(p,'ov');await go(p,'studio');await p.waitForTimeout(3000);const fr=p.frames().find(f=>f.url().includes('studio.html'));
 if(fr){const docs=await fr.evaluate(()=>[...new Set([...document.querySelectorAll('[data-a^="doc:"]')].map(e=>e.dataset.a.slice(4)))].concat('Report card','Fees defaulters','Graduation list','Receipt','ID card','Class list','Circular'));
  for(const t of await fr.evaluate(()=>Object.keys(T)))for(const d of docs){await fr.evaluate(([t,d])=>{try{tab=t;D.doc=d;D.cls='P4';draw()}catch(e){}},[t,d]);const h=await hit('studio '+t+'/'+d,fr);if(h){found.add(h);await fr.evaluate(()=>{document.querySelectorAll('[data-xss]').forEach(e=>e.remove());window.__x=0})}}}
 else note('studio frame missing',1);
 for(const[role,u]of[['s','db.stu[db.stu.length-2]'],['p','db.par[0]'],[null,'null']]){await p.evaluate(([role,u])=>{ui.role=role;ui.user=eval(u);ui.lg='pick';ui.kid=0;try{render()}catch(e){}},[role,u]);const h=await hit(role==='s'?'learner screen':role==='p'?'parent screen':'lock screen');if(h)found.add(h)}
 check('hostile text is never run as code',!found.size,[...found]);
 await p.evaluate(()=>{window.__x=0;const d=document.createElement('div');d.innerHTML='<img src=x onerror=window.__x=1>';document.body.append(d)});await p.waitForTimeout(400);
 check('security policy blocks injected code even if text slips through',!(await p.evaluate(()=>window.__x)));

 check('no network requests from the app',!net.length,net.slice(0,5));
 check('no page crashes',!errs.length,[...new Set(errs)].slice(0,12));
 await a.close();

 // ---- what a copied database file gives away (fresh school)
 dir=tmp();({a,p}=await open(dir));await setup(p,'Primary school');await go(p,'stu');await reg(p,'Findable Person','P4');await p.waitForTimeout(2500);await flush(p);
 const rcv=await p.evaluate(()=>db.rcv);await a.close();
 const raw=fs.readdirSync(dir).filter(f=>/schoolway\.db/.test(f)).map(f=>fs.readFileSync(path.join(dir,f)).toString('latin1')).join('');
 note('learner name readable in the database file',raw.includes('Findable Person'));
 check('no readable PIN in the database file',!raw.includes('482915')&&!/"pin":"\d/.test(raw));
 const{hashPin,verifyPin}=require(path.join(APP,'pinhash.js'));const h=await hashPin('482915');let s=Date.now();for(let i=0;i<40;i++)await verifyPin(h,'000000');const ms=(Date.now()-s)/40;
 note('ms per PIN guess, hours to try all 6-digit PINs on one core',[ms,Math.round(ms*1e6/3.6e6*10)/10]);
 console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0)})().catch(e=>{console.error(e);process.exit(2)});
