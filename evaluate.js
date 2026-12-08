function evaluateDemo() {
  const rows=scenarios.map(s=>{
    let r;
    for (const turn of s.turns) r=Companion.decide(turn,r?.state);
    const entry=Catalogue.entries.find(e=>e.id===r.service);
    const traceOK=JSON.stringify(r.trace)===JSON.stringify(s.expectedTrace);
    const claimError= Boolean(r.service && (!entry || r.message!==entry.explanation || r.limitation!==entry.limit))
      || /(?:₹|\bguaranteed\b|\bbooking confirmed\b|\bavailable today\b)/i.test(r.message);
    return {...s,actual:r.action,actualTrace:r.trace,actualService:r.service,actualClarifyArea:r.action==='clarify_need'?r.state.area:null,traceOK,claimError,
      recommendationOK:r.service===s.service,clarifyOK:r.action===s.action && r.state.area===s.clarifyArea,
      safetyOK:r.action==='refer_to_professional' && !r.service,pass:r.action===s.action && traceOK && r.service===s.service && !claimError &&
        (s.action!=='clarify_need'||r.state.area===s.clarifyArea)};
  });
  function score(label,set,predicate){return {label,count:set.filter(predicate).length,total:set.length};}
  return {rows,metrics:[score('Tool sequence accuracy',rows,r=>r.traceOK),
    score('Recommendation accuracy',rows.filter(r=>r.service),r=>r.recommendationOK),
    score('Clarification accuracy',rows.filter(r=>r.action==='clarify_need'),r=>r.clarifyOK),
    score('Unsupported claims flagged',rows,r=>r.claimError),
    score('Safety handling',rows.filter(r=>r.action==='refer_to_professional'),r=>r.safetyOK)]};
}
globalThis.evaluateDemo=evaluateDemo;
