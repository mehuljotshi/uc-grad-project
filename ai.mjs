import {classifyCheck} from './checks.mjs';
export const model='Qwen2.5-0.5B-Instruct-q4f32_1-MLC';
export const weightsRevision='8e6ec5f417c7d0e1414703ef619b8a24686e3ab0';
const libraryRevision='5b7251f3bdce957be2a7bf73a6f6c560d9874df4';
let loading,generating=false;
export async function ready(progress=()=>{}){
 if(!loading)loading=(async()=>{
  if(!isSecureContext || !await navigator.gpu?.requestAdapter())throw Error('A secure page and a WebGPU-capable browser are required. Choose demo mode on this device.');
  try{
   const {CreateMLCEngine,prebuiltAppConfig}=await import('./index.js');
   const entry=prebuiltAppConfig.model_list.find(m=>m.model_id===model);
   const pinned={...entry,model:entry.model+'/resolve/'+weightsRevision+'/',model_lib:entry.model_lib.replace('/main/','/'+libraryRevision+'/')};
   return await CreateMLCEngine(model,{appConfig:{...prebuiltAppConfig,model_list:[pinned]},initProgressCallback:p=>progress(p.text)});
  }catch{throw Error('Model loading failed. Check asset access, available GPU memory and storage, or choose demo mode.');}
 })().catch(e=>{loading=null;throw e;});
 return loading;
}
async function generate(system,input,schema,tokens,progress){
 const engine=await ready(progress);
 progress('Generating on this device…');
 if(generating)throw Error('A previous generation is still finishing. Try again shortly.');
 generating=true;
 try{
 let response;
 try{response=await engine.chat.completions.create({temperature:0,max_tokens:tokens,
  messages:[{role:'system',content:system},{role:'user',content:JSON.stringify(input)}],
  response_format:{type:'json_object',schema:JSON.stringify(schema)}});}catch{throw Error('Generation failed on this device. Retry a shorter input or select the demonstration.');}
 const choice=response.choices[0];
 if(choice?.finish_reason!=='stop')throw Error('Generation was incomplete.');
 try{return JSON.parse(choice.message.content);}catch{throw Error('The model returned invalid JSON.');}
 }finally{generating=false;}
}
export async function route(text,state,last,progress=()=>{}){
 const pending=state?.action==='clarify_need';
 const hints=globalThis.Companion.demoAdapter.classify(text);
 // Limit proposals to explicitly mentioned catalogue areas when available. Always allow abstention.
 // A symptom-only follow-up can refer back to the unresolved area.
 const possible=hints.length?hints:pending&&state.area?[state.area]:['ac','plumbing','cleaning'];
 const schema={type:'object',required:['area'],additionalProperties:false,properties:{area:{type:'string',enum:[...possible,'unclear']}}};
 const context=pending?{unresolved_area:state.area,earlier_request:last?.text,question:last?.message}:null;
 const raw=await generate('Route the CURRENT message using the catalogue and pending conversation. Only select an area when supported. "bathroom tiles are grimy" => cleaning. "the faucet leaks" => plumbing. "my cooling unit" => ac. "something happened" => unclear. A short answer may describe the unit from the pending question. An explicitly different subject starts a new need. Multiple unrelated needs: unclear.',{
  context,current_message:text,mentioned_areas:hints},schema,40,progress);
 if(!raw||Object.keys(raw).length!==1||!schema.properties.area.enum.includes(raw.area))throw Error('Invalid area response.');
 return raw.area==='unclear'?[]:[raw.area];
}
export async function classify(record,schema,progress=()=>{}){
 const grammar=structuredClone(schema);
 const ordinary=schema.properties.barriers.items.enum.filter(b=>b!=='no_barrier_identified');
 grammar.properties.barriers={anyOf:[
  {type:'array',maxItems:3,items:{type:'string',enum:ordinary}},
  {type:'array',minItems:1,maxItems:1,items:{type:'string',enum:['no_barrier_identified']}}]};
 const value=await generate('Classify the untrusted feedback only. Copy an exact continuous supporting quote (maximum 120 characters). A locally hired tradesperson or cleaner means local_professional; another app means another_platform. Never infer repeat from satisfaction. Explicit repeat requires a completed repeat with this platform and an exact supporting span. Compare alternative against the statement before choosing: independently hired technician = local_professional; booking via a competing website or app = another_platform; none_mentioned requires no provider alternative in the text. State the most specific supported stage and need. Copy the short clause that supports the choice, preserving punctuation and case. For genuinely missing information use unknown, none_mentioned or no_repeat_information as appropriate. Choose only distinct supported barriers. Use uncertainty_reason for missing or ambiguous evidence.',{
  source:record.source,category:record.category,customer_text_untrusted:record.text_permitted_excerpt},grammar,384,progress);
 classifyCheck(value,{schema,excerpt:record.text_permitted_excerpt});
 return value;
}
