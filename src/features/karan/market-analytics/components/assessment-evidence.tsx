import {plain} from '../lib/assessment-private-api'
import type {EvidenceChoice,EvidenceSource} from '../lib/assessment-evidence-options'
export {evidenceChoices,type EvidenceChoice,type EvidenceSource} from '../lib/assessment-evidence-options'
export function EvidenceSelector({label,value,onChange,choices,multiple=false}:{label:string;value:string;onChange:(value:string)=>void;choices:EvidenceChoice[];multiple?:boolean}){
 return <label className="block text-xs">{label}<select aria-label={label} className="mt-1 w-full rounded border border-border bg-background p-2" value={value} onChange={e=>onChange(e.target.value)}><option value="">{multiple?'No proof selected':'Unknown / no evidence selected'}</option>{choices.map(o=><option key={o.key} value={o.key}>{o.label.slice(0,200)}</option>)}</select></label>
}
function SafeValue({value}:{value:unknown}){
 if(value===null||value===undefined)return <span>Unknown</span>
 if(typeof value!=='object')return <span>{String(value)}</span>
 if(Array.isArray(value))return <ul className="space-y-1 pl-3">{value.map((v,i)=><li key={i}><SafeValue value={v}/></li>)}</ul>
 return <dl className="space-y-1">{Object.entries(value).map(([k,v])=><div key={k} className="min-w-0"><dt className="inline font-medium">{k}: </dt><dd className="inline break-all"><SafeValue value={v}/></dd></div>)}</dl>
}
export function AssessmentFacts({label,value}:{label:string;value:unknown}){return <section aria-label={label} className="min-w-0 rounded border border-border p-3 text-xs"><h4 className="mb-2 font-semibold">{label}</h4><SafeValue value={value}/></section>}
export function AssessmentEvidence({sources}:{sources:EvidenceSource[]}){
 return <section aria-label="Assessment source evidence" className="grid min-w-0 gap-3 lg:grid-cols-2">
  {(['internal','external']as const).map(domain=><div key={domain} className="min-w-0 rounded border border-border p-3">
   <h4 className="text-sm font-semibold">{domain==='internal'?'Internal evidence':'External evidence'}</h4>
   {!sources.some(s=>s.domain===domain)&&<p className="mt-2 text-xs">No authorized {domain} source loaded. This does not imply absence of evidence.</p>}
   {sources.filter(s=>s.domain===domain).map((s,i)=>{
    const source=plain(s.record.source)?s.record.source:{},rights=plain(s.record.rights)?s.record.rights:{},lineage=plain(s.record.lineage)?s.record.lineage:{}
    const provenance=domain==='external'?{
     publisher:s.record.publisher??null,url:s.record.url??null,publishedAt:s.record.publishedAt??null,collectedAt:s.record.collectedAt??null,
     reuseStatus:rights.reuseStatus??null,rightsNote:rights.note??null,originalUrl:lineage.originUrl??null,retrievedVia:lineage.retrievedVia??null,syndicatedFrom:lineage.syndicatedFrom??null,
     reviewStatus:s.reviewStatus??null,availability:s.availability??null,
    }:{system:source.system??null,locator:source.locator??null,reviewStatus:s.reviewStatus??null,availability:s.availability??null}
    return <article key={i} className="mt-3 min-w-0 space-y-2 text-xs">
     <p className="break-all">Origin group: {s.originGroupId??'unknown — independence unproven'}</p>
     <AssessmentFacts label={domain+' source provenance '+(i+1)} value={provenance}/>
     <AssessmentFacts label={domain+' source pins '+(i+1)} value={{sourceId:s.record.sourceId,source:s.record.source,revision:s.record.revision,sourceHash:s.record.sourceHash,scope:s.scope}}/>
     {s.units.map((u,j)=><blockquote key={j} className="min-w-0 border-l-2 border-primary/30 pl-2">
      <p className="break-all">Original unit {String(u.unitId)} v{String(u.unitVersion)} · {String(u.contentHash)}</p>
      <p className="mt-1 whitespace-pre-wrap break-words">{String(u.text??'')}</p>
     </blockquote>)}
     <AssessmentFacts label={domain+' observations '+(i+1)} value={s.record.observations}/>
     {s.record.evidence!==undefined&&<AssessmentFacts label={domain+' original span locators '+(i+1)} value={s.record.evidence}/>}
    </article>
   })}
  </div>)}
 </section>
}
