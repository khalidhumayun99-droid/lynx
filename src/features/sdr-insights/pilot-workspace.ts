import type {InsightsSnapshot} from './demo'
import type {CrossClusterDaily} from './compare-model'

/**
 * TEMPORARY UI-ONLY PILOT GATE: fictional sample data, NEVER real CHUCK records.
 *
 * These codes are deliberately visible in the public JS bundle; they are NOT
 * authentication credentials and must never be passed to CHUCK or used to
 * authorize a server-side query. Real routes still need signed sessions.
 */
export type PilotScope={role:'admin';label:'Admin / TL'}|{role:'atl';atl:'Karan P'|'Karan H'|'Bedavyas'}
const CODES:ReadonlyArray<readonly [string,PilotScope]>=[
 ['ADMIN@CHUCK',{role:'admin',label:'Admin / TL'}],
 ['KP@CHUCK',{role:'atl',atl:'Karan P'}],
 ['KH@CHUCK',{role:'atl',atl:'Karan H'}],
 ['BED@CHUCK',{role:'atl',atl:'Bedavyas'}]
]
const KEY='chuck-insights-fictional-pilot-role-v1'

export function resolvePilotCode(value:string):PilotScope|null{
 return CODES.find(([code])=>code===value)?.[1]??null
}
export function storePilotScope(scope:PilotScope){
 if(typeof sessionStorage!=='undefined')sessionStorage.setItem(KEY,JSON.stringify(scope))
}
export function readPilotScope():PilotScope|null{
 if(typeof sessionStorage==='undefined')return null
 try{
  const data=JSON.parse(sessionStorage.getItem(KEY)||'null') as PilotScope|null
  if(!data||typeof data!=='object')return null
  if(data.role==='admin'&&data.label==='Admin / TL')return data
  if(data.role==='atl'&&CODES.some(([,s])=>s.role==='atl'&&s.atl===data.atl))return data
 }catch{/* ignore tampered or obsolete preview state */}
 return null
}
export function clearPilotScope(){
 if(typeof sessionStorage!=='undefined')sessionStorage.removeItem(KEY)
}
function eligible(r:InsightsSnapshot['records'][number]):boolean{
 return r.qbo!=='Meeting'||['yes','approved','true','1'].includes((r.approved||'').trim().toLowerCase())
}
/** Aggregate all fictional clusters before removing foreign detailed records. */
export function sampleClusterDaily(snapshot:InsightsSnapshot):CrossClusterDaily[]{
 const byKey=new Map<string,CrossClusterDaily>()
 for(const r of snapshot.records){
  if(!r.atl||!r.achievement_date||!eligible(r))continue
  const key=r.atl+'\u0000'+r.achievement_date
  let row=byKey.get(key)
  if(!row){row={atl:r.atl,date:r.achievement_date,eligibleQbos:0,meetings:0,ndas:0,rfqs:0};byKey.set(key,row)}
  row.eligibleQbos++
  if(r.qbo==='Meeting')row.meetings++
  else if(r.qbo==='NDA')row.ndas++
  else if(r.qbo==='RFQ')row.rfqs++
 }
 return [...byKey.values()].sort((a,b)=>a.atl.localeCompare(b.atl)||a.date.localeCompare(b.date))
}
/**
 * Client-side display restriction ONLY. Public sample mode can always be
 * inspected or bypassed; no sensitive real records are included.
 */
export function scopedSampleSnapshot(snapshot:InsightsSnapshot,scope:PilotScope|null):InsightsSnapshot{
 if(!scope)return snapshot
 if(!snapshot.demo)throw Error('Pilot codes cannot grant access to live CHUCK data')
 if(scope.role==='admin')
  return {...snapshot,privacy:{scope:'admin',crossClusterAggregatesOnly:false}}
 const daily=sampleClusterDaily(snapshot)
 return {
  ...snapshot,
  people:snapshot.people.filter(p=>p.atl===scope.atl),
  records:snapshot.records.filter(r=>r.atl===scope.atl),
  crossClusterDaily:daily,
  privacy:{scope:'atl',ownAtl:scope.atl,crossClusterAggregatesOnly:true}
 }
}
