// End-to-end checks for 0.10.0.  Run:  npm i --no-save playwright-core && node tests/e2e-100.js
// Uses a temporary data folder. Backups go to your Documents folder, so run it on a test PC only.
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
// click the real application menu item; only the operating system's own dialogs are stubbed
const restore=async(a,p,file,answer=0,pin='482915')=>{await a.evaluate(({dialog,Menu},[f,ans])=>{global.seen=[];dialog.showOpenDialogSync=()=>f?[f]:undefined;dialog.showMessageBoxSync=(w,o)=>{seen.push(o.message+' '+o.detail);return ans};dialog.showMessageBox=(w,o)=>{seen.push(o.message+' '+(o.detail||''));return Promise.resolve({response:0})};dialog.showErrorBox=(t,m)=>{seen.push(t+' '+m)};
   Menu.getApplicationMenu().items.find(i=>i.label==='Schoolway').submenu.items.find(i=>i.label==='Restore from a backup...').click()},[file,answer]);
  await p.waitForTimeout(500);if(pin!==null&&await p.locator('#rsask').count()){await p.fill('#rsask input',pin);await p.click('#rsask button.pb');await p.waitForTimeout(1200)}
  return a.evaluate(()=>seen.join(' || '))};
(async()=>{
 const errs=[],watch=p=>p.on('pageerror',e=>errs.push(e.message));
 // each school type shows only its own sections
 for(const[label,secs]of[['Daycare / Nursery',['nur']],['Primary school',['pri']],['Secondary school',['sec']],['Nursery & Primary',['nur','pri']],['Primary & Secondary',['pri','sec']],['Nursery & Secondary',['nur','sec']],['Nursery, Primary & Secondary',['nur','pri','sec']]]){
  const{a,p}=await open(tmp());watch(p);await setup(p,label);
  const got=await p.evaluate(()=>[db.secs,[...new Set(db.cls.map(c=>c.sec))]]);check(label+': only its classes',got[1].sort().join()===[...secs].sort().join(),got);
  const bad=await leaks(p,secs);check(label+': no other section on any page',!bad.length,bad);
  if(!(secs.length===1&&secs[0]==='nur')){const first=await p.evaluate(()=>C.find(c=>secOf(c)!=='nur'));await go(p,'stu');await reg(p,'First Child',first);const f=await studio(p);const c=await f.evaluate(()=>[CLS.join(),SUB(CLS[0]).join()]);const t=c.join(' ');check(label+': Studio has only its classes',Object.keys(WORDS).every(s=>secs.includes(s)||!WORDS[s].test(t)),c)}
  await a.close()}

 let dir=tmp(),{a,p}=await open(dir);watch(p);await setup(p,'Primary school');
 // consent
 await go(p,'stu');await form(p,'stu',{name:'No Consent',cls:'P4',st:'Blue',type:'Day Student',disc:'0'});
 check('consent: registration without it is refused',await p.evaluate(()=>db.stu.length)===0,await toast(p));
 await form(p,'fee',{}).catch(()=>{});await go(p,'fee');await form(p,'fee',{cls:'P4',day:'100000',board:'0'});
 await go(p,'stu');await reg(p,'Ann One','P4');await form(p,'stu',{name:'Ben Two',cls:'P4',st:'Blue',type:'Day Student',disc:'0',consent:'Yes, signed form received',pn:'Mrs Two',par:'0771234567'});
 check('consent: date is recorded',await p.evaluate(()=>db.stu.every(s=>/\d{4}-/.test(s.cn))));
 await go(p,'priv');let t=await text(p);check('privacy page lists consent and warns about registration',/0 of 2 learners/.test(t)&&/registration number/i.test(t),t.slice(0,300));
 await form(p,'dpo',{name:'Jane DPO',tel:'0772000000',reg:'PDPO-TEST-1',until:'2030-01-01'});check('officer saved and in the notice',/Jane DPO/.test(await text(p))&&!/No data protection registration/.test(await text(p)));
 const rec=await p.evaluate(()=>School.record(db.stu[1].id));check('a learner record can be exported without PINs',/Ben Two/.test(rec)&&/0771234567/.test(rec)&&!/pin/i.test(rec),rec.slice(0,300));

 // marks and school-set grades
 for(const s of ['English','Mathematics','Science','Social Studies'])await marks(p,'P4',s,'ID,Mark\nJ-STU-0001,83\nJ-STU-0002,47');
 await go(p,'gr');
 const save=rows=>p.evaluate(rows=>{const f=[...document.querySelectorAll('form[data-k=scale]')].find(x=>x.elements.key.value==='ple');let i=0;for(;f.elements['g'+i];i++){const r=rows[i]||['','',''];f.elements['g'+i].value=r[0];f.elements['m'+i].value=r[1];f.elements['d'+i].value=r[2]}f.requestSubmit()},rows);
 const before=await p.evaluate(()=>JSON.stringify(db.ple));
 await save([['A','50','x'],['B','10','y']]);check('grades: a scale not starting at 0 is refused',await p.evaluate(()=>JSON.stringify(db.ple))===before,await toast(p));
 await save([['A','50','x'],['A','0','y']]);check('grades: repeated names are refused',await p.evaluate(()=>JSON.stringify(db.ple))===before);
 await save([['Star','80','Brilliant work'],['Good','45','Well done'],['Try','0','Keep trying']]);
 let r=await p.evaluate(()=>[band(83,'P4')[0],band(47,'P4')[0],band(10,'P4')[0],db.ple.map(x=>x.slice(1,3))]);check('grades: the school\'s own grades apply',r.slice(0,3).join()==='Star,Good,Try',r);
 let f=await studio(p),html=await card(f,'P4');check('grades: Studio report card uses them',/83 83 Star/.test(html)&&/Star 80\+/.test(html),html.slice(0,500));

 // learner and parent sign-in
 const pins=await p.evaluate(()=>{const s=db.stu[0],q=db.par[0];return[issuePin(s),issuePin(q)]});await flush(p);await a.close();({a,p}=await open(dir));watch(p);
 const fam=async(id,pin)=>{await out(p);await p.click('[data-a=lgm][data-r=fam]');await p.fill('form[data-k=login] input[name=id]',id);await p.fill('form[data-k=login] input[name=pin]',pin);await p.click('form[data-k=login] button.pb');await p.waitForTimeout(1200)};
 await fam('STU-0001','000000');check('learner: wrong PIN refused',await p.evaluate(()=>!ui.role));
 await fam('stu-1',pins[0]);t=await text(p);check('learner: signs in from the lock screen and sees own record',await p.evaluate(()=>ui.role)==='s'&&/Ann One/.test(t)&&!/Ben Two/.test(t),t.slice(0,300));
 check('learner: report card shows the school grade',/83/.test(t)&&/Star/.test(t),t.slice(-600));
 await p.evaluate(()=>ACT.perase({dataset:{r:'J-STU-0002'}}));check('learner: cannot use staff actions',await p.evaluate(()=>!ui.dlg));
 await fam('PAR-0001',pins[1]);t=await text(p);check('parent: sees own child only',await p.evaluate(()=>ui.role)==='p'&&/Ben Two/.test(t)&&!/Ann One/.test(t),t.slice(0,300));
 await p.evaluate(()=>{School.IDLE.family=1500});await p.waitForTimeout(7500);check('idle learner or parent is signed out',await p.evaluate(()=>!ui.role));

 // erasing a leaver
 await login(p);await p.evaluate(()=>{const x=db.stu.shift();x.lt=td();x.lr='Moved';db.left.push(x);ui.cur='priv';render()});
 await p.click('[data-a=perase]');await p.locator('#dlg button').last().click();await p.waitForTimeout(400);
 r=await p.evaluate(()=>[db.left[0].name,JSON.stringify(db).includes('Ann One'),db.stu.length]);const where=await p.evaluate(()=>Object.keys(db).filter(k=>JSON.stringify(db[k]??null).includes('Ann One')).map(k=>k+': '+JSON.stringify(db[k]).slice(Math.max(0,JSON.stringify(db[k]).indexOf('Ann One')-120),JSON.stringify(db[k]).indexOf('Ann One')+40)));console.log('INFO name still in',JSON.stringify(where));
 check('a leaver\'s details can be removed',/Removed/.test(r[0])&&!r[1]&&r[2]===1,r);

 // Restore from the real menu
 await flush(p);const good=await p.evaluate(()=>window.schoolway.safety('test'));
 await p.evaluate(()=>{db.stu[0].name='Changed After Backup'});await flush(p);
 const name=()=>p.evaluate(()=>db.stu[0].name);
 await out(p);let s=await restore(a,p,good);check('restore: blocked when nobody is signed in',/needs the head teacher/.test(s),s);
 await login(p);await p.evaluate(()=>{window.keep=window.SW_confirmRestore;window.SW_confirmRestore=()=>{throw new Error('boom')}});
 s=await restore(a,p,good);check('restore: blocked when the check itself crashes',/could not check/.test(s)&&await name()==='Changed After Backup',s);
 await p.evaluate(()=>{window.SW_confirmRestore=window.keep});
 s=await restore(a,p,good,0,'111222');check('restore: a wrong PIN does not get through',await p.locator('#rsask').count()===1&&await name()==='Changed After Backup'&&!/Replace ALL/.test(s),s);
 await p.click('#rsask button.ob');await p.waitForTimeout(400);
 const junk=path.join(dir,'junk.db');fs.writeFileSync(junk,'not a database');s=await restore(a,p,junk);check('restore: a damaged file changes nothing',/Nothing was changed/.test(s)&&await name()==='Changed After Backup',s);
 s=await restore(a,p,good,1);check('restore: Cancel changes nothing',/Replace ALL/.test(s)&&/1 learners/.test(s)&&await name()==='Changed After Backup',s);
 s=await restore(a,p,good,0);await p.waitForTimeout(4500);
 check('restore: the backup comes back',await name()==='Ben Two',[s,await name()]);
 check('restore: it is written in the activity log',await p.evaluate(()=>db.log.some(l=>/Restored the backup/.test(l.m))));
 const docs=path.dirname(good);check('restore: a copy of the replaced data was made',fs.readdirSync(docs).some(n=>n.startsWith('Schoolway-before-restore')));
 const real=errs.filter(e=>e!=='boom');check('no page errors',real.length===0,real);await a.close();
 console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0)})().catch(e=>{console.log('CRASH',e.message.slice(0,900));process.exit(1)});
