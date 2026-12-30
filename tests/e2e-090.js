// End-to-end checks for 0.9.0.  Run:  npm i --no-save playwright-core && OLD_APP=<0.4.0 folder> node tests/e2e-090.js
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
const login=async(p,pin='482915')=>{await p.evaluate(n=>auth('J-STF-0001',n),pin);await p.waitForTimeout(900)};
const flush=async p=>{await p.evaluate(()=>SW_flush());await p.waitForTimeout(200)};
const toast=p=>p.locator('#toast').innerText();
const frame=p=>p.frames().filter(f=>f.url().includes('studio.html')).pop();
const scan=p=>p.evaluate(()=>{const out={classes:C.filter(c=>/^S\d/.test(c)),pages:[]};for(const k of LITE){if(k==='studio')continue;ui.cur=k;render();const t=document.querySelector('#app').innerText+' '+[...document.querySelectorAll('#app option')].map(o=>o.textContent).join(' | ');if(/\bS[1-6]\b/.test(t))out.pages.push(k)}ui.cur='ov';render();return out});
(async()=>{
 // 39: the class list survives a restart
 let dir=tmp(),{a,p}=await open(dir);const errs=[];p.on('pageerror',e=>errs.push(e.message));await setup(p,'Primary school');
 await go(p,'cls');await form(p,'cls',{name:'P4',st:'Blue, Purple'}).catch(()=>{});await p.evaluate(()=>{const c=db.cls.find(x=>x.name==='P4');c.st='Blue, Purple';});
 await go(p,'stu');await reg(p,'Ann One','P4');await flush(p);await a.close();({a,p}=await open(dir));p.on('pageerror',e=>errs.push(e.message));await login(p);
 let r=await scan(p);check('39 no S classes on any page after restart',r.classes.length===0&&r.pages.length===0,r);
 check('39 own stream survives a restart',await p.evaluate(()=>ST.includes('Purple')));
 let f=await studio(p);r=await f.evaluate(()=>CLS.filter(c=>/^S\d/.test(c)));check('39 Studio has no S classes after restart',r.length===0,r);
 check('a new school is not asked to change PIN',await p.evaluate(()=>!Roles.mustChange()));

 // 36: fees are kept per term
 await p.evaluate(()=>{ui.cur='fee';render()});await form(p,'fee',{cls:'P4',day:'100000',board:'0'});
 await form(p,'feenext',{cls:'P4',day:'130000',board:'0'});
 check('36 next term fee does not change this term',await p.evaluate(()=>due(db.stu[0]))===100000,await toast(p));
 await go(p,'roll');await p.click('[data-a=roll]');await p.waitForTimeout(300);await yes(p);
 r=await p.evaluate(()=>[due(db.stu[0]),owe(db.stu[0]),db.feeh,db.feeNext||null,db.term.n]);
 check('36 new fee starts with the new term',r[0]===130000&&r[1]===230000&&r[3]===null,r);
 await go(p,'fee');await form(p,'fee',{cls:'P4',day:'150000',board:'0'});await yes(p);
 let t=await p.locator('#app').innerText();check('36 past term still shows its old fee',/Fees in past terms/i.test(t)&&/100,000/.test(t)&&/150,000/.test(t),t.slice(-500));
 await flush(p);await a.close();({a,p}=await open(dir));p.on('pageerror',e=>errs.push(e.message));await login(p);
 check('36 fee history survives a restart',await p.evaluate(()=>Object.values(db.feeh)[0][0].day)===100000);

 // 29: a very large photo, stored as a picture, survives a restart
 f=await studio(p);await f.evaluate(()=>{tab='School kit';draw()});
 const big=await p.evaluate(()=>{const c=document.createElement('canvas');c.width=c.height=1800;const x=c.getContext('2d'),d=x.createImageData(1800,1800);for(let i=0;i<d.data.length;i+=65536)crypto.getRandomValues(d.data.subarray(i,i+65536));for(let i=3;i<d.data.length;i+=4)d.data[i]=255;x.putImageData(d,0,0);return c.toDataURL('image/png').split(',')[1]});
 const buf=Buffer.from(big,'base64');console.log('INFO photo MB',(buf.length/1048576).toFixed(1));
 await f.evaluate(()=>{window.said=[];new MutationObserver(m=>m.forEach(x=>{const t=(x.target.textContent||'').trim();if(t==='Saved'||t.startsWith('Design NOT'))said.push(t)})).observe(document.body,{subtree:true,childList:true,characterData:true})});const key=await f.evaluate(()=>document.querySelector('input[data-img]').dataset.img);
 await f.locator('input[data-img]').first().setInputFiles({name:'big.png',mimeType:'image/png',buffer:buf});await p.waitForTimeout(5000);
 r=await p.evaluate(async()=>[(db.studio||'').length,(db.studio||'').includes('data:image'),/asset:[0-9a-f]{24}/.test(db.studio),(await window.schoolway.assetList()).length]);
 check('29 design names the picture and does not hold it',!r[1]&&r[2]&&r[3]>=1&&r[0]<200000,r);
 check('29 shows Saved',await f.evaluate(()=>said.includes('Saved')),await f.evaluate(()=>said));
 const had=await f.evaluate(k=>K[k],key);
 await flush(p);await a.close();({a,p}=await open(dir));p.on('pageerror',e=>errs.push(e.message));await login(p);f=await studio(p);
 r=await f.evaluate(k=>K[k]||'',key);check('29 picture is back after restart',r.startsWith('data:image/')&&r===had,[r.slice(0,40),r.length,had.length]);
 // a design saved by an older version holds the picture inside its text
 await p.evaluate(async k=>{const o=JSON.parse(db.studio);const id=db.studio.match(/asset:([0-9a-f]{24})/)[1],x=await window.schoolway.assetGet(id);let raw='';new Uint8Array(x.bytes).forEach(b=>raw+=String.fromCharCode(b));db.studio=db.studio.split('asset:'+id).join('data:'+x.mime+';base64,'+btoa(raw))},key);
 await flush(p);await a.close();({a,p}=await open(dir));await login(p);await p.waitForTimeout(1500);
 check('29 an older design is converted at start-up',await p.evaluate(()=>!db.studio.includes('data:image')&&/asset:/.test(db.studio)));
 f=await studio(p);check('29 and it still shows the picture',await f.evaluate(k=>K[k]||'',key)===had);
 const bk=await p.evaluate(()=>window.schoolway.safety('test'));
 const {DatabaseSync}=require('node:sqlite');const q=new DatabaseSync(bk,{readOnly:true});check('29 backup holds the picture',q.prepare('select count(*) n from assets').get().n>=1);q.close();
 await a.close();

 // 28: large school, one class at a time, printing in batches
 dir=tmp();({a,p}=await open(dir));p.on('pageerror',e=>errs.push(e.message));await setup(p,'Primary school');
 await p.evaluate(()=>{const e=db.exm.length?null:0;for(let i=0;i<2000;i++){const cls=i<120?'P4':['P1','P2','P3','P5','P6','P7'][i%6];db.stu.push({id:'J-STU-'+String(i+1).padStart(4,'0'),name:'Learner '+i,cls,st:'Blue',type:'Day Student',disc:0})}
   const ex=Marks.exams()[Marks.exams().length-1];ui.cur='mk';render();db.stu.forEach((s,i)=>SUB.forEach((x,j)=>Marks.set?0:0))});
 for(const c of ['P4','P5'])for(const s of ['English','Mathematics','Science','Social Studies']){const ids=await p.evaluate(c=>db.stu.filter(x=>x.cls===c).map(x=>x.id),c);await marks(p,c,s,'ID,Mark\n'+ids.map((id,i)=>id+','+(40+i%55)).join('\n'));}
 await go(p,'ov');let t0=Date.now();await go(p,'studio');await p.waitForFunction(()=>!!document.getElementById('studio-frame'));
 while(!(frame(p)&&await frame(p).evaluate(()=>typeof ALL!=='undefined'&&ALL.length===2000).catch(()=>false)))await p.waitForTimeout(100);
 const ms=Date.now()-t0;console.log('INFO open ms',ms);check('28 opens in under 3 seconds with 2,000 learners',ms<3000,ms);f=frame(p);
 const inClass=()=>f.evaluate(()=>{const of=new Set(Object.keys(marks).map(k=>ALL.find(a=>a.id===k.slice(0,10)).cls));return[...of].sort()});
 r=await inClass();check('28 only the class on screen is loaded at the start',r.length<=1,r);const first=r.length;
 let html=await card(f,'P4');check('28 P4 cards show P4 marks',/English 40/.test(html),html.slice(0,300));
 r=await inClass();check('28 a class loads when first shown',r.includes('P4')&&r.length<=first+1,r);
 html=await card(f,'P5');r=await inClass();check('28 the next class loads when opened',r.includes('P5')&&/English 4\d/.test(html),[r,html.slice(0,200)]);
 await card(f,'P4');
 const oneBefore=await f.evaluate(()=>{D.stu=STU[77].id;const d=document.createElement('div');d.innerHTML=page();document.querySelector('#v').appendChild(d);const t=d.querySelector('.pg')||d;const out=t.innerText;d.remove();return out});
 await f.evaluate(()=>{window.printed=[];window.asked=[];window.confirm=m=>{asked.push(m);return true};window.print=()=>{printed.push([...document.querySelectorAll('#v .pg')].map(e=>e.innerText.replace(/\s+/g,' ')));setTimeout(()=>dispatchEvent(new Event('afterprint')),50)};act('Whole class PDF')});
 await f.waitForFunction(()=>printed.length===3,null,{timeout:30000}).catch(()=>{});await p.waitForTimeout(800);
 r=await f.evaluate(()=>[printed.map(x=>x.length),asked.length,new Set(printed.flat()).size]);
 check('28 120 learners print as 50, 50, 20',r[0].join()==='50,50,20'&&r[1]===2&&r[2]===120,r);
 r=await f.evaluate(()=>[printed[0][0].slice(0,500),printed[1][27]]);console.log('INFO card',r[0].slice(0,200));
 const same=await f.evaluate(()=>{const id=STU[77].id;return printed[1].find(t=>t.includes(id))});
 const squash=x=>String(x).replace(/\s+/g,'');check('28 a card from a batch matches the single card, position included',squash(same).toLowerCase()===squash(oneBefore).toLowerCase()&&/120/.test(same),[same,oneBefore]);
 check('no page errors',errs.length===0,errs);
 await a.close();

 // 23: staff pick new PINs after upgrading from 0.4.0
 if(OLD){dir=tmp();({a,p}=await open(dir,OLD));await setup(p,'Primary school');await go(p,'stu');await reg(p,'Ann One','P4');await p.waitForTimeout(3500);await a.close();
  ({a,p}=await open(dir));await login(p);
  check('23 asked for a new PIN at first sign-in',await p.locator('form[data-k=mypin]').count()===1&&/Choose a new PIN/i.test(await p.locator('#app').innerText()));
  await p.evaluate(()=>{ui.cur='fee';render()});check('23 other pages are blocked until then',await p.locator('form[data-k=fee]').count()===0);
  await form(p,'mypin',{old:'482915',p1:'482915',p2:'482915'});await p.waitForTimeout(900);
  check('23 the old PIN is refused',await p.evaluate(()=>Roles.mustChange()),await toast(p));
  await form(p,'mypin',{old:'482915',p1:'739204',p2:'739204'});await p.waitForTimeout(1500);
  check('23 new PIN accepted',await p.evaluate(()=>!Roles.mustChange()));await flush(p);await a.close();
  ({a,p}=await open(dir));await login(p,'739204');check('23 asked only once',await p.evaluate(()=>ui.role==='a'&&!Roles.mustChange()));await a.close();}
 console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0)})().catch(e=>{console.log('CRASH',e.message.slice(0,900));process.exit(1)});
