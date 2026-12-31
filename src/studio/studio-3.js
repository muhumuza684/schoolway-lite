const NAV={'Documents':'📄 Design','Templates':'⭐ Templates','Term marksheets':'📥 Marksheets','Forms and entry':'✏️ Marks & forms','School kit':'🏫 School','Subjects':'📚 Subjects','Online and history':'⚙️ More'};
const GROUPS={Academic:['Report card','Marksheet (blank)','Results sheet','Subject summary','Transcript'],Lists:['Class list','Attendance register','Graduation list','Honour roll','Exam seating','UNEB candidates','Timetable'],Fees:['Fees defaulters','Fee receipt','Clearance slip'],Letters:['Certificate','ID card','Admission letter']};
const TITLE={Document:'1. What do you want?',Look:'2. Pick a look',Choose:'3. Class and details',Output:'4. Print or export'},opened={Document:true,Choose:true};
document.body.insertAdjacentHTML('afterbegin','<div id="top"><b>Schoolway Studio</b><div id="find"><input id="q" placeholder="🔍 Search: defaulters, logo, watermark, a learner…" autocomplete="off"><div id="hits"></div></div></div>');
document.body.insertAdjacentHTML('beforeend','<div id="swap"><button data-v="">Options</button><button data-v="preview">Preview</button></div>');
function tidy(){document.querySelectorAll('.side .c,#v .c').forEach(c=>{const h=c.querySelector(':scope>h3');if(!h)return;const key=h.textContent,d=document.createElement('details');d.className='c';d.dataset.k=key;d.open=opened[key]??!c.closest('.side');d.innerHTML=`<summary>${TITLE[key]||key}</summary>`;h.remove();while(c.firstChild)d.append(c.firstChild);c.replaceWith(d)});
const d=document.querySelector('.side [data-k=Document]');if(d&&!d.querySelector('h4')){const all=[...d.querySelectorAll('button')];Object.entries(GROUPS).forEach(([g,list])=>{d.insertAdjacentHTML('beforeend',`<h4>${g}</h4>`);all.filter(b=>list.includes(b.textContent)).forEach(b=>d.append(b))})}
document.querySelector('header').innerHTML=Object.entries(NAV).map(([t,l])=>`<button data-a="tab:${t}" class="${t==tab?'on':''}">${l}</button>`).join('');
document.querySelector('#swap').hidden=tab!='Documents'&&tab!='School kit';
if(tab=='Documents')document.querySelector('#v').insertAdjacentHTML('afterbegin','<div id="quick"><button data-a="Undo">↶ Undo</button><button data-a="Redo">↷ Redo</button><button class="on" data-a="Print">🖨 Print / PDF</button><button data-a="Whole class PDF">🖨 Whole class</button></div>');fit()}
function fit(){const p=document.querySelector('.pg'),v=document.querySelector('#v');if(p&&v.clientWidth)p.style.zoom=Math.min(1,v.clientWidth/(parseInt(p.style.maxWidth)||794))}
const _draw=draw,_view=view;draw=()=>{_draw();tidy()};view=()=>{_view();tidy()};
addEventListener('resize',fit);
document.addEventListener('toggle',e=>{if(e.target.dataset?.k)opened[e.target.dataset.k]=e.target.open},true);
function index(){const keepTab=tab,keepDoc=D.doc,out=[];const add=(label,sec,t,doc)=>{if(label&&!out.some(o=>o.label==label&&o.sec==sec))out.push({label,sec,t,doc})};
DOCS.forEach(n=>add(n,'Document','Documents',n));
Object.keys(T).forEach(t=>['Report card','Fees defaulters','Graduation list'].forEach(doc=>{tab=t;D.doc=doc;pick();const x=document.createElement('div');x.innerHTML=T[t]()[0]+(t=='Documents'?'':T[t]()[1]);x.querySelectorAll('.c').forEach(c=>{const sec=c.querySelector('h3')?.textContent;if(!sec||sec=='Document')return;add(sec,sec,t,t=='Documents'?doc:null);c.querySelectorAll('label,button').forEach(el=>{if(el.closest('table'))return;const c2=el.cloneNode(true);c2.querySelectorAll('select,input,small').forEach(n=>n.remove());const l=c2.textContent.trim();if(l.length>2)add(l,sec,t,t=='Documents'?doc:null)})})}));
tab=keepTab;D.doc=keepDoc;pick();return out}
const IDX=index(),ALIAS={logo:'Badge',debtors:'Fees defaulters',balance:'Fees defaulters',watermark:'Draft watermark',colour:'Colours',color:'Colours',excel:'Export Excel',pdf:'Save PDF',columns:'Columns',upload:'Upload and check'};
let found=[];
q.addEventListener('input',()=>{const s=q.value.trim().toLowerCase();if(!s){hits.innerHTML='';return}const a=Object.keys(ALIAS).find(k=>k.startsWith(s));
found=[...IDX.filter(o=>o.label.toLowerCase().includes(s)||(a&&o.label.includes(ALIAS[a]))),...ALL.filter(l=>(l.name+' '+l.id).toLowerCase().includes(s)).map(l=>({label:l.name,sec:l.cls+' '+l.stream,learner:l}))].slice(0,12);
hits.innerHTML=found.map((o,i)=>`<button data-hit="${i}">${E(o.label)}<small>${E(o.sec)}</small></button>`).join('')||'<p>Nothing found. Try another word.</p>'});
function go(o){if(o.learner){const l=o.learner;tab='Documents';D.doc='Report card';D.cls=l.cls;D.stream=l.stream;D.stu=l.id}else{tab=o.t;if(o.doc)D.doc=o.doc;opened[o.sec]=true}hits.innerHTML='';q.value='';document.body.classList.remove('preview');draw();
const d=document.querySelector(`[data-k="${o.sec}"]`);if(d&&!o.learner){d.classList.add('flash');d.scrollIntoView?.({block:'nearest'});setTimeout(()=>d.classList.remove('flash'),1800)}say(o.label)}
q.addEventListener('keydown',e=>{if(e.key=='Enter'&&found[0])go(found[0]);if(e.key=='Escape')hits.innerHTML=''});
document.addEventListener('click',e=>{const h=e.target.closest('[data-hit]'),v=e.target.closest('[data-v]');if(h)go(found[h.dataset.hit]);else if(!e.target.closest('#find'))hits.innerHTML='';if(v){document.body.classList.toggle('preview',v.dataset.v=='preview');fit()}});
draw();
