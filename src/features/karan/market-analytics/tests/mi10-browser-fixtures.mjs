// Fictional local browser fixtures only. No real source, actor or account data.
export const BASE=process.env.MI_BROWSER_BASE_URL??'http://127.0.0.1:4173'
const period={start:'2026-10-01T00:00:00.000Z',end:'2026-10-29T12:00:00.000Z'}
const ids=['visible_cases','cases_draft','cases_investigating','cases_contacted','cases_advanced',
 'cases_disqualified','cases_closed','cases_review_pending','cases_review_in_review',
 'cases_review_approved','cases_review_rejected','human_reviews_completed','human_decisions',
 'actions_recorded','reported_outcomes_unverified','verified_outcomes']
export function overview(status='current'){
 const values={visible_cases:2,cases_investigating:2,cases_review_pending:2,
  human_reviews_completed:1,human_decisions:1,actions_recorded:1,reported_outcomes_unverified:1}
 const computedAt=period.end
 return {ok:true,schema:'CHUCK_MI10_WORKSPACE_OVERVIEW/v1',status,scopeDescriptor:'client_private:bremer',period,
  metrics:ids.map(id=>({id,value:id==='verified_outcomes'?null:values[id]??0,
   unit:id==='visible_cases'||id.startsWith('cases_')?'cases':'events',
   periodStart:period.start,periodEnd:period.end,sampleSize:id==='verified_outcomes'?0:id==='visible_cases'||id.startsWith('cases_')?2:4,
   denominator:null,sourceSets:['client_private:bremer'],permissionScope:'current_actor',lastComputedAt:computedAt,
   dataAsOf:'2026-10-28T12:00:00.000Z',basis:id==='visible_cases'||id.startsWith('cases_')?'current_snapshot':'recorded_at_in_period',
   state:id==='verified_outcomes'?'unavailable':status,
   exclusions:id==='verified_outcomes'?['current_event_contract_does_not_support_independent_outcome_verification']:
    status==='partial'?['stale_or_incomplete_case_records_excluded']:[],
   reliabilityNote:id==='verified_outcomes'?'Reported outcome events remain unverified; this service does not promote them.':
    'Actor-scoped records revalidated; this is not an atomic point-in-time snapshot.'})),
  sourceAvailability:{r2:status==='partial'?'partial':'revalidated_per_request',indexedSearch:'not_used'},
  reconciliationState:status,computedAt}
}
export async function isolate(page){
 const errors=[]
 page.on('pageerror',error=>errors.push(error.message))
 page.setDefaultTimeout(15000)
 await page.route('**/*',route=>{
  const url=new URL(route.request().url())
  if(url.origin!==BASE){errors.push('external request blocked');return route.abort()}
  if(url.pathname.startsWith('/api/'))return route.fulfill({status:404,json:{ok:false}})
  return route.continue()
 })
 return errors
}
