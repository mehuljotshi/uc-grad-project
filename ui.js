'use strict';
const root=document.querySelector('#app');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const key='home-companion.browser-rc.v1';
let historyArea=null, live=false;
const originLabel = mode=>({deterministic:'Scripted response',local_inference:'Browser AI category · host-selected tools',host_rule:'Host rule · no model call',inference_unconfirmed:'Request failed · inference unconfirmed'}[mode]);
const serverEnabled=true;
const browserAdapter=(state,last,ticket)=>({mode:'institutional',async classify(text){
 const {route}=await import('./ai.mjs');
 return route(text,state,last,s=>{if(ticket===revision)document.querySelector('#ai-status').textContent=s;});
}});
let profile='Apartment', plans=[], view='home', history=[], result=null, busy=false, feedback='', notice='', revision=0;
try {
  const saved=JSON.parse(localStorage.getItem(key)||'{}');
  if(['Apartment','Independent house','Shared home'].includes(saved.profile)) profile=saved.profile;
  if(Array.isArray(saved.plans)) plans=saved.plans.filter(p=>p && Catalogue.entries.some(e=>e.id===p.id) && /^\d{4}-\d{2}-\d{2}$/.test(p.date));
} catch {notice='Household storage is unavailable. You can use this session.';}
function save(){try{localStorage.setItem(key,JSON.stringify({profile,plans}));}catch{notice='Changes are available for this session only.';}}
const title=id=>Catalogue.entries.find(e=>e.id===id)?.title||'';
const button=(action,label,cls='')=>'<button type="button" class="'+cls+'" data-action="'+action+'">'+label+'</button>';
function hero(){return '<section class="hero"><article><h1>Care for your home.</h1><p>Tell us what changed. We’ll ask a follow-up, suggest a service that fits, or help you decide to wait.</p>'+button('demo','Try a sample need ↗')+'</article><div class="room" aria-hidden="true"><i class="window"></i><i class="sofa"></i><i class="plant"></i></div></section>';}
function plannerList(){return plans.length?plans.map((p,i)=>'<div class="item timeline row between"><div><small>'+ (p.date < today() ? 'Past check-in' : p.date === today() ? 'Today' : 'Upcoming') +'</small><br><b>'+esc(title(p.id))+'</b><br><small>Check in on '+esc(p.date)+'</small>'+(p.fromSampleVisit===true?'<br><small>Confirmed after reviewing a fictional visit</small>':'')+'</div><button data-remove="'+i+'">Remove</button></div>').join(''):'<p class="muted">No check-ins planned. Describe an issue at home, then choose a date if you want to revisit it.</p>';}
function trace(){return '<details><summary>How this decision was made</summary><p>'+esc(originLabel(result.mode))+' · executed tools in order</p><ol>'+result.trace.map(t=>'<li><code>'+esc(t)+'</code></li>').join('')+'</ol><pre>'+esc(JSON.stringify(result,null,2))+'</pre></details>';}
function decision(){
 if(!result)return '';
 const entry=Catalogue.entries.find(x=>x.id===result.service);
 let out='<section class="card tinted" aria-live="polite"><span class="badge">'+esc(originLabel(result.mode))+'</span><h2>'+esc(entry?.title||({clarify_need:'One more detail',abstain:'Pause here',refer_to_professional:'Get professional help'}[result.action]))+'</h2><p>'+esc(result.message)+'</p>';
 if(entry) out+='<p class="notice">'+esc(entry.limit)+' Illustrative catalogue entry. Price, provider availability and service scope are unverified.</p><small>Source · '+esc(entry.source)+'</small><div class="row tags">'+button('helpful','Helpful')+button('unhelpful','Missed my need')+button('dismiss','Dismiss')+'</div><p role="status">'+esc(feedback)+'</p><form id="plan"><label>Check-in date<input type="date" id="date" required min="'+today()+'"></label><label class="row"><input type="checkbox" required id="confirmed"> I want to follow up on this need.</label><button>Save check-in</button></form>';
 return out+trace()+'</section>';
}
function today(){const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');}
function home(){return hero()+(serverEnabled?'<label>Decision mode <select id="inference-mode"><option value="demo">Scripted demonstration</option><option value="local" '+(live?'selected':'')+'>Genuine browser AI (~290 MB first use)</option></select></label>':'')+(live?'<label>Synthetic input <select id="fixture"><option value="">Choose a sample or enter your own fictional request</option>'+[...new Set(scenarios.flatMap(s=>s.turns))].map(t=>'<option>'+esc(t)+'</option>').join('')+'</select></label>':'')+'<div class="grid"><section class="card"><h2>What needs attention?</h2><div class="row tags">'+['AC','Cleaning','Plumbing'].map(c=>'<button data-category="'+c+'">'+c+'</button>').join('')+'</div><form id="discover"><label for="need">'+(result?.action==='clarify_need'?esc(result.message):'Describe a household need')+'</label><small id="sample-hint">Use a fictional example. Leave out names, addresses and contact details.</small><textarea aria-describedby="sample-hint" id="need" required maxlength="500" placeholder="The kitchen tap keeps dripping…"></textarea><div class="row"><button class="primary" '+(busy?'disabled':'')+'>'+(busy?'Checking the catalogue…':'Explore my options →')+'</button>'+(history.length?button('reset','Start over'):'')+'</div></form></section><aside class="card"><span class="badge">'+esc(profile)+'</span><h2>Your care planner</h2>'+plannerList()+button('planner','Open planner →')+'</aside></div><div id="decision" tabindex="-1">'+decision()+'</div>'+(history.length?'<details class="card"><summary>Conversation ('+history.length+' turns)</summary>'+history.map(h=>'<div class="item"><b>You</b><p>'+esc(h.text)+'</p><b>Companion · '+esc(originLabel(h.mode))+'</b><p>'+esc(h.message)+'</p></div>').join('')+'</details>':'');}
function household(){return '<h1>Your household</h1><section class="card"><h2>Home profile</h2><form id="profile"><label>Home type<select id="type">'+['Apartment','Independent house','Shared home'].map(p=>'<option '+(profile===p?'selected':'')+'>'+p+'</option>').join('')+'</select></label><button>Save profile</button></form><small>Stored on this browser when available. No address required.</small></section><section class="card"><h2>Fictional service history</h2><p>Illustrative visits for this prototype. They do not trigger recommendations.</p><div class="item">Kitchen cleaning · Sample visit <button data-history="Cleaning">Review a current Cleaning need</button></div><div class="item">AC assessment · Sample visit <button data-history="AC">Review a current AC need</button></div></section>';}
let scenarioGroup='all';
function evaluation(){
 const {rows,metrics}=evaluateDemo();
 const groups=[...new Set(rows.map(row=>row.group))];
 const shown=rows.filter(row=>scenarioGroup==='all'||row.group===scenarioGroup);
 return '<h1>Evaluation</h1><p>40 synthetic conversations · scripted decisions · final turn scored</p>'+
   '<div class="metrics">'+metrics.map(m=>'<div class="metric"><b>'+m.count+'/'+m.total+'</b>'+esc(m.label)+'</div>').join('')+'</div>'+
   '<p>Accuracy counts show matches among applicable cases. The claim screen counts flags and can miss unsupported claims.</p>'+
   '<section class="card"><h2>Inspect a scenario</h2><label>Scenario group <select id="scenario-group">'+['all',...groups].map(g=>'<option value="'+g+'" '+(g===scenarioGroup?'selected':'')+'>'+esc(g.replaceAll('_',' '))+'</option>').join('')+'</select></label>'+
   '<p>'+shown.length+' scenarios shown</p>'+shown.map(r=>'<details class="item"><summary>'+esc(r.id)+' · '+(r.pass?'Pass':'Review')+'</summary><ol>'+r.turns.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ol><p>Expected · '+esc([r.action,r.service||r.clarifyArea].filter(Boolean).join(' / '))+'<br>Observed · '+esc([r.actual,r.actualService||r.actualClarifyArea].filter(Boolean).join(' / '))+'</p><small>Expected tools · '+esc(r.expectedTrace.join(' → '))+'<br>Executed tools · '+esc(r.actualTrace.join(' → '))+'</small></details>').join('')+'</section>';
}
document.addEventListener('change',event=>{
 if(event.target.id==='fixture'){document.querySelector('#need').value=event.target.value;return;}
 if(event.target.id==='inference-mode'){
   live=serverEnabled && event.target.value==='local';revision++;document.querySelector('#ai-status').textContent='';busy=false;history=[];result=null;historyArea=null;notice='';
   document.querySelector('.mode').textContent=live?'Browser AI selected':'● Scripted demo';render();return;
 }
 if(event.target.id==='scenario-group'){scenarioGroup=event.target.value;render();document.querySelector('#scenario-group').focus();}
});
function render(){
 document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-current',b.dataset.view===view?'page':'false'));
 root.innerHTML=(notice?'<p role="status" class="notice">'+esc(notice)+'</p>':'')+({home,planner:()=>'<h1>Care planner</h1><section class="card"><h2>Confirmed check-ins</h2><p>A personal reminder list. Dates are chosen by you. No bookings or notifications.</p>'+plannerList()+button('home','Explore a need →')+'</section>',household,evaluation}[view]());
}
async function discover(raw){
 const text=raw.trim();if(!text||busy)return;
 busy=true;notice='';feedback='';const ticket=++revision;const previous=result?.state;result=null;render();
 await new Promise(resolve=>setTimeout(resolve,120));
 if(ticket!==revision)return;
 try{const completed=await Companion.decide(text,previous,live?browserAdapter(previous,history.at(-1),ticket):Companion.demoAdapter);if(ticket!==revision)return;result=completed;if(result.state.area!==historyArea)historyArea=null;history.push({text,message:result.message,mode:result.mode});}catch(error){if(ticket!==revision)return;if(live)history.push({text,mode:'inference_unconfirmed',message:'No validated result or recommendation.'});notice=live?'Browser inference failed. '+(error.message||'Try demo mode.'):'We could not check that request. Try a short description or start over.';}
 document.querySelector('#ai-status').textContent='';busy=false;render();
 if(result){const el=document.querySelector('#decision');if(result.action==='clarify_need'){document.querySelector('#need').focus();}else{el.focus({preventScroll:true});el.scrollIntoView({block:'start'});}}
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 const a=b.dataset.action;
 if(b.dataset.view||['home','planner'].includes(a)){view=b.dataset.view||a;revision++;document.querySelector('#ai-status').textContent='';busy=false;notice='';render();window.scrollTo(0,0);return;}
 if(b.dataset.history){
   view='home'; result=null; history=[]; notice=''; historyArea=b.dataset.history.toLowerCase(); discover(b.dataset.history); return;
 }
 if(b.dataset.category){historyArea=null;discover(b.dataset.category);return;}
 if(b.dataset.remove!==undefined){plans.splice(Number(b.dataset.remove),1);notice='Check-in removed.';save();render();return;}
 if(a==='demo'){historyArea=null;discover('My AC is blowing warm air.');return;}
 if(a==='reset'||a==='dismiss'){historyArea=null;revision++;document.querySelector('#ai-status').textContent='';busy=false;result=null;feedback='';notice=a==='dismiss'?'Recommendation dismissed.':'';if(a==='reset')history=[];render();return;}
 if(a==='helpful'||a==='unhelpful'){feedback=a==='helpful'?'Marked helpful for this session.':'Marked as a mismatch. Describe what was missed to explore another option.';render();}
});
document.addEventListener('submit',e=>{
 e.preventDefault();const form=e.target;
 if(form.id==='discover')discover(document.querySelector('#need').value);
 if(form.id==='profile'){profile=document.querySelector('#type').value;notice='Household profile saved.';save();render();}
 if(form.id==='plan'&&result?.service){const date=document.querySelector('#date').value;
   const assessment=Companion.tools.assess_maintenance_need(result.service,document.querySelector('#confirmed').checked,date,today(),plans);
   result.trace.push('assess_maintenance_need');
   notice=assessment.message;
   if(assessment.eligible){
     plans.push({id:result.service,date,fromSampleVisit:historyArea===result.service});
     plans.sort((a,b)=>a.date.localeCompare(b.date));
     save();
   }
   render();
 }
});
render();