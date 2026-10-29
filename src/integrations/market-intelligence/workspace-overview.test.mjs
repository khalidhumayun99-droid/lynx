import test from 'node:test'
import assert from 'node:assert/strict'
import {projectWorkspaceRead,validWorkspaceReadInput} from './workspace-read.ts'
import {readPrivateIntelligence} from '../../features/karan/market-analytics/lib/private-api.ts'

const ids=[
 'visible_cases','cases_draft','cases_investigating','cases_contacted','cases_advanced',
 'cases_disqualified','cases_closed','cases_review_pending','cases_review_in_review',
 'cases_review_approved','cases_review_rejected','human_reviews_completed','human_decisions','actions_recorded',
 'reported_outcomes_unverified','verified_outcomes'
]
const period={start:'2026-10-01T00:00:00.000Z',end:'2026-10-29T12:00:00.000Z'}
function overview(){
 const computedAt='2026-10-29T12:00:00.000Z'
 return {ok:true,schema:'CHUCK_MI10_WORKSPACE_OVERVIEW/v1',status:'current',
  scopeDescriptor:'client_private:bremer',period,
  metrics:ids.map(id=>({id,value:id==='verified_outcomes'?null:0,
   unit:id.startsWith('cases_')||id==='visible_cases'?'cases':'events',
   periodStart:period.start,periodEnd:period.end,sampleSize:0,denominator:null,
   sourceSets:['client_private:bremer'],permissionScope:'current_actor',
   lastComputedAt:computedAt,dataAsOf:null,
   basis:id==='visible_cases'||id.startsWith('cases_')?'current_snapshot':'recorded_at_in_period',
   state:id==='verified_outcomes'?'unavailable':'current',
   exclusions:id==='verified_outcomes'?['current_event_contract_does_not_support_independent_outcome_verification']:[],
   reliabilityNote:id==='verified_outcomes'?'Reported outcome events remain unverified; this service does not promote them.':
    'Actor-scoped R2 records were revalidated during this request; this is not an atomic point-in-time snapshot.'})),
  sourceAvailability:{r2:'revalidated_per_request',indexedSearch:'not_used'},
  reconciliationState:'current',computedAt}
}

test('MI-10 overview input accepts only bounded optional UTC periods',()=>{
 assert.equal(validWorkspaceReadInput('overview',{}),true)
 assert.equal(validWorkspaceReadInput('overview',{periodStart:period.start,periodEnd:period.end}),true)
 assert.equal(validWorkspaceReadInput('overview',{periodStart:period.start}),false)
 assert.equal(validWorkspaceReadInput('overview',{...period,actor:'forged'}),false)
 assert.equal(validWorkspaceReadInput('overview',{periodStart:'bad',periodEnd:period.end}),false)
 assert.equal(validWorkspaceReadInput('overview',{periodStart:'2025-01-01T00:00:00.000Z',periodEnd:period.end}),false)
})

test('MI-10 overview projection strictly allowlists current-scoped aggregate fields',()=>{
 const projected=projectWorkspaceRead('overview',overview())
 assert.ok(projected)
 assert.equal(projected.metrics.length,16)
 assert.equal(projected.metrics.find(metric=>metric.id==='verified_outcomes').value,null)
 const partial=overview();partial.status='partial';partial.reconciliationState='partial';partial.sourceAvailability.r2='partial'
 for(const metric of partial.metrics)if(metric.id!=='verified_outcomes')metric.state='partial'
 assert.ok(projectWorkspaceRead('overview',partial))
 partial.metrics[0].state='current'
 assert.equal(projectWorkspaceRead('overview',partial),null)
 const secretExtra=overview();secretExtra.privateTitle='should not cross gateway'
 assert.equal(projectWorkspaceRead('overview',secretExtra),null)
 const malformed=overview();malformed.metrics[0].privateRecordIds=['case_'+'a'.repeat(40)]
 assert.equal(projectWorkspaceRead('overview',malformed),null)
 const overcount=overview();overcount.metrics[0].value=1
 assert.equal(projectWorkspaceRead('overview',overcount),null)
 const promoted=overview();promoted.metrics.find(metric=>metric.id==='verified_outcomes').value=1
 assert.equal(projectWorkspaceRead('overview',promoted),null)
})

test('MI-10 browser adapter requests only the private endpoint and rejects untrusted aggregate payloads',async()=>{
 let requested
 const result=await readPrivateIntelligence('overview',{},{
  enabled:true,fetchImpl:async(url,init)=>{
   requested={url,init}
   return Response.json(overview(),{headers:{'Cache-Control':'private, no-store'}})
  }
 })
 assert.equal(result.state,'current')
 assert.equal(requested.url,'/api/mi-private/overview')
 assert.equal(requested.init.cache,'no-store')
 assert.equal(requested.init.credentials,'same-origin')
 const invalid=overview();invalid.metrics[0].sampleSize=99999
 const rejected=await readPrivateIntelligence('overview',{},{
  enabled:true,fetchImpl:async()=>Response.json(invalid)
 })
 assert.equal(rejected.state,'error')
})

test('MI-10 projection rejects inconsistent snapshot partitions and future metric computation',()=>{
 const inconsistent=overview()
 for(const metric of inconsistent.metrics)if(metric.unit==='cases')metric.sampleSize=2
 inconsistent.metrics.find(metric=>metric.id==='visible_cases').value=2
 assert.equal(projectWorkspaceRead('overview',inconsistent),null)
 const future=overview();future.metrics[0].lastComputedAt='2026-10-30T12:00:00.000Z'
 assert.equal(projectWorkspaceRead('overview',future),null)
})

test('MI-10 browser cancels an oversized byte stream before buffering the remaining response',async()=>{
 let cancelled=false,pulls=0
 const result=await readPrivateIntelligence('overview',{}, {enabled:true,fetchImpl:async()=>new Response(new ReadableStream({
  pull(controller){pulls++;if(pulls<=5)controller.enqueue(new Uint8Array(300000).fill(32));else controller.close()},
  cancel(){cancelled=true}
 }))})
 assert.equal(result.state,'error')
 assert.equal(cancelled,true)
 assert.ok(pulls<=3)
})
