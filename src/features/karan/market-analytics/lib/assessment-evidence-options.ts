import {plain,type ClaimSelector,type SourceSelector} from './assessment-private-api.ts'
export type EvidenceSource={domain:'internal'|'external';scope:SourceSelector['scope'];record:Record<string,unknown>;units:Record<string,unknown>[];originGroupId:string|null;availability?:'current';reviewStatus?:'approved'}
export type EvidenceChoice={key:string;label:string;selector:ClaimSelector}
export function evidenceChoices(sources:EvidenceSource[]):EvidenceChoice[]{
 return sources.flatMap(s=>{
  const r=s.record,src=plain(r.source)?r.source:{}
  const source:SourceSelector={domain:s.domain,scope:s.scope,recordId:String(r.sourceId??src.record_id??''),revision:Number(r.revision??src.source_version??0),contentHash:String(r.sourceHash??src.source_hash??'')}
  return (Array.isArray(r.observations)?r.observations:[]).filter(plain).map(o=>{
   const id=String(o.observationId??o.id??''),description=typeof o.claim==='string'?o.claim:[o.predicate,typeof o.value==='object'?JSON.stringify(o.value):o.value].filter(v=>v!==undefined).join(' · ')
   return {key:source.domain+':'+source.recordId+':'+id,label:source.domain+' · '+(description||id),selector:{source,observationId:id}}
  }).filter(o=>o.selector.observationId&&/^((cb)|(src))_[a-f0-9]{40}$/.test(o.selector.source.recordId)&&Number.isSafeInteger(o.selector.source.revision)&&o.selector.source.revision>0&&/^[a-f0-9]{64}$/.test(o.selector.source.contentHash))
 })
}
