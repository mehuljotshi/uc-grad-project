import {classifyCheck} from './checks.mjs';
export function parseCSV(raw){
 const text=raw.replace(/^\uFEFF/,'');let row=[],cell='',quoted=false,closed=false,rows=[];
 function field(){row.push(cell);cell='';closed=false;}
 function line(){field();if(row.length>1||row[0]!=='')rows.push(row);row=[];}
 for(let i=0;i<text.length;i++){
  const c=text[i];
  if(quoted){
   if(c!=='"')cell+=c;
   else if(text[i+1]==='"'){cell+='"';i++;}
   else{quoted=false;closed=true;}
  }else if(c===',')field();
  else if(c==='\r'||c==='\n'){if(c==='\r'&&text[i+1]==='\n')i++;line();}
  else if(c==='"'&&!cell&&!closed)quoted=true;
  else if(closed||c==='"')throw Error('Malformed CSV quoting.');
  else cell+=c;
 }
 if(quoted)throw Error('Unclosed CSV quote.');
 if(row.length||cell||closed)line();
 const headers=rows.shift();
 if(!headers||headers.includes('')||new Set(headers).size!==headers.length||!rows.length)throw Error('Missing rows or invalid CSV headings.');
 return rows.map(r=>{
  if(r.length!==headers.length)throw Error('CSV field count differs from header.');
  return Object.fromEntries(headers.map((h,i)=>[h,r[i]]));
 });
}
function identities(rows){
 const ids=rows.map(r=>r.item_id);
 if(ids.some(id=>!id?.trim()||id.trim()!==id)||new Set(ids).size!==ids.length)throw Error('Missing, padded or duplicate item IDs.');
}
export function feedback(text){
 const rows=parseCSV(text);identities(rows);
 if(rows.length>25)throw Error('Limit this pilot batch to 25 records.');
 for(const r of rows){
  if(!['source','source_url','category','text_permitted_excerpt','text_permission_note'].every(k=>Object.hasOwn(r,k))||
    !r.source.trim()||!r.text_permission_note.trim()||!r.text_permitted_excerpt.trim()||r.text_permitted_excerpt.length>2000)
   throw Error('Use the example CSV headings, a permission note and 1–2000 characters per excerpt.');
  if(!URL.canParse(r.source_url)||!['http:','https:'].includes(new URL(r.source_url).protocol))throw Error('Invalid public source URL.');
 }
 const metadata=['item_id','source','source_url','category','retrieved_on','published_on','unit_type','city_explicit','text_permitted_excerpt','text_permission_note'];
 return rows.map(r=>Object.fromEntries(metadata.filter(k=>Object.hasOwn(r,k)).map(k=>[k,r[k]])));
}
export function evaluatedRow(r,v,schema){
 classifyCheck(v,{schema,excerpt:r.text_permitted_excerpt});
 const reasons=[v.uncertainty_reason.trim(),...['journey_stage','service_need'].filter(k=>v[k]==='unknown').map(k=>'Unknown '+k),
  !/[\p{L}\p{N}]/u.test(v.supporting_quote)&&'Missing supporting quotation',v.repeat_evidence==='ambiguous'&&'Ambiguous repeat evidence'].filter(Boolean);
 const alternativeSignals=[
  [/\b(local|neighbou?rhood) (?:plumber|cleaner|technician|professional)\b/i,'local_professional'],
  [/\b(different|competing|another) (?:booking )?(?:platform|app|website)\b/i,'another_platform']
 ];
 for(const [pattern,label] of alternativeSignals){
  if(pattern.test(r.text_permitted_excerpt)&&v.alternative!==label)reasons.push('Check possible alternative-provider mismatch');
 }
 return {...r,...v,review_flag:!!reasons.length,review_reason:reasons.join(' | ')};
}
export function themes(rows){
 const counts=new Map();
 for(const r of rows)if(/[\p{L}\p{N}]/u.test(r.supporting_quote))for(const b of r.barriers){
  if(b!=='no_barrier_identified')counts.set(b,(counts.get(b)||0)+1);
 }
 return Array.from(counts,([theme,count])=>({theme,count,denominator:rows.length,percent:100*count/rows.length})).sort((a,b)=>b.count-a.count||a.theme.localeCompare(b.theme));
}
export function score(gold,rows,schema){
 if(!gold.length)throw Error('Gold CSV is empty.');
 identities(rows);identities(gold);const byId=new Map(rows.map(r=>[r.item_id,r]));
 const fields=['journey_stage','service_need','alternative','repeat_evidence'];
 const agreements=Object.fromEntries(fields.map(k=>[k,0]));
 let tp=0,fp=0,fn=0;const disagreements=[];
 for(const g of gold){
  const r=byId.get(g.item_id);
  if(!r||g.adjudication_status!=='frozen'||!g.manual_rationale?.trim()||typeof g.barriers!=='string')throw Error('Gold requires matching IDs, rationale and frozen status.');
  const barriers=g.barriers.split(';').map(s=>s.trim()).filter(Boolean);
  if(barriers.length>3||new Set(barriers).size!==barriers.length||barriers.some(b=>!schema.properties.barriers.items.enum.includes(b))||(barriers.length>1&&barriers.includes('no_barrier_identified')))throw Error('Invalid gold barriers.');
  for(const k of fields){
   if(!schema.properties[k].enum.includes(g[k]))throw Error('Invalid gold label: '+k);
   if(r[k]===g[k])agreements[k]++;else disagreements.push({id:g.item_id,field:k,expected:g[k],observed:r[k]});
  }
  const human=barriers.filter(b=>b!=='no_barrier_identified'),pred=r.barriers.filter(b=>b!=='no_barrier_identified');
  tp+=human.filter(b=>pred.includes(b)).length;
  fp+=pred.filter(b=>!human.includes(b)).length;
  fn+=human.filter(b=>!pred.includes(b)).length;
  if(human.length!==pred.length||human.some(b=>!pred.includes(b)))disagreements.push({id:g.item_id,field:'barriers',expected:human,observed:pred});
 }
 return {gold_count:gold.length,matched:gold.length,prediction_count:rows.length,agreement_counts:agreements,agreement_denominator:gold.length,
  barrier_micro_f1:2*tp+fp+fn?2*tp/(2*tp+fp+fn):null,disagreements};
}

export async function classifyBatch(input,schema,classifier,progress,isCurrent){
 const completed=[];
 for(const [i,record] of input.entries()){
  if(!isCurrent())return null;
  const status=message=>{if(isCurrent())progress(i+1,input.length,message);};
  status('Starting…');
  const value=await classifier(record,schema,status);
  if(!isCurrent())return null;
  completed.push(evaluatedRow(record,value,schema));
 }
 return completed;
}
