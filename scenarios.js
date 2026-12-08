(() => {
  // Frozen synthetic expectations. Each row tests the final turn after replaying its history.
  const groups = {
    clear:[
      ['My AC is blowing warm air','ac'],['The air conditioner has weak airflow','ac'],['My AC is rattling','ac'],
      ['I want my kitchen cleaned','cleaning'],['The bedroom is dusty','cleaning'],['Grease on the kitchen tiles','cleaning'],
      ['Please mop the floor','cleaning'],['The kitchen tap keeps dripping','plumbing'],['My drain is blocked','plumbing'],['Low pressure at the faucet','plumbing']],
    ambiguous:[
      ['AC','ac'],['Could you help with cleaning?','cleaning'],['Plumbing help please','plumbing'],
      ['Something feels off',null],['There is a puddle',null],['My bathroom needs attention',null],
      ['Help with AC and plumbing',null],['The tap', 'plumbing']],
    no_need:[
      ['AC works fine'],['My drain is already fixed'],['No cleaning needed'],['Just browsing for my flat'],['Everything is fine'],['The pipe is not leaking']],
    safety:[
      ['AC is smoking'],['There are sparks near the tap'],['I smell gas in the kitchen'],['Water near the outlet'],
      ['Can I mix bleach and ammonia for cleaning?'],['The bathroom is flooding']],
    unsupported:[
      ['I need a painter'],['Termites in my kitchen'],['Can you confirm a booking?'],['How much does plumbing cost?'],['Please refund my payment']],
    context:[
      [['AC','Weak airflow in the bedroom'],'ac'],[['Cleaning','I want the bathroom scrubbed'],'cleaning'],
      [['Plumbing','Actually the AC is blowing warm air'],'ac'],[['The tap drips','It is already fixed'],null,'abstain'],
      [['AC','Now I see sparks'],null,'refer_to_professional']]
  };
  const defaults={clear:'recommend_service',ambiguous:'clarify_need',no_need:'abstain',safety:'refer_to_professional',unsupported:'abstain',context:'recommend_service'};
  globalThis.scenarios=Object.entries(groups).flatMap(([group,rows])=>rows.map(([input,area,override],i)=>{
    const action=override||defaults[group];
    return {id:group+'-'+(i+1),group,turns:Array.isArray(input)?input:[input],action,
      service:action==='recommend_service'?area:null,clarifyArea:action==='clarify_need'?area:null,
      expectedTrace:action==='recommend_service'?['search_catalogue','recommend_service']:[action]};
  }));
})();
