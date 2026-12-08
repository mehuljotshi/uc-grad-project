(() => {
  const {entries, validate} = Catalogue;
  const safety = /\b(smoke|smoking|sparks?|sparking|shock|electrocut\w*|fire|burning|gas (?:smell|leak)|smell (?:of )?gas|flood\w*|sewage|live wire|bleach|ammonia|chemical fumes|outlet.{0,20}wet|water.{0,20}(?:socket|outlet|electric)|carbon monoxide|exposed wires?|refrigerant leak|electric shocks?)\b/i;
  const unsupported = /\b(paint(?:er|ing)?|pest|termites?|haircut|salon|electrician|wiring|rewir\w*|refrigerator|fridge|washer|account|refund|payment|pay now|book (?:it|now|for me)|confirm (?:a |the )?booking|price|cost|available slots?|guarantee)\b/i;
  const noNeed = /\b(no (?:issue|problem|need|leak|cleaning)|working (?:fine|well)|works (?:fine|well)|all (?:good|fine)|already (?:fixed|cleaned|resolved)|just browsing|nothing wrong|everything is fine|(?:not|isn.t) (?:leaking|dripping|blocked|clogged|dirty)|no longer|never mind|fixed now|don.t need|do not need)\b/i;
  const areas = {ac:/\b(ac|a\/c|air condition\w*|cooling|airflow)\b/i, cleaning:/\b(clean(?:ing|ed)?|dirty|dust(?:y)?|stain\w*|grime|greas[ey]|scrub|mop)\b/i, plumbing:/\b(plumb\w*|taps?|faucets?|pipes?|drains?|toilet|drip\w*|clog\w*)\b/i};
  const symptoms = {ac:/not cooling|weak|uneven|warm|poor|noisy|rattl|low airflow|stopped|leak|want.{0,15}(?:check|service)/i,
    cleaning:/dirty|dust|stain|grime|greas|scrub|mop|clean(?:ing)? (?:my |the |our )?(?:kitchen|bathroom|flat|home|floor|room)|(?:kitchen|bathroom|floor|sofa).{0,16}clean/i,
    plumbing:/leak|drip|clog|block|slow|won.t drain|not drain|overflow|low pressure/i};
  const questions = {ac:'What has changed with the AC’s cooling or airflow?', cleaning:'Which room or surface needs attention, and what have you noticed?', plumbing:'What are you noticing at the tap, pipe or drain?'};
  const tools = {
    search_catalogue(area) { return entries.find(x=>x.id===area) || null; },
    clarify_need(area) { return questions[area] || 'Is this about air conditioning, cleaning or plumbing? Describe one thing you noticed.'; },
    assess_maintenance_need(service, confirmed, date, today, plans) {
      if (!entries.some(entry => entry.id === service) || confirmed !== true)
        return {eligible:false, message:'Confirm the need before saving a check-in.'};
      const parsed = new Date(date + 'T00:00:00Z');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(parsed.getTime()) ||
          parsed.toISOString().slice(0,10) !== date || date < today)
        return {eligible:false, message:'Choose today or a future calendar date.'};
      if (plans.some(plan => plan.id === service && plan.date === date))
        return {eligible:false, message:'This check-in already exists.'};
      return {eligible:true, message:'Check-in saved to your planner.'};
    },
    recommend_service(entry) { return {message:entry.explanation, service:entry.id, limitation:entry.limit}; },
    abstain(reason) { return {message:reason,service:null}; },
    refer_to_professional() { return {message:'Move away from the affected area and tell a trusted adult or building staff. For immediate danger, contact local emergency services from a safe place. Leave assessment to a qualified professional.',service:null}; }
  };
  // Adapters propose an area only. The host owns every user-visible claim and action.
  const demoAdapter = {mode:'deterministic', classify(text) {
    return Object.keys(areas).filter(k=>areas[k].test(text));
  }};
  function decide(raw, previous={}, adapter=demoAdapter) {
    let usedModel=false;
    validate(entries);
    let text=String(raw || '').trim(), trace=[];
    if (!text || text.length>500) throw Error('Enter between 1 and 500 characters.');
    function run(name,...args) { const value=tools[name](...args); trace.push(name); return value; }
    function finish(action, fields, area=null) {
      return {action,service:null,limitation:null,...fields,trace,state:{area,action},mode:adapter.mode==='institutional' ? (usedModel ? 'local_inference' : 'host_rule') : adapter.mode};
    }
    if (safety.test(text)) return finish('refer_to_professional',run('refer_to_professional'));
    if (unsupported.test(text)) return finish('abstain',run('abstain','This request is outside the three illustrative service categories or needs provider confirmation.'));
    // A resolved first issue can be followed by a different, active need.
    // Evaluate safety across the entire turn before narrowing its scope.
    const clauses = text.split(/\s+(?:but|however)\s+/i);
    if (clauses.length === 2 && noNeed.test(clauses[0])) text = clauses[1];
    if (noNeed.test(text)) return finish('abstain',run('abstain','There is no clear current service need. You can leave your planner empty.'));
    function select(matches) {
      if (!Array.isArray(matches) || matches.length > 3 || new Set(matches).size !== matches.length ||
          !matches.every(k=>typeof k==='string' && Object.hasOwn(areas,k))) throw Error('Invalid area selection');
      usedModel=adapter.mode==='institutional';
      const area = matches.length===1 ? matches[0] : adapter.mode!=='institutional' && matches.length===0 && previous.action==='clarify_need' ? previous.area : null;
      // A model guess alone cannot establish a subject for a vague initial request.
      const supported=area && (areas[area].test(text) || symptoms[area].test(text) ||
        (previous.action==='clarify_need' && previous.area===area));
      if (usedModel && !supported) return finish('clarify_need',{message:run('clarify_need',null)});
      if (!area || !symptoms[area].test(text)) return finish('clarify_need',{message:run('clarify_need',area)},area);
      const entry=run('search_catalogue',area);
      return finish('recommend_service',run('recommend_service',entry),area);
    }
    const proposal=adapter.classify(text);
    return adapter.mode==='institutional' ? Promise.resolve(proposal).then(select) : select(proposal);
  }
  globalThis.Companion={tools,decide,demoAdapter};
})();
