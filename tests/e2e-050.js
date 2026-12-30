// End-to-end checks for 0.5.0.  Run:  npm i --no-save playwright-core && node tests/e2e-050.js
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
const login=async p=>{await p.evaluate(()=>auth('J-STF-0001','482915'));await p.waitForTimeout(800);await p.evaluate(async()=>{if(window.Roles&&Roles.mustChange){if(Roles.mustChange()){const f=document.querySelector('form[data-k=mypin]');f.elements.old.value='482915';f.elements.p1.value='739204';f.elements.p2.value='739204';f.requestSubmit();await new Promise(r=>setTimeout(r,900));await setOwnPin(ui.user,'482915')}}});};
(async()=>{
 let dir=tmp(),{a,p}=await open(dir);await setup(p,'Primary & Secondary');
 await go(p,'stu');await reg(p,'Okello John','P6');await reg(p,'Okello John','P6');await reg(p,'Seven Learner','P7');
 await p.evaluate(()=>{['P6','P7'].forEach(c=>db.fee.push({cls:c,day:100000,board:0,inst:1}))});
 await pay(p,'J-STU-0001',60000);
 let r=await p.evaluate(()=>db.stu.map(s=>[paid(s),owe(s)]));check('4 same names keep separate balances',r[0][0]===60000&&r[1][0]===0&&r[1][1]===100000,r);
 await marks(p,'P6','English','ID,Mark\nJ-STU-0001,88\nJ-STU-0002,40');
 let f=await studio(p),before=await card(f,'P6');check('report card shows the mark',/English 88/.test(before),before.slice(0,400));
 await go(p,'roll');await p.click('[data-a=roll]');await p.waitForTimeout(300);await yes(p);
 r=await p.evaluate(()=>[db.term.n,Object.keys(db.mk).length,db.stu.map(s=>paid(s)),db.stu.map(s=>bfs(s)),db.hist.length]);
 check('3 new term starts with no marks',r[0]==='Term 2'&&r[1]===0&&r[4]===1,r);
 check('balances carry forward per learner',r[3][0]===40000&&r[3][1]===100000,r);
 await marks(p,'P6','English','ID,Mark\nJ-STU-0001,51');
 f=await studio(p);let now=await card(f,'P6');check('3 new term card shows only new marks',/English 51/.test(now)&&!/English 88/.test(now)&&/Term 2/.test(now),now.slice(0,400));
 let tr=await card(f,'P6','Transcript');check('37 transcript lists both terms',/Term 1/.test(tr)&&/Term 2/.test(tr),tr.slice(0,400));
 await p.selectOption('[data-u=sterm]',{index:1});await p.waitForTimeout(3000);f=p.frames().filter(x=>x.url().includes('studio.html')).pop();
 let old=await card(f,'P6');check('37 last term card reprints unchanged',old===before,[before.slice(0,300),old.slice(0,300)]);
 await a.close();({a,p}=await open(dir));await login(p);
 r=await p.evaluate(()=>[db.hist.length,db.stu.map(s=>s.id),db.pay[0].sid]);check('history and payment links survive a restart',r[0]===1&&r[2]==='J-STU-0001',r);
 // promotion
 await go(p,'pro');
 await p.evaluate(()=>Records.promote('P7','P4'));check('19 P7 cannot move into P4',await p.evaluate(()=>db.stu.filter(s=>s.cls==='P7').length)===1);
 await p.evaluate(()=>Records.promote('P6','P7'));await p.waitForTimeout(300);check('19 cannot merge into a class that has learners',await p.evaluate(()=>db.stu.filter(s=>s.cls==='P6').length)===2);
 await p.evaluate(()=>Records.promote('P7','Completed school'));await p.waitForTimeout(300);await yes(p);
 await p.evaluate(()=>Records.promote('P6','P7'));await p.waitForTimeout(300);await yes(p);
 r=await p.evaluate(()=>[db.stu.map(s=>s.cls),db.left.map(s=>s.lr),db.left.map(owe)]);check('19 top class completes, next moves up',r[0].join()==='P7,P7'&&r[1][0]==='Completed school',r);
 await p.evaluate(()=>ACT.unpro());await p.waitForTimeout(300);check('19 promotion can be undone',await p.evaluate(()=>db.stu.filter(s=>s.cls==='P6').length)===2);
 // a leaver is not billed again
 await p.evaluate(()=>{const s=db.stu.pop();s.lt=td();s.lr='moved';db.left.push(s)});const owed=await p.evaluate(()=>owe(db.left.at(-1)));
 await go(p,'roll');await p.click('[data-a=roll]');await p.waitForTimeout(300);await yes(p);
 r=await p.evaluate(()=>[owe(db.left.at(-1)),db.term.n]);check('a leaver keeps the balance with no new fee',r[0]===owed&&r[1]==='Term 3',[owed,r]);
 await a.close();
 if(OLD){dir=tmp();({a,p}=await open(dir,OLD));await setup(p,'Primary school');await go(p,'stu');await reg(p,'Same Name','P6');await reg(p,'Same Name','P6');await reg(p,'Only One','P6');
  await marks(p,'P6','English','ID,Mark\nJ-STU-0003,77');
  await p.evaluate(()=>ACT.roll());await p.waitForTimeout(300);await yes(p);
  await p.evaluate(()=>{db.pay.push({rc:'R1',stu:'Same Name',amt:'5000',d:td(),term:db.term.n,yr:'2026'},{rc:'R2',stu:'Only One',amt:'7000',d:td(),term:db.term.n,yr:'2026'})});await p.waitForTimeout(3500);await a.close();
  ({a,p}=await open(dir));await login(p);await go(p,'ov');
  r=await p.evaluate(()=>[db.pay.map(x=>x.sid||null),db.askMarks,Records.unlinked().length]);check('upgrade links clear payments and lists unclear ones',r[0][0]===null&&r[0][1]==='J-STU-0003'&&r[2]===1,r);
  check('upgrade asks which term old marks belong to',r[1]===1&&await p.locator('[data-a=mkprev]').count()===1,r);
  await p.selectOption('select[data-link=R1]',{index:2});await p.waitForTimeout(400);check('bursar can link a payment',await p.evaluate(()=>db.pay[0].sid)==='J-STU-0002');
  await p.click('[data-a=mkprev]');await p.waitForTimeout(500);r=await p.evaluate(()=>[Object.keys(db.mk).length,db.hist.map(h=>h.n+' '+Object.keys(h.mk).length)]);check('old marks move to the previous term',r[0]===0&&r[1][0]==='Term 1 1',r);
  await a.close()}
 console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0);
})().catch(e=>{console.log('CRASH',e.message.slice(0,600));process.exit(1)});
