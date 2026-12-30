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
const type=async(p,pin)=>{for(const d of pin){await p.click(`[data-a=kp][data-r="${d}"]`);await p.waitForTimeout(80)}await p.waitForTimeout(900)};
const lock=async p=>{await p.getByText('Lock screen').first().click();await p.waitForTimeout(600)};
(async()=>{
 let {a,p}=await open(tmp());const errs=[];p.on('pageerror',e=>errs.push(e.message));await setup(p,'Primary school');
 await go(p,'acc');await form(p,'acc',{name:'Tee Cher',ph:'0772000001',role:'Teacher'});await p.waitForTimeout(3000);
 const [id,pin]=await p.evaluate(()=>[db.stf[1].id,Roles.fresh.get(db.stf[1].id)]);
 await lock(p);await p.click(`[data-a=pick][data-r="${id}"]`);await p.waitForTimeout(300);
 await p.click('[data-a=spin]');await p.waitForTimeout(200);check('lock screen: Show PIN works',await p.locator('.pinshow').count()===1);
 await type(p,pin);check('teacher signs in from the lock screen',await p.evaluate(()=>ui.role==='a'&&ui.user.role==='Teacher'),await p.evaluate(()=>[ui.role,ui.pn]));
 await lock(p);await p.click('[data-a=pick][data-r="J-STF-0001"]');await p.waitForTimeout(300);await type(p,'482915');check('head signs in from the lock screen',await p.evaluate(()=>ui.role==='a'&&Roles.head()));
 await lock(p);await p.click('[data-a=lgm][data-r=fgt]');await p.waitForTimeout(300);check('Forgot PIN screen opens',await p.locator('form[data-k=fgt]').count()===1);
 check('no page errors',!errs.length,errs);await a.close();
 console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0);
})().catch(e=>{console.log('CRASH',e.message.slice(0,600));process.exit(1)});
