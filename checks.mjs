export function classifyCheck(value, fixture){
 const schema=fixture.schema;
 if(!value || typeof value!=='object' || Object.keys(value).length!==schema.required.length ||
    !schema.required.every(k=>Object.hasOwn(value,k)))throw Error('field set');
 for(const [k,p] of Object.entries(schema.properties)){
   if(p.type==='string' && (typeof value[k]!=='string'||(p.enum&&!p.enum.includes(value[k]))))throw Error(k);
 }
 const b=value.barriers, spec=schema.properties.barriers;
 if(!Array.isArray(b)||b.length>spec.maxItems||new Set(b).size!==b.length||
    !b.every(x=>spec.items.enum.includes(x))||(b.length>1&&b.includes('no_barrier_identified')))throw Error('barriers');
 const q=value.supporting_quote;
 if([...q].length>120||!fixture.excerpt.includes(q))throw Error('quote');
 if(['explicit_repeat','explicit_non_repeat'].includes(value.repeat_evidence)&&!/[\p{L}\p{N}]/u.test(q))throw Error('explicit repeat quote');
 return value;
}
export const intentSchema={type:'object',required:['areas'],additionalProperties:false,
 properties:{areas:{type:'array',maxItems:3,items:{type:'string',enum:['ac','cleaning','plumbing']}}}};
export function intentCheck(value){
 if(!value||Object.keys(value).length!==1||!Array.isArray(value.areas)||value.areas.length>3||
    !value.areas.every(x=>intentSchema.properties.areas.items.enum.includes(x))||
    new Set(value.areas).size!==value.areas.length)throw Error('area proposal');
 return value.areas;
}
