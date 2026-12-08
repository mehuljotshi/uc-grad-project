import {feedback,evaluatedRow,themes,score,parseCSV,classifyBatch} from './discovery-core.mjs';
import {classify,model,weightsRevision} from './ai.mjs';
const el=id=>document.getElementById(id);
let revision=0,records=[],rows=[],origin='',busy=false,goldResult=null,goldRevision=0;
const schema=await (await fetch('schema.json')).json();
const demo=async()=>feedback(await (await fetch('demo_feedback.csv')).text());
function clear(){
 revision++;goldRevision++;rows=[];goldResult=null;el('scores').textContent='';el('gold').value='';el('dashboard').hidden=true;el('details').replaceChildren();el('themes').replaceChildren();
}
function controls(){el('run').disabled=busy||!records.length||!el('consent').checked;}
function choices(id,values){
 el(id).replaceChildren(new Option('All','*'),...Array.from(new Set(values),v=>new Option(v||'(unspecified)','v'+v)));
}
function filtered(){return rows.filter(r=>(el('src').value==='*'||'v'+r.source===el('src').value)&&(el('cat').value==='*'||'v'+r.category===el('cat').value));}
function render(){
 const visible=filtered();
 el('coverage').textContent=visible.length+' in current filter / '+rows.length+' classified / '+records.length+' input. Origin: '+origin;
 const list=themes(visible);
 el('themes').replaceChildren(...list.map(t=>{const p=document.createElement('p');p.textContent=t.theme+' · '+t.count+'/'+t.denominator+' ('+t.percent.toFixed(1)+'%)';return p;}));
 if(!list.length)el('themes').textContent='No supported barrier themes in this selection.';
 el('details').replaceChildren(...visible.map(r=>{
  const d=document.createElement('details'),h=document.createElement('summary'),p=document.createElement('pre');
  h.textContent=r.item_id+' · '+r.source+' · '+(r.category||'unspecified')+(r.review_flag?' · review needed':'');
  p.style.whiteSpace='pre-wrap';const evidence=document.createElement('p');evidence.textContent=r.supporting_quote||'No supporting quote';p.textContent=JSON.stringify(r,null,2);d.append(h,evidence,p);return d;
 }));
}
function publish(batch,label){
 rows=batch;origin=label;choices('src',rows.map(r=>r.source));choices('cat',rows.map(r=>r.category));
 el('dashboard').hidden=false;render();
}
async function load(){
 clear();const token=revision;records=[];controls();el('status').textContent='Loading feedback…';
 const live=el('mode').value==='live';el('inputs').hidden=!live;
 try{
  const file=el('file').files[0];if(live&&file?.size>2e6)throw Error('CSV exceeds 2 MB.');
  const input=live&&file?feedback(new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())):await demo();
  if(token!==revision)return;
  if(live){records=input;el('status').textContent=input.length+' records ready. No classifications published.';}
  else{
   const labels=await (await fetch('demo_classifications.json')).json();if(token!==revision)return;
   const batch=input.map(r=>{const label=labels.find(x=>x.item_id===r.item_id);
    if(!label)throw Error('Incomplete demo.');
    return evaluatedRow(r,Object.fromEntries(schema.required.map(k=>[k,label[k]])),schema);});
   records=input;publish(batch,'demo_precomputed');el('status').textContent='Fictional feedback with precomputed classifications.';
  }
 }catch(e){if(token===revision)el('status').textContent=e.message;}
 controls();
}
el('run').onclick=async()=>{
 clear();const token=revision;busy=true;controls();
 try{
  const batch=await classifyBatch(records,schema,classify,(i,n,s)=>{el('status').textContent=i+'/'+n+' · '+s;},()=>token===revision);
  if(!batch||token!==revision)return;
  publish(batch,'browser_inference');el('status').textContent='Batch validated. Human evidence review is still required.';
 }catch(e){if(token===revision)el('status').textContent='Batch failed; no results published. '+e.message;}
 finally{busy=false;controls();}
};
el('mode').onchange=()=>{el('consent').checked=false;el('file').value='';load();};el('file').onchange=()=>{el('consent').checked=false;load();};
el('consent').onchange=()=>{if(!el('consent').checked){clear();el('status').textContent='Consent withdrawn.';}controls();};
el('src').onchange=el('cat').onchange=render;
el('gold').onchange=async()=>{
 const token=++goldRevision;goldResult=null;el('scores').textContent='';
 try{
  const f=el('gold').files[0];if(!f)return;if(f.size>2e6)throw Error('Gold CSV exceeds 2 MB.');
  const raw=await f.text();if(token!==goldRevision)return;
  goldResult=score(parseCSV(raw),rows,schema);
  el('scores').textContent=JSON.stringify(goldResult,null,2);
 }catch(e){if(token===goldRevision)el('scores').textContent=e.message;}
};
el('export').onclick=()=>{
 if(!rows.length)return;
 const data=filtered(),report={origin,evidence_kind:origin==='demo_precomputed'?'bundled_synthetic':'user_confirmed_synthetic',model:origin==='browser_inference'?model:null,model_revision:origin==='browser_inference'?weightsRevision:null,input_count:records.length,classified_count:rows.length,
  filtered_count:data.length,filters:{source:el('src').selectedOptions[0].text,category:el('cat').selectedOptions[0].text},
  theme_summary:themes(data),records:data,full_batch_evaluation:goldResult};
 const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));
 const a=document.createElement('a');a.href=url;a.download='discovery-analysis.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
await load();
