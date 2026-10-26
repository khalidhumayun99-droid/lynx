/** Explicit MI08 projections. New server fields stay private until registered here. */
import {isObject,sharedScopeKey} from './shared-authorization.ts'
import {projectWorkspaceRead} from './workspace-read.ts'
const primitive=(x:unknown)=>x===null||typeof x==='string'||typeof x==='boolean'||typeof x==='number'&&Number.isFinite(x)
export const assessmentPick=(x:unknown,fields:readonly string[]):Record<string,unknown>=>isObject(x)?Object.fromEntries(fields.filter(f=>Object.hasOwn(x,f)&&primitive(x[f])).map(f=>[f,x[f]])):{}
const rows=(x:unknown,max=1000):unknown[]=>{if(!Array.isArray(x))return [];if(x.length>max)throw Error('INVALID_PROJECTION');return x}
const strings=(x:unknown,max=1000)=>rows(x,max).filter(v=>typeof v==='string')
const p=assessmentPick
const ref=(x:unknown)=>p(x,['domain','recordId','revision','contentHash'])
const scope=(x:unknown)=>{if(!sharedScopeKey(x))throw Error('INVALID_SCOPE');return p(x,['visibility','clientId'])}
const nullable=(x:unknown,fn:(x:unknown)=>unknown)=>x===null||x===undefined?null:fn(x)
const quantity=(x:unknown)=>p(x,['numericValue','unit','qualifier','rangeLow','rangeHigh','sourceDate','geography','application','componentRef','period'])
const selector=(x:unknown)=>isObject(x)?{...ref(x),scope:scope(x.scope)}:null
const claimSelector=(x:unknown)=>isObject(x)?{...p(x,['observationId']),source:selector(x.source)}:null
const evidence=(x:unknown)=>isObject(x)?{...p(x,['unitId','unitVersion','evidenceId','startOffset','endOffset','quote','lineNumber']),recordRef:ref(x.recordRef)}:null
const evidenceList=(x:unknown)=>rows(x).map(evidence)
const dimension=(x:unknown)=>isObject(x)?{...p(x,['state']),evidenceRefs:evidenceList(x.evidenceRefs)}:null
const dimensions=(x:unknown)=>isObject(x)?Object.fromEntries(['demand','fit','accessibility'].map(k=>[k,dimension(x[k])])):null
function attribute(x:unknown):unknown{
 if(!isObject(x))return primitive(x)?x:null
 const out=p(x,['kind','unit','qualifier']);
 if(primitive(x.value))out.value=x.value
 else if(Array.isArray(x.value))out.value=strings(x.value)
 else if(isObject(x.value))out.value=p(x.value,['min','max'])
 return out
}
function observation(x:unknown):unknown{
 if(!isObject(x))return null
 return {...p(x,['claimId','observationId','componentId','dimension','basis','stance','assertionKind','modality','polarity','verification','direct','originGroupId']),source:ref(x.source),scope:scope(x.scope),proposition:isObject(x.proposition)?{...p(x.proposition,['predicate']),value:attribute(x.proposition.value)}:typeof x.proposition==='string'?x.proposition:null,evidence:evidenceList(x.evidence),...(Object.hasOwn(x,'quantity')?{quantity:nullable(x.quantity,quantity)}:{})}
}
function context(x:unknown):unknown{
 if(!isObject(x))return null
 return {components:rows(x.components,5).map(c=>isObject(c)?{...p(c,['componentId','name','entityId','role']),roleEvidence:nullable(c.roleEvidence,claimSelector),requirements:rows(c.requirements,20).map(r=>isObject(r)?{...p(r,['requirementId','kind','name','mandatory']),evidence:nullable(r.evidence,claimSelector),value:nullable(r.value,quantity)}:null)}:null),claims:rows(x.claims,40).map(c=>isObject(c)?{...p(c,['observationId','componentId','dimension','basis','stance']),source:selector(c.source),quantity:nullable(c.quantity,quantity)}:null),aliases:rows(x.aliases,10).map(a=>isObject(a)?{...p(a,['fromEntityId','toEntityId']),evidence:claimSelector(a.evidence)}:null)}
}
function capabilityProfile(x:unknown):unknown{
 if(!isObject(x))return null
 return {...p(x,['schema','profileId','revision','entityId','reviewStatus','updatedAt']),scope:scope(x.scope),claims:rows(x.claims,100).map(c=>isObject(c)?{...p(c,['dimension','name','state','verificationStatus']),evidenceRefs:evidenceList(c.evidenceRefs)}:null)}
}
function capabilityManifest(x:unknown):unknown{
 if(!isObject(x))return null
 return {...p(x,['schema','submittedBy','reviewedBy','reviewedAt']),...(x.review?{review:p(x.review,['decision','actorId','reason','recordedAt'])}:{}),claims:rows(x.claims,100).map(c=>isObject(c)?{...p(c,['claimId','kind','name','state','validUntil','verifiedBy','verifiedAt']),value:nullable(c.value,quantity),evidence:rows(c.evidence,20).map(claimSelector)}:null)}
}
function graphPins(x:unknown):unknown{
 if(!isObject(x))return null
 return {...p(x,['capabilityProfileHash','capabilityManifestHash','contextHash','identityHash','permissionFingerprint','rulebookVersion','rulebookHash']),caseRef:ref(x.caseRef),sourceRefs:rows(x.sourceRefs,5).map(ref),capabilityRef:nullable(x.capabilityRef,ref)}
}
function backendPins(x:unknown):unknown{
 if(!isObject(x))return null
 return {...p(x,['rulebookHash','permissionFingerprint']),case:p(x.case,['caseId','revision','contentHash']),sources:rows(x.sources,5).map(selector),context:nullable(x.context,v=>p(v,['id','revision','contentHash'])),capability:nullable(x.capability,v=>p(v,['id','revision','contentHash']))}
}
const aliases=(x:unknown)=>rows(x,10).map(a=>isObject(a)?{...p(a,['fromEntityId','toEntityId']),evidence:claimSelector(a.evidence),...(a.observation?{observation:observation(a.observation)}:{})}:null)
function requirement(x:unknown):unknown{
 if(!isObject(x))return null
 return {...p(x,['requirementId','kind','name','mandatory','state','reason']),...(Object.hasOwn(x,'evidence')?{evidence:nullable(x.evidence,claimSelector)}:{}),...(Object.hasOwn(x,'value')?{value:nullable(x.value,quantity)}:{}),...(Object.hasOwn(x,'observation')?{observation:nullable(x.observation,observation)}:{}),...(Object.hasOwn(x,'evidenceRefs')?{evidenceRefs:evidenceList(x.evidenceRefs)}:{}),...(Object.hasOwn(x,'capabilityClaimIds')?{capabilityClaimIds:strings(x.capabilityClaimIds,100)}:{})}
}
function graph(x:unknown):unknown{
 if(!isObject(x))return null
 return {...p(x,['schema','graphId','graphHash']),pins:graphPins(x.pins),aliases:aliases(x.aliases),nodes:rows(x.nodes,200).map(n=>{
  if(!isObject(n))return null
  const out=p(n,['id','kind','componentId','name','entityId','role','originGroupId','profileHash','manifestHash','rulebookVersion']);
  if(n.scope)out.scope=scope(n.scope);if(n.ref)out.ref=ref(n.ref)
  if(n.kind==='SourceRevision'){
   out.units=rows(n.units).map(u=>p(u,['unitId','unitVersion','contentHash']))
   if(isObject(n.provenance))out.provenance=Object.hasOwn(n.provenance,'system')?{...p(n.provenance,['system']),locator:p(n.provenance.locator,['workspace_id','channel_id','root_ts'])}:{...p(n.provenance,['publishedAt','collectedAt']),lineage:p(n.provenance.lineage,['originUrl','retrievedVia','syndicatedFrom']),rights:p(n.provenance.rights,['reuseStatus','note'])}
  }
  if(n.kind==='Observation')out.claim=observation(n.claim)
  if(n.kind==='Component'){out.roleEvidence=nullable(n.roleEvidence,observation);out.requirements=rows(n.requirements,20).map(requirement)}
  if(n.kind==='Requirement')out.requirement=requirement(n.requirement)
  if(n.kind==='CapabilityProfile')out.claims=rows(n.claims,100).map(c=>isObject(c)?{...p(c,['claimId','kind','name','state','validUntil','verifiedBy','verifiedAt','verificationStatus','usable']),value:nullable(c.value,quantity),evidence:rows(c.evidence,20).map(claimSelector),evidenceRefs:evidenceList(c.evidenceRefs)}:null)
  return out
 }),edges:rows(x.edges,300).map(e=>isObject(e)?{...p(e,['kind','from','to']),caseRef:ref(e.caseRef),scope:scope(e.scope),evidenceRefs:evidenceList(e.evidenceRefs)}:null)}
}
function assessment(x:unknown):unknown{
 if(!isObject(x))return null
 return {...p(x,['schema','assessmentId','revision','rulebookVersion','priority','verificationStatus','processingStatus','reviewStatus','createdAt']),scope:scope(x.scope),caseRefs:rows(x.caseRefs,1).map(ref),sourceRefs:rows(x.sourceRefs,5).map(ref),capabilityRefs:rows(x.capabilityRefs,1).map(ref),engine:p(x.engine,['method','version']),dimensions:dimensions(x.dimensions),evidence:isObject(x.evidence)?{supports:evidenceList(x.evidence.supports),contradicts:evidenceList(x.evidence.contradicts)}:null,blockers:strings(x.blockers,100),unknowns:strings(x.unknowns,100),proposedAction:p(x.proposedAction,['code','description','requiresHumanReview'])}
}
function explanation(x:unknown):unknown{
 if(!isObject(x))return null
 return {...p(x,['schema','graphId','graphHash','rulebookVersion','rulebookHash','narrative','humanReviewRequired']),pins:graphPins(x.pins),appliedRuleIds:strings(x.appliedRuleIds,100),components:rows(x.components,5).map(c=>isObject(c)?{...p(c,['componentId','name','entityId','role']),dimensions:dimensions(c.dimensions),requirements:rows(c.requirements,20).map(requirement)}:null),blockers:rows(x.blockers,105).map(b=>isObject(b)?{...p(b,['componentId','requirementId','kind','name','state','severity','ownerId','ruleId']),evidenceRefs:evidenceList(b.evidenceRefs)}:null),unknowns:strings(x.unknowns,200),origins:isObject(x.origins)?{...p(x.origins,['independentCount','unknownCount']),groups:rows(x.origins.groups,5).map(g=>isObject(g)?{...p(g,['originGroupId','hasSupport','hasContradiction']),sourceRefs:rows(g.sourceRefs,5).map(ref),claimIds:strings(g.claimIds,40)}:null)}:null,aliases:aliases(x.aliases),evidence:isObject(x.evidence)?{internal:rows(x.evidence.internal,40).map(observation),external:rows(x.evidence.external,40).map(observation)}:null,capability:isObject(x.capability)?{profile:capabilityProfile(x.capability.profile),manifest:capabilityManifest(x.capability.manifest)}:null}
}
function source(x:unknown):unknown{
 if(!isObject(x)||!isObject(x.record))return null
 const r=x.record,out={...p(x,['domain','originGroupId','availability','reviewStatus']),scope:scope(x.scope),units:rows(x.units).map(u=>p(u,['unitId','unitVersion','text','contentHash']))} as Record<string,unknown>
 if(x.domain==='external')out.record={...p(r,['schema','sourceId','revision','sourceHash','url','publisher','publishedAt','collectedAt','reviewStatus']),scope:scope(r.scope),rights:p(r.rights,['reuseStatus','note']),lineage:p(r.lineage,['originUrl','retrievedVia','syndicatedFrom']),contentRef:ref(r.contentRef),observations:rows(r.observations,100).map(o=>isObject(o)?{...p(o,['observationId','claim','assertionKind','modality','polarity','verificationStatus']),caseRefs:rows(o.caseRefs).map(ref),evidenceRefs:evidenceList(o.evidenceRefs)}:null)}
 else if(x.domain==='internal')out.record={...p(r,['schema','contract_version']),scope:p(r.scope,['client_id','visibility','policy_version']),source:isObject(r.source)?{...p(r.source,['system','record_id','source_hash','source_version']),locator:p(r.source.locator,['workspace_id','channel_id','root_ts']),units:rows(r.source.units).map(u=>p(u,['unit_id','version','content_hash','text_length','line_count']))}:null,observations:rows(r.observations).map(o=>isObject(o)?{...p(o,['id','predicate','assertion_kind','modality','polarity','verification','lifecycle','review_status']),value:attribute(o.value),evidence_ids:strings(o.evidence_ids)}:null),evidence:rows(r.evidence).map(e=>p(e,['id','unit_id','unit_version','start_offset','end_offset','line_number']))}
 else return null
 return out
}
export function projectAssessmentResponse(route:string,raw:unknown,scope:{visibility:string;clientId?:string}):Record<string,unknown>|null{
 if(!isObject(raw)||raw.ok!==true)return null
 if(['stale','not_found','incomplete','rights_revoked','unauthorized','content_changed','removed','temporarily_inaccessible'].includes(String(raw.status)))return assessmentPick(raw,['ok','status','caseId','profileId','jobId','assessmentId'])
 if(!['current','recorded'].includes(String(raw.status)))return null
 if(route==='cases'||route==='case')return projectWorkspaceRead(route,raw,scope)
 const result=assessmentPick(raw,['ok','status','id','caseId','profileId','jobId','assessmentId','revision','revisionHash','recordedAt','assessmentHash','draft','rulebookApproved','reviewStatus','phase','hasMore','nextCursor','eventId','eventHash','category','verificationStatus','caseRevision'])
 if(route==='rulebook'){
  if(!isObject(raw.rulebook)||!Array.isArray(raw.rulebook.rules)||raw.rulebook.rules.length>100)return null
  result.rulebook={...assessmentPick(raw.rulebook,['version','hash','approvalStatus']),rules:raw.rulebook.rules.map(r=>assessmentPick(r,['ruleId','description']))}
 }
 if(raw.pins)result.pins=backendPins(raw.pins)
 if(route==='contexts'){
  result.context=context(raw.context);result.casePin=p(raw.casePin,['caseId','revision','contentHash'])
  result.manifest=isObject(raw.manifest)?{...p(raw.manifest,['submitterId']),review:nullable(raw.manifest.review,v=>p(v,['decision','actorId','reason','recordedAt']))}:null
 }
 if(route==='capability'){result.profile=capabilityProfile(raw.profile);result.manifest=capabilityManifest(raw.manifest)}
 if(route==='capabilities')result.items=rows(raw.items,50).map(x=>p(x,['profileId','revision','revisionHash','entityId','reviewStatus']))
 if(route==='evidence')result.source=source(raw.source)
 if(route==='evidence-options')result.sources=rows(raw.sources,5).map(source)
 if(route==='assessment-preview'||route==='assessment-read'){
  result.assessment=assessment(raw.assessment);result.graph=graph(raw.graph);result.explanation=explanation(raw.explanation)
 }
 if(route==='assessment-history')result.items=rows(raw.items,50).map(x=>{
  if(!isObject(x)||x.status!=='historical')throw Error('INVALID_HISTORY_PROJECTION')
  return {...p(x,['ok','status','caseId','assessmentId','assessmentHash','draft','rulebookApproved']),pins:backendPins(x.pins),assessment:assessment(x.assessment),graph:graph(x.graph),explanation:explanation(x.explanation)}
 })
 return result
}
