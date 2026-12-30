// End-to-end checks for 0.6.0.  Run:  npm i --no-save playwright-core && node tests/e2e-060.js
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
const yes=async p=>{await p.locator('#dlg button').last().click();await p.waitForTimeout(700)};
const pay=async(p,who,amt)=>{await go(p,'pay');await p.evaluate(([w,a])=>{const f=document.querySelector('form[data-k="pay"]');f.elements.who.value=[...f.elements.who.options].map(o=>o.value).filter(v=>v.endsWith(w))[0];f.elements.amt.value=a;f.requestSubmit()},[who,amt]);await p.waitForTimeout(200)};
const login=async p=>{await p.evaluate(()=>auth('J-STF-0001','482915'));await p.waitForTimeout(800)};
const up=async(p,cls,sub,csv)=>{await go(p,'mk');await p.selectOption('[data-u=mkc]',cls);await p.waitForTimeout(150);await p.selectOption('[data-u=mks]',sub);await p.waitForTimeout(150);await p.setInputFiles('#mkf',{name:'m.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});await p.waitForTimeout(300)};
const save=async p=>{if(await p.locator('[data-a=mksave]').count()){await p.click('[data-a=mksave]');await p.waitForTimeout(200)}};
const mk=(p,e,c,s,id)=>p.evaluate(a=>Marks.value(...a),[e,c,s,id]);
(async()=>{
 let dir=tmp(),{a,p}=await open(dir);const errs=[];p.on('pageerror',e=>errs.push(e.message));await setup(p,'Primary & Secondary');
 await go(p,'stu');await reg(p,'Namutebi, Grace','P7');await reg(p,'Okello John','P7');await reg(p,'Okello Peter','P7');await reg(p,'Senior Six','S6');await reg(p,'Senior One','S1');
 await go(p,'mk');await p.selectOption('[data-u=mkc]','P7');await p.waitForTimeout(150);await p.selectOption('[data-u=mks]','English');await p.waitForTimeout(150);
 await p.fill('input[data-m=J-STU-0001][data-e=EOT]','90');await p.fill('input[data-m=J-STU-0001][data-e=BOT]','40');await p.fill('input[data-m=J-STU-0002][data-e=EOT]','abs');await p.click('[data-a=mkgrid]');await p.waitForTimeout(300);
 check('9 marks can be typed',await mk(p,'EOT','P7','English','J-STU-0001')==='90');
 check('30 ABS is accepted',await mk(p,'EOT','P7','English','J-STU-0002')==='ABS');
 await up(p,'P7','Mathematics','Name,BOT,MID,EOT\n"Namutebi, Grace",50,60,91\nOkello,1,2,3\n');await save(p);
 let r=[await mk(p,'BOT','P7','Mathematics','J-STU-0001'),await mk(p,'MID','P7','Mathematics','J-STU-0001'),await mk(p,'EOT','P7','Mathematics','J-STU-0001')];
 check('15 and 32 quoted name, all three columns saved',r.join()==='50,60,91',r);
 check('7 a part name is not saved',await p.evaluate(()=>!Object.keys(db.mk).some(k=>/Mathematics\|J-STU-000[23]/.test(k))));
 await up(p,'P7','Mathematics','ID,Mark\nJ-STU-0001,20');let txt=await p.locator('.main').innerText();
 check('31 asks before replacing',/1 marks will be replaced/.test(txt)&&await mk(p,'EOT','P7','Mathematics','J-STU-0001')==='91');
 await save(p);await p.click('[data-a=mkundo]');await p.waitForTimeout(300);await p.locator('#dlg button').last().click();await p.waitForTimeout(400);
 check('31 upload can be undone',await mk(p,'EOT','P7','Mathematics','J-STU-0001')==='91');
 await up(p,'P7','Mathematics','ID,Midterm\nJ-STU-0001,20');check('15 unknown column is refused',/Column not recognised: Midterm/.test(await p.locator('.main').innerText()));
 let f=await studio(p),t=await card(f,'P7');
 check('12 missing subjects are named',/Missing: Science, Social Studies/.test(t),t.slice(0,900));
 for(const s of ['Science','Social Studies']){await up(p,'P7',s,'ID,Mark\nJ-STU-0001,95');await save(p)}
 f=await studio(p);t=await card(f,'P7');
 check('10 BOT, MID, EOT and Final show',/BOT MID EOT Final/.test(t)&&/Mathematics 50 60 91 91/.test(t),t.slice(0,700));
 check('12 four PLE marks give a total without optional subjects',/Total 371/.test(t)&&/aggregate 4, division 1/i.test(t),t.slice(0,900));
 let res=await card(f,'P7','Results sheet');check('33 results sheet shows aggregate and division',/Agg 4, Div 1/.test(res),res.slice(0,500));
 await f.evaluate(()=>{window.print=()=>{};D.doc='Report card';D.cls='P7';draw()});await p.waitForTimeout(400);await f.locator('#quick button[data-a="Whole class PDF"]').click();await p.waitForTimeout(900);
 const pages=await f.evaluate(()=>document.querySelectorAll('.pg').length);check('38 whole class gives a page each',pages===3,pages);
 // weights
 await go(p,'mk');await p.fill('input[data-wt=BOT][data-f=wt]','20');await p.locator('input[data-wt=BOT][data-f=wt]').dispatchEvent('change');await p.fill('input[data-wt=EOT][data-f=wt]','80');await p.locator('input[data-wt=EOT][data-f=wt]').dispatchEvent('change');await p.waitForTimeout(300);
 r=await p.evaluate(()=>[Marks.final(db.stu[0],'Mathematics'),Marks.weights('S1')]);check('10 school weights apply, S1-S4 kept apart',r[0]===83&&r[1].BOT===0&&r[1].EOT===100,r);
 // A level
 const al=await p.evaluate(()=>SUC('S6'));check('14 S6 has General Paper and subsidiaries',['General Paper','Subsidiary ICT','Subsidiary Mathematics'].every(x=>al.includes(x)),al);
 await go(p,'mk');await p.selectOption('[data-u=mkc]','S6');await p.waitForTimeout(300);
 for(const n of ['Physics','Mathematics','Economics','Subsidiary ICT']){await p.locator(`label:has-text("${n}") input[data-combo="J-STU-0004"]`).first().check();await p.waitForTimeout(250)}
 f=await studio(p);t=await card(f,'S6');check('14 S6 card shows only that learner’s subjects',/General Paper/.test(t)&&/Physics/.test(t)&&!/Chemistry|History|Biology/.test(t),t.slice(0,700));
 // nursery
 await go(p,'stu');const nur=await p.evaluate(()=>CL().find(c=>secOf(c)==='nur'));
 if(nur){await reg(p,'Baby One',nur)}
 check('no page errors',!errs.length,errs);await a.close();
 dir=tmp();({a,p}=await open(dir));await setup(p,'Nursery');await go(p,'stu');const c=await p.evaluate(()=>CL()[0]);await reg(p,'Baby One',c);await go(p,'nar');
 await p.evaluate(()=>{const f=document.querySelector('form[data-k="nar"]');f.elements.who.selectedIndex=0;const t=f.querySelector('textarea,input[name=cm]');t.value='Counts to ten';f.requestSubmit()});await p.waitForTimeout(400);
 f=await studio(p);t=await card(f,c);check('13 nursery note prints',/Counts to ten/.test(t),t.slice(0,600));
 await a.close();
 if(OLD){dir=tmp();({a,p}=await open(dir,OLD));await setup(p,'Primary school');await go(p,'stu');await reg(p,'Old Pupil','P6');await marks(p,'P6','English','ID,Mark\nJ-STU-0001,77');await p.waitForTimeout(3000);await a.close();
  ({a,p}=await open(dir));r=await p.evaluate(()=>[Object.keys(db.mk),db.exm.map(e=>e.title+':'+e.wt),Marks.final(db.stu[0],'English')]);check('upgrade keeps old marks as EOT',r[0][0]==='EOT|P6|English|J-STU-0001'&&r[2]===77,r);await a.close()}
 console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0);
})().catch(e=>{console.log('CRASH',e.message.slice(0,600));process.exit(1)});
