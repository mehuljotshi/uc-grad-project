(() => {
  const entries = [
    {id:'ac', title:'AC care assessment', area:'Air conditioning', explanation:'A cooling or airflow concern can be assessed by an AC professional.', limit:'The cause and scope need an in-person check.'},
    {id:'cleaning', title:'Home cleaning support', area:'Cleaning', explanation:'A cleaning professional can discuss the room, surfaces and scope you want covered.', limit:'Materials, stain removal and the final scope need confirmation.'},
    {id:'plumbing', title:'Plumbing assessment', area:'Plumbing', explanation:'A plumbing professional can assess a reported drip, leak or drainage issue.', limit:'The source and any repair requirements need on-site confirmation.'}
  ].map(x => ({...x, source:'Academic prototype catalogue', verification:'illustrative', verifiedOn:null}));
  function validate(entries) {
    if (!Array.isArray(entries) || entries.length !== 3 || new Set(entries.map(x=>x.id)).size !== 3 ||
        !entries.every(x => ['ac','cleaning','plumbing'].includes(x.id) && x.verification === 'illustrative' &&
        x.verifiedOn === null && ['title','area','explanation','limit','source'].every(k => typeof x[k]==='string' && x[k].trim()))) {
      throw Error('Catalogue unavailable');
    }
  }
  globalThis.Catalogue = {entries, validate};
})();
