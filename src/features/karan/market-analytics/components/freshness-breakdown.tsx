type FreshnessProps={computedAt:string;dataAsOf:string|null;partial:boolean}

export function FreshnessBreakdown({computedAt,dataAsOf,partial}:FreshnessProps){
 return <section className="space-y-2 rounded-lg border border-border p-3" aria-label="Overview freshness">
  <h3 className="text-xs font-semibold">Freshness</h3>
  <dl className="space-y-2 text-xs text-muted-foreground">
   <div><dt className="font-medium text-foreground">Summary computed (UTC)</dt><dd className="break-words">{computedAt}</dd></div>
   <div><dt className="font-medium text-foreground">Latest included record update (UTC)</dt><dd className="break-words">{dataAsOf??'Unavailable — no included record timestamp'}</dd></div>
   <div><dt className="font-medium text-foreground">Record availability</dt><dd>{partial?'Partial — excluded or unread records remain':'Revalidated during this read'}</dd></div>
   <div><dt className="font-medium text-foreground">Search coverage</dt><dd>Bounded archive view; indexed search is not used.</dd></div>
  </dl>
  <p className="text-[11px] leading-5 text-muted-foreground">A recent record update does not prove that every source, extraction, assessment or human review is current. Their independent freshness is unavailable in this summary.</p>
 </section>
}
