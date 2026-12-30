// End-to-end checks for 0.8.0.  Run:  npm i --no-save playwright-core && node tests/e2e-080.js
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
const login=async(p,id,pin)=>{await p.evaluate(([i,n])=>{ui.role=null;ui.user=null;render();return auth(i,n)},[id,pin]);await p.waitForTimeout(700)};
const put=async(p,page,v)=>{await go(p,page);await form(p,page,v)};
const text=p=>p.locator('#app').innerText();
(async()=>{
 let dir=tmp(),{a,p}=await open(dir);const errs=[];p.on('pageerror',e=>errs.push(e.message));await setup(p,'Primary school');
 let r=await p.evaluate(()=>[db.term.y,db.terms.y,db.askTerm,db.notes.length,Roles.today()]);check('27 term and year come from the date',r[0]===r[4].y&&r[1]===r[0]&&r[2]===1,r);
 check('25 no sample notices',r[3]===0,r);await go(p,'reg');check('25 no Simulate button',!/Simulate a colleague/.test(await text(p)));
 await go(p,'ov');await p.click('[data-a=setterm]');await p.waitForTimeout(400);check('27 school confirms the term',await p.evaluate(()=>!db.askTerm));
 await put(p,'fee',{cls:'P4',day:'100000',board:'0'});await go(p,'stu');await reg(p,'Child One','P4');await form(p,'stu',{name:'Child Two',consent:'Yes, signed form received',cls:'P4',st:'Blue',type:'Day Student',disc:'0',par:'0771000001'});await p.waitForTimeout(3500);
 r=await p.evaluate(()=>{const all=db.stu.concat(db.par,db.stf);return[all.filter(x=>x.pin).length,all.filter(x=>x.pinh).length,all.length,JSON.stringify(db).includes('"pin":"')]});check('23 no readable PIN, all scrambled',r[0]===0&&r[1]===r[2]&&!r[3],r);
 const kid=await p.evaluate(()=>[db.stu[0].id,Roles.fresh.get(db.stu[0].id)]);await login(p,...kid);check('23 learner signs in with the issued PIN',await p.evaluate(()=>ui.role)==='s');await login(p,'J-STF-0001','482915');
 await put(p,'acc',{name:'Tee Cher',ph:'0772000001',role:'Teacher'});await put(p,'acc',{name:'Bur Sar',ph:'0772000002',role:'Bursar'});await p.waitForTimeout(3000);
 const ids=await p.evaluate(()=>db.stf.slice(1).map(x=>[x.id,Roles.fresh.get(x.id),x.role]));check('26 staff roles can be given',ids[0][2]==='Teacher'&&ids[1][2]==='Bursar',ids);
 await login(p,ids[0][0],ids[0][1]);await go(p,'ov');r=await p.evaluate(()=>['fee','pay','def','acc','prof','fo','mk','att'].map(k=>lv(k)));check('21 teacher: marks and attendance, no fees',r.join()==='0,0,0,0,0,0,2,2',r);
 await go(p,'fee');check('21 teacher cannot open fees',await p.evaluate(()=>ui.cur)==='ov');
 await p.evaluate(()=>{const f=document.createElement('form');f.dataset.k='fee';f.innerHTML='<input name=cls value=P4><input name=day value=1><input name=board value=0>';document.body.append(f);f.requestSubmit();ACT.delschool();ACT.roll();ACT.bk&&ACT.bk()});await p.waitForTimeout(400);
 check('21 teacher cannot change fees or delete',await p.evaluate(()=>+db.fee[0].day===100000&&db.stu.length===2&&db.hist.length===0&&!ui.dlg));
 let f=await studio(p),t=await card(f,'P4','Fees defaulters');check('21 teacher sees no balances in Studio',!/100,000/.test(t),t.slice(0,300));
 await go(p,'att');await p.selectOption('[data-u=attc]','P4');await p.waitForTimeout(300);await p.selectOption('select[data-a2]>>nth=0','Absent');await p.evaluate(()=>document.querySelector('form[data-k=att]').requestSubmit());await p.waitForTimeout(400);
 check('26 attendance saves',await p.evaluate(()=>Object.values(db.att).includes('Absent')));
 f=await studio(p);t=await card(f,'P4');check('26 attendance prints on the report card',/absent: 1/.test(t),t.slice(0,900));
 await login(p,ids[1][0],ids[1][1]);r=await p.evaluate(()=>['fee','pay','mk','acc','att'].map(k=>lv(k)));check('21 bursar: fees, no marks',r.join()==='2,2,0,0,0',r);
 await put(p,'fee',{cls:'P5',day:'5000',board:'0'});check('21 bursar can set fees',await p.evaluate(()=>db.fee.length)===2);
 await login(p,'J-STF-0001','482915');await go(p,'me');await form(p,'mypin',{old:'482915',p1:'123456',p2:'123456'});check('22 123456 is refused',await p.evaluate(()=>pinOk(db.stf[0],'482915')));
 await form(p,'mypin',{old:'482915',p1:'730519',p2:'730519'});await p.waitForTimeout(600);check('22 own PIN can be changed',await p.evaluate(()=>pinOk(db.stf[0],'730519')));
 await go(p,'pins');await p.selectOption('[data-u=pinc]','P4');await p.waitForTimeout(300);await p.click('[data-a=pinclass]');await p.waitForTimeout(400);await p.locator('#dlg button').last().click();await p.waitForTimeout(1500);check('23 class PIN slips can be made',(await text(p)).includes(await p.evaluate(()=>Roles.fresh.get(db.stu[1].id))));
 check('no page errors',!errs.length,errs);
 // speed
 await p.evaluate(()=>{for(let i=0;i<2000;i++){const id='J-STU-'+String(1000+i),cls='P'+(1+i%7);db.stu.push({id,name:'Load Pupil '+i,cls,st:'Blue',type:'Day Student',disc:0});for(const s of SUT(cls).slice(0,4))for(const e of ['BOT','MID','EOT'])db.mk[[e,cls,s,id].join('|')]=String(40+i%55);db.pay.push({rc:'L'+i,stu:'Load Pupil '+i,sid:id,amt:1000,d:td(),term:'Term 1',yr:'2026'})}});
 const marksN=await p.evaluate(()=>Object.keys(db.mk).length);
 let s=Date.now();await p.evaluate(()=>window.SW_snapshot());const prep=Date.now()-s;
 await go(p,'ov');s=Date.now();await p.evaluate(()=>{ui.cur='studio';ui.studioOpen={doc:'Report card'};render()});let fr;for(let i=0;i<300;i++){fr=p.frames().find(x=>x.url().includes('studio.html'));if(fr&&await fr.evaluate(()=>document.querySelector('.pg')&&[...document.querySelectorAll('.pg')].some(x=>/Load Pupil/.test(x.innerText))).catch(()=>false))break;await p.waitForTimeout(50)}const open_=Date.now()-s;
 check('28 Studio opens in under 3 s at 2,000 learners',open_<3000,[prep,open_]);console.log('INFO marks',marksN,'prepare ms',prep,'open ms',open_);
 await a.close();
 if(OLD){dir=tmp();({a,p}=await open(dir,OLD));await setup(p,'Primary school');await go(p,'stu');await reg(p,'Old Pupil','P6');await p.waitForTimeout(3000);await a.close();
  ({a,p}=await open(dir));await p.waitForTimeout(3500);r=await p.evaluate(()=>[db.stu[0].pin||null,db.stu[0].pinh||null,db.stf[0].pin||null,db.stf[0].role,db.notes.length]);check('upgrade removes readable and old learner PINs',r[0]===null&&r[1]===null&&r[2]===null&&r[3]==='Head Teacher',r);
  await login(p,'J-STF-0001','482915');check('upgrade: head teacher still signs in',await p.evaluate(()=>ui.role)==='a');await a.close()}
 console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0);
})().catch(e=>{console.log('CRASH',e.message.slice(0,600));process.exit(1)});
