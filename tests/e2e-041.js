// End-to-end checks for 0.4.1.  Run:  npm i --no-save playwright-core && node tests/e2e-041.js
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
(async()=>{
 let dir=tmp(),{a,p}=await open(dir);await setup(p,'Primary & Secondary');
 const subs=await p.evaluate(()=>SUC('S1'));check('5 S1 has English, Maths, RE',['English','Mathematics','Religious Education'].every(x=>subs.includes(x)),subs);
 await go(p,'stu');await reg(p,'Alpha One','P7');await reg(p,'Beta Two','P7');await reg(p,'Gamma Three','P7');
 await p.evaluate(()=>ACT.del({dataset:{k:'stu',r:'2'}}));await p.waitForTimeout(300);await p.locator('#dlg button').last().click();await p.waitForTimeout(300);
 await go(p,'stu');await reg(p,'Delta Four','P7');let ids=await p.evaluate(()=>db.stu.map(s=>s.id));check('2 deleted ID is not reused',ids[2]==='J-STU-0004',ids);
 const all=await p.evaluate(()=>SUT('P7'));
 for(const s of all){const core=['English','Mathematics','Science','Social Studies'].includes(s);await marks(p,'P7',s,'ID,Mark\nJ-STU-0001,'+(core?95:10)+'\nJ-STU-0002,'+(core?70:99))}
 // rename Social Studies: the aggregate must still work
 await p.evaluate(()=>{const s=db.subs.find(x=>x.code==='SST');const e=T1.saveSub({id:s.id,name:'SST and RE',code:'SST',type:'core',counts:'on'});if(e)throw e});
 let f=await studio(p),t=await card(f,'P7');
 check('11 aggregate shows after renaming',/aggregate 4\b/i.test(t),t.slice(0,600));
 check('6 position follows counting subjects',/Total 380, average 95, class position 1 of 2/.test(t.split('Beta Two')[0]),t.slice(0,600));
 check('24 no invented motto or phone',!/Learning for life|0700000000|0772 000 000/.test(t),t.slice(0,200));
 // big picture
 await f.evaluate(()=>{tab='School kit';draw()});await p.waitForTimeout(400);
 const big=await p.evaluate(()=>{const c=document.createElement('canvas');c.width=c.height=2500;const x=c.getContext('2d'),d=x.createImageData(2500,2500);for(let i=0;i<d.data.length;i++)d.data[i]=i%4==3?255:Math.random()*256;x.putImageData(d,0,0);return c.toDataURL('image/png').split(',')[1]});
 const inp=await f.$('input[data-img="signature"], input[data-img^="sign"]');if(inp){await inp.setInputFiles({name:'s.png',mimeType:'image/png',buffer:Buffer.from(big,'base64')});await p.waitForTimeout(4000)}
 const size=await p.evaluate(()=>(db.studio||'').length);check('29 a huge picture is shrunk and saved',!!inp&&big.length>8e6&&size>1000&&size<3e6,[!!inp,big.length,size]);
 // lock screen and wipe
 await go(p,'ov');await p.getByText('Lock screen').first().click();await p.waitForTimeout(500);
 check('1 no Create a new school on lock screen',await p.getByText('Create a new school').count()===0);
 const n=await p.evaluate(()=>{ACT.newacct();return[db.stu.length,ui.role]});check('1 the action is refused too',n[0]===3&&n[1]!=='w',n);
 await a.close();
 // close at once
 ({a,p}=await open(dir));await p.evaluate(()=>auth('J-STF-0001','482915'));await p.waitForTimeout(800);await p.evaluate(async()=>{if(window.Roles&&Roles.mustChange){if(Roles.mustChange()){const f=document.querySelector('form[data-k=mypin]');f.elements.old.value='482915';f.elements.p1.value='739204';f.elements.p2.value='739204';f.requestSubmit();await new Promise(r=>setTimeout(r,900));await setOwnPin(ui.user,'482915')}}});await go(p,'stu');await reg(p,'Last Second','P7');await a.close();
 ({a,p}=await open(dir));check('8 entry made just before closing is kept',await p.evaluate(()=>db.stu.some(s=>s.name==='Last Second')));
 check('29 picture still there after restart',await p.evaluate(()=>(db.studio||'').length)===size);
 await p.evaluate(()=>auth('J-STF-0001','482915'));await p.waitForTimeout(800);await p.evaluate(async()=>{if(window.Roles&&Roles.mustChange){if(Roles.mustChange()){const f=document.querySelector('form[data-k=mypin]');f.elements.old.value='482915';f.elements.p1.value='739204';f.elements.p2.value='739204';f.requestSubmit();await new Promise(r=>setTimeout(r,900));await setOwnPin(ui.user,'482915')}}});
  // delete school: needs PIN, leaves a full backup, clears old marks
 await go(p,'prof');await p.fill('#dn','Test School');await p.click('[data-a=delschool]');await p.waitForTimeout(500);check('1 delete needs the PIN',await p.evaluate(()=>db.stu.length)===4);
 await p.fill('#dn','Test School');await p.fill('#dp','482915');await p.click('[data-a=delschool]');await p.waitForTimeout(1500);
 const bdir=await a.evaluate(({app})=>require('path').join(app.getPath('documents'),'Schoolway Backups')).catch(()=>null)||[path.join(os.homedir(),'Documents','Schoolway Backups'),path.join(os.homedir(),'Schoolway Backups')].find(d=>fs.existsSync(d));
 const {Store}=require('../store');const keep=fs.readdirSync(bdir).filter(x=>x.includes('before-delete')).sort().pop();
 check('1 backup before delete holds every learner',keep&&Store.readSnapshot(path.join(bdir,keep)).stu.length===4,keep);
 await setup(p,'Primary school');check('new school starts with no old marks',await p.evaluate(()=>Object.keys(db.mk).length===0&&db.stu.length===0));
 check('new school starts with no term history',await p.evaluate(()=>(db.hist||[]).length===0));
 await a.close();
 // upgrade of data made by 0.4.0
 if(OLD){dir=tmp();({a,p}=await open(dir,OLD));await setup(p,'Primary & Secondary');await go(p,'stu');await reg(p,'Old A','S1');await reg(p,'Old B','S1');await reg(p,'Old C','P7');
  await p.evaluate(()=>{db.stu.splice(1,1)});await go(p,'stu');await reg(p,'Old D','S1');await marks(p,'P7','English','ID,Mark\nJ-STU-0003,66');await p.waitForTimeout(3500);
  const before=await p.evaluate(()=>[db.stu.length,Object.keys(db.mk).length,db.stu.map(s=>s.id)]);await a.close();
  ({a,p}=await open(dir));const after=await p.evaluate(()=>[db.stu.length,Object.keys(db.mk).length,db.stu.map(s=>s.id),SUC('S1')]);
  check('upgrade keeps learners and marks',after[0]===before[0]&&after[1]===before[1],[before,after]);
  check('upgrade adds English to S classes',after[3].includes('English')&&after[3].includes('Mathematics'),after[3]);
  await p.evaluate(()=>auth('J-STF-0001','482915'));await p.waitForTimeout(800);await p.evaluate(async()=>{if(window.Roles&&Roles.mustChange){if(Roles.mustChange()){const f=document.querySelector('form[data-k=mypin]');f.elements.old.value='482915';f.elements.p1.value='739204';f.elements.p2.value='739204';f.requestSubmit();await new Promise(r=>setTimeout(r,900));await setOwnPin(ui.user,'482915')}}});await go(p,'ov');
  const dup=await p.locator('[data-a=newid]').count();check('upgrade lists a duplicate ID',dup===1,before);
  if(dup){await p.click('[data-a=newid]');await p.waitForTimeout(400);ids=await p.evaluate(()=>db.stu.map(s=>s.id));check('duplicate gets a new ID',new Set(ids).size===ids.length,ids)}
  await a.close()}
 console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0);
})().catch(e=>{console.log('CRASH',e.message.slice(0,600));process.exit(1)});
