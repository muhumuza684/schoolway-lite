// End-to-end checks for 0.7.0.  Run:  npm i --no-save playwright-core && node tests/e2e-070.js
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
const yes=async p=>{await p.locator('#dlg button').last().click();await p.waitForTimeout(600)};
const no=async p=>{await p.evaluate(()=>{ui.dlg=null;render()});await p.waitForTimeout(100)};
const put=async(p,page,k,v)=>{await go(p,page);await form(p,k,v)};
const toast=p=>p.locator('#toast').innerText();
(async()=>{
 let dir=tmp(),{a,p}=await open(dir);const errs=[];p.on('pageerror',e=>errs.push(e.message));await setup(p,'Primary school');
 const n=()=>p.evaluate(()=>db.stu.length),base={consent:'Yes, signed form received',name:'Peter Ouma',cls:'P4',st:'Blue',type:'Day Student',disc:'0'};
 await put(p,'fee','fee',{cls:'P4',day:'-5',board:'0'});check('16 negative fee refused',await p.evaluate(()=>db.fee.length)===0);
 await put(p,'fee','fee',{cls:'P4',day:'100000',board:'50000'});
 await put(p,'fee','fee',{cls:'P4',day:'200000',board:'50000'});check('36 asks before replacing fees',await p.locator('#dlg button').count()>0&&await p.evaluate(()=>+db.fee[0].day)===100000);await yes(p);
 check('36 replaced after yes',await p.evaluate(()=>db.fee.length===1&&+db.fee[0].day===200000));
 await put(p,'stu','stu',{...base,disc:'-1'});await put(p,'stu','stu',{...base,par:'abc'});check('16 negative discount and "abc" phone refused',await n()===0,await toast(p));
 await put(p,'stu','stu',{...base,disc:'900000'});check('34 discount above the fee refused',await n()===0);
 await put(p,'stu','stu',{...base,full:'Yes',lin:'LIN1',par:'+256 771 234567'});
 let r=await p.evaluate(()=>[db.stu.length,owe(db.stu[0]),db.stu[0].par]);check('34 full bursary owes nothing; phone tidied',r.join()==='1,0,0771234567',r);
 await put(p,'stu','stu',{...base,name:'Other',lin:'lin1'});check('16 duplicate LIN refused',await n()===1);
 await put(p,'stu','stu',{...base,name:'Payer One'});
 const who=await p.evaluate(()=>Records.label(db.stu[1])),pay={who,term:'Term 1',yr:'2026',amt:'50000',rc:'R001'},np=()=>p.evaluate(()=>db.pay.length);
 await put(p,'pay','pay',pay);await put(p,'pay','pay',{...pay,rc:'r001'});check('17 receipt number cannot repeat',await np()===1);
 await put(p,'pay','pay',{...pay,rc:'',yr:'1999'});check('17 year 1999 refused',await np()===1);
 await put(p,'pay','pay',{...pay,rc:'',amt:'900000000'});check('17 huge payment asks first',await np()===1&&await p.locator('#dlg button').count()>0);await no(p);
 await put(p,'pay','pay',{...pay,rc:''});r=await p.evaluate(()=>db.pay.map(x=>x.rc));check('17 automatic receipt number is new',r.length===2&&new Set(r).size===2,r);
 const cl=await p.evaluate(()=>db.cls.length);await put(p,'cls','cls',{name:'p1',st:'Red'});check('18 P1 cannot be created again',await p.evaluate(()=>db.cls.length)===cl&&await p.evaluate(()=>db.cls.find(c=>c.name==='P1').st)==='Blue, Gold');
 await put(p,'cls','cls',{name:'S1',st:'Red'});check('39 primary school cannot add S1',await p.evaluate(()=>!db.cls.some(c=>c.name==='S1')&&!C.some(c=>/^S\d/.test(c))));
 await go(p,'imp');await p.fill('#imt','Name,Class,Stream\n"Ouma, Peter",P4,blue\nTwice Same,P4,Blue\nTwice Same,P4,Blue\nPeter Ouma,P4,Blue\n');await p.evaluate(()=>document.querySelector('form[data-k=imp]').requestSubmit());await p.waitForTimeout(300);
 r=await p.evaluate(()=>db.imp.map(x=>[x.name,x.st,x.e]));check('20 quoted name stays whole',r[0][0]==='Ouma, Peter'&&!r[0][2],r);
 check('20 repeats are flagged',r[2][2]==='Likely duplicate'&&r[3][2]==='Likely duplicate',r);check('35 "blue" becomes Blue',r[0][1]==='Blue',r);
 await p.evaluate(()=>{db.stu[1].par='xx'});await go(p,'ov');check('16 old bad records are listed',/need fixing/.test(await p.locator('.main').innerText()));
 check('no page errors',!errs.length,errs);await a.close();
 console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0);
})().catch(e=>{console.log('CRASH',e.message.slice(0,600));process.exit(1)});
