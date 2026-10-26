export function ExternalSourceLineage({source,manifest,excerpt}:{source:Record<string,unknown>;manifest:Record<string,unknown>;excerpt:string}){
 const rights=source.rights as Record<string,unknown>|undefined,lineage=source.lineage as Record<string,unknown>|undefined,review=manifest.review as Record<string,unknown>|undefined
 const rows=[['Publisher',source.publisher],['Source URL',source.url],['Claimed publication time',source.publishedAt??'Unknown'],['Manually collected time',source.collectedAt],['Reported event time',manifest.eventAt??'Unknown'],['Original URL',lineage?.originUrl],['Syndicated from',lineage?.syndicatedFrom??'None declared'],['Origin group',manifest.originGroupId],['Retained content',manifest.retention],['Reuse rights',rights?.reuseStatus],['Rights note',rights?.note],['Availability',manifest.availability],['Human review',source.reviewStatus],['Review reason',review?.reason??'Not reviewed'],['Review actor',review?.actorId??'Not reviewed'],['Review recorded time',review?.recordedAt??'Not reviewed'],['Source content hash',source.sourceHash]]
 return <section aria-label="Source rights and lineage" className="space-y-3 text-xs">
  <h4 className="font-semibold">Rights, origin and time lineage</h4>
  <p>Source claims remain unverified. Human approval concerns research use and does not verify market facts or commercial outcomes.</p>
  <dl className="grid min-w-0 gap-2 sm:grid-cols-2">{rows.map(([label,value])=><div key={String(label)} className="min-w-0"><dt className="text-muted-foreground">{String(label)}</dt><dd className="whitespace-pre-wrap break-all">{typeof value==='string'?value:'Unknown'}</dd></div>)}</dl>
  {excerpt&&<div><h5 className="font-semibold">Retained selected quotation</h5><p className="whitespace-pre-wrap break-words">{excerpt}</p></div>}
  <h5 className="font-semibold">Unverified observations</h5>
  <ul className="space-y-2">{Array.isArray(source.observations)&&source.observations.map((o:Record<string,unknown>)=><li key={String(o.observationId)} className="break-words rounded border border-border p-2">
   <p>{String(o.claim??'')}</p><p className="text-muted-foreground">{String(o.assertionKind)} · {String(o.modality)} · {String(o.polarity)} · {String(o.verificationStatus)}</p>
   <ul>{Array.isArray(o.evidenceRefs)&&o.evidenceRefs.map((e:Record<string,unknown>)=><li key={String(e.evidenceId)} className="break-all">Evidence: {String(e.unitId)} v{String(e.unitVersion)} [{String(e.startOffset)}, {String(e.endOffset)})</li>)}</ul>
  </li>)}</ul>
 </section>
}
