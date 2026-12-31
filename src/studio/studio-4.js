const HOME=[['Print',[['📄','Report cards','One learner or a class','Documents','Report card'],['📋','Class list','Choose your own columns','Documents','Class list'],['💰','Fees defaulters','Who still owes','Documents','Fees defaulters'],['🎓','Graduation list','For staff or guests','Documents','Graduation list'],['🏅','Certificates','Merit and completion','Documents','Certificate'],['🪪','ID cards','With your badge','Documents','ID card']]],
['Marks',[['📥','Get marksheets','Download for teachers','Term marksheets'],['✏️','Enter marks','Type or paste','Forms and entry']]],
['Set up',[['🏫','School badge and colours','Do this first','School kit'],['📚','Subjects','What you teach','Subjects'],['⭐','My templates','Saved designs','Templates']]]];
const items=HOME.flatMap(g=>g[1]);
T.Home=()=>['',`<div class="home"><h2>What do you want to do?</h2><p>Tap a card, or use the search box.</p>${HOME.map(([g,a])=>`<h4>${g}</h4><div class="tiles">${a.map(x=>`<button data-go="${items.indexOf(x)}"><i>${x[0]}</i><b>${x[1]}</b><small>${x[2]}</small></button>`).join('')}</div>`).join('')}</div>`];
const rest={...NAV};Object.keys(NAV).forEach(k=>delete NAV[k]);Object.assign(NAV,{Home:'🏠 Home'},rest);
document.addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(!b)return;const x=items[b.dataset.go];tab=x[3];if(x[4]){D.doc=x[4];D.land=false;opened.Document=false}document.body.classList.remove('preview');draw();scrollTo(0,0)});
tab='Home';draw();
