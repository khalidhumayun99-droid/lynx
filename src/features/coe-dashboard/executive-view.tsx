import {useState} from 'react'
import {QboDistribution} from './qbo-distribution'
import type {Ranking} from './ranking'
import {mergeAccountInsights} from './account-insights'
import {delta,periodDays,ratio,scopeComparable,type ExecutiveData,type Granularity,type TrendBucket} from './executive-metrics'
const fmt=(n:number|null|undefined)=>n==null?'—':n.toLocaleString('en-IN')
const short=(s:string)=>new Date(s+'T12:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC'})
const dateLabel=(d:{start:string;end:string})=>short(d.start)+(d.start.slice(0,4)!==d.end.slice(0,4)?' '+d.start.slice(0,4):'')+(d.start===d.end?'':' – '+short(d.end))+' '+d.end.slice(0,4)
type TrendMetric='contacts'|'newContacts'|'sheets'|'domains'|'newDomains'|'accounts'|'accountQbos'
const labels:Record<TrendMetric,string>={contacts:'Contact rows',newContacts:'New contacts',sheets:'Workbooks',domains:'Company domains',newDomains:'New bridge domains',accounts:'Verified accounts',accountQbos:'Assigned-account QBOs'}
function Change({current,previous}:{current:number;previous:number|null}){
 const d=delta(current,previous)
 if(!d)return <span className="coe-exec-muted">Comparison unavailable</span>
 return <span className={'coe-change '+(d.absolute>0?'positive':d.absolute<0?'negative':'neutral')}>{d.absolute>0?'+':''}{fmt(d.absolute)}{d.percent!==null?' · '+(d.percent>0?'+':'')+d.percent.toFixed(1)+'%':d.absolute===0?' · unchanged':' · zero baseline'}</span>
}
function Metric({label,value,prior,note,compare=true}:{label:string;value:number|null;prior:number|null;note?:string;compare?:boolean}){
 return <div className="coe-exec-metric"><span>{label}</span><strong>{fmt(value)}</strong>{value!==null&&compare&&<Change current={value} previous={prior}/>}<small>{note}</small></div>
}
function Donut({value,total,label,detail}:{value:number;total:number;label:string;detail:string}){
 const pct=ratio(value,total)
 return <div className="coe-donut-block"><div className="coe-donut" style={{background:pct===null?'var(--muted)':'conic-gradient(var(--primary) 0 '+Math.min(100,Math.max(0,pct))+'%, var(--muted) '+Math.min(100,Math.max(0,pct))+'% 100%)'}} role="img" aria-label={label+': '+fmt(value)+' of '+fmt(total)}><div><strong>{pct===null?'—':pct.toFixed(1)+'%'}</strong><small>{label}</small></div></div><div><h3>{fmt(value)} <small>of {fmt(total)}</small></h3><p>{detail}</p></div></div>
}
function Trend({items,metric,max,title}:{items:TrendBucket[];metric:TrendMetric;max:number;title:string}){
 const step=Math.max(1,Math.ceil(items.length/10))
 return <div className="coe-trend-group"><div className="coe-trend-caption">{title}<span>Peak {fmt(Math.max(0,...items.map(x=>x[metric])))}</span></div><div className="coe-trend-scroll"><div className="coe-trend-bars" style={{minWidth:Math.max(300,items.length*26),gridTemplateColumns:'repeat('+Math.max(1,items.length)+', minmax(0,1fr))'}} role="img" aria-label={title+' '+labels[metric]+' by interval'}>{items.map((x,i)=><div className="coe-trend-column" key={x.start} title={short(x.start)+' – '+short(x.end)+': '+fmt(x[metric])}><div className="coe-trend-track"><div className="coe-trend-fill" style={{height:(100*x[metric]/max)+'%'}}>{items.length<=7&&x[metric]>0&&<span>{fmt(x[metric])}</span>}</div></div><span className="coe-trend-label">{i%step===0||i===items.length-1?short(x.start):''}</span></div>)}</div></div></div>
}
export function ExecutiveView({data,granularity,onGranularity,onAccount,onView,filteredClient,filteredOwner,compareRequested,distributionSort,onDistributionSort,onOwner}:{data:ExecutiveData;granularity:Granularity;onGranularity:(g:Granularity)=>void;onAccount:(id:number)=>void;onView:(view:'accounts'|'contacts'|'companies'|'team'|'campaigns'|'operations')=>void;filteredClient:boolean;filteredOwner:boolean;compareRequested:boolean;distributionSort:Ranking;onDistributionSort:(s:Ranking)=>void;onOwner:(id:number)=>void}){
 const [metric,setMetric]=useState<TrendMetric>('newContacts')
 const t=data.totals,p=data.comparison,pt=p?.totals,scopeOK=!!p&&scopeComparable(data.accuracy,p.accuracy,filteredClient,filteredOwner)
 const accounts=data.accountResearch,pa=p?.accountResearch
 const accountComparable=!!p&&scopeComparable(data.accuracy,p.accuracy,true,filteredOwner)
 const known=(v:number|undefined)=>v===undefined?null:v
 const researchPrior=(v:number|undefined)=>scopeOK?known(v):null
 const accountPrior=accountComparable&&pa?pa.length:null
 const current=data.trends?.[granularity]??[],past=p?.trends?.[granularity]??[]
 const trendComparable=metric==='accountQbos'?!!p:metric==='accounts'?accountComparable:scopeOK
 const max=Math.max(1,...current.map(x=>x[metric]),...(trendComparable?past.map(x=>x[metric]):[]))
 const newPct=ratio(t.newContacts,t.contacts),domainPct=ratio(t.newDomains,t.domains)
 const ranked=mergeAccountInsights(accounts??[],data.clients).filter(x=>x.contacts>0||Number(x.accountQbos)>0).sort((a,b)=>b.contacts-a.contacts||Number(b.accountQbos??0)-Number(a.accountQbos??0)).slice(0,5)
 const top=[...data.members].filter(x=>x.newContacts>0).sort((a,b)=>b.newContacts-a.newContacts)[0]
 const topAccount=[...(accounts??[])].sort((a,b)=>b.newContacts-a.newContacts)[0]
 const highQbo=[...data.clients].filter(x=>x.accountQbos>0).sort((a,b)=>b.accountQbos-a.accountQbos)[0]
 const leadingCampaign=[...data.campaigns].sort((a,b)=>b.newContacts-a.newContacts)[0]
 const movement=scopeOK&&pt?delta(t.newContacts,pt.newContacts):null
 const equalDays=p&&periodDays([p.start,p.end])===periodDays([data.start,data.end])
 const days=periodDays([data.start,data.end])
 return <div className="coe-exec">
  <section className="coe-exec-hero">
   <div className="coe-exec-kicker">COE INTELLIGENCE <span>{dateLabel(data)} · CT</span></div>
   <h1>{t.newContacts>0?<>{fmt(t.newContacts)} new contacts.<br/><em>{accounts?fmt(accounts.length)+' verified client accounts.':'Research intelligence.'}</em></>:<>Research performance<br/><em>{dateLabel(data)}</em></>}</h1>
   <p>{fmt(t.contacts)} contact rows processed across {fmt(t.sheets)} completed workbook records. {fmt(t.newDomains)} previously unseen company domains were identified in bridge records. {fmt(t.accountQbos)} QBOs belong to the selected, currently assigned COE account portfolio.</p>
   <div className="coe-exec-period">{p?'Compared with '+dateLabel(p)+' · '+days+' vs '+periodDays([p.start,p.end])+' calendar days':compareRequested?'Comparison unavailable':'Showing selected period only'}{p&&!equalDays?' · Unequal durations; changes reflect totals, not rates.':''}</div>
  </section>
  <section className="coe-exec-metrics" aria-label="Executive key metrics">
   <Metric compare={compareRequested} label="Contacts processed" value={t.contacts} prior={researchPrior(pt?.contacts)} note="Contact rows, not unique people"/>
   <Metric compare={compareRequested} label="New contacts" value={t.newContacts} prior={researchPrior(pt?.newContacts)} note={newPct===null?'No contact rows':newPct.toFixed(1)+'% of processed rows'}/>
   <Metric compare={compareRequested} label="Workbooks processed" value={t.sheets} prior={researchPrior(pt?.sheets)} note="Completed records, not confirmed deliveries"/>
   <Metric compare={compareRequested} label="Verified accounts researched" value={accounts?accounts.length:null} prior={accountPrior} note="Verified workbook client IDs"/>
   <Metric compare={compareRequested} label="New company domains" value={t.newDomains} prior={researchPrior(pt?.newDomains)} note="Previously unseen in bridge history"/>
   <Metric compare={compareRequested} label="Assigned-account QBOs" value={t.accountQbos} prior={known(pt?.accountQbos)} note="Current Account → COE mapping"/>
  </section>
  <QboDistribution accounts={data.clients} previous={p?.clients} sort={distributionSort} onSort={onDistributionSort} onOwner={onOwner} onTeam={()=>onView('team')}/>
  <section className="coe-exec-section">
   <div className="coe-exec-heading"><div><span>01 / MOMENTUM</span><h2>Research and business activity over time</h2></div><button className="coe-button" onClick={()=>onView('contacts')}>Research details</button></div>
   <p>{movement?movement.absolute===0?'New-contact output is unchanged versus the selected comparison period.':'New-contact output '+(movement.absolute>0?'increased':'decreased')+' by '+fmt(Math.abs(movement.absolute))+(movement.percent===null?' from a zero baseline': ' ('+Math.abs(movement.percent).toFixed(1)+'%)')+' compared with the selected period.':'Compare periods to see the direction of change.'}</p>
   <div className="coe-exec-chart-controls"><div className="coe-exec-segments" role="group" aria-label="Trend granularity">{(['daily','weekly','monthly'] as const).map(g=><button type="button" key={g} aria-pressed={g===granularity} onClick={()=>onGranularity(g)}>{g[0].toUpperCase()+g.slice(1)}</button>)}</div><label>Metric <select value={metric} onChange={e=>setMetric(e.target.value as TrendMetric)}>{Object.entries(labels).map(([k,v])=><option value={k} key={k}>{v}</option>)}</select></label></div>
   {current.length?<><Trend items={current} metric={metric} max={max} title={dateLabel(data)}/>{p&&trendComparable&&past.length>0&&<Trend items={past} metric={metric} max={max} title={dateLabel(p)}/>} {p&&!trendComparable&&<p className="coe-exec-muted">Historical identity coverage is insufficient for this filtered comparison.</p>}<details><summary>View exact interval numbers</summary><div className="coe-table-wrap"><table className="coe-table"><thead><tr><th>Interval</th><th>Workbooks</th><th>Contacts</th><th>New contacts</th><th>Domains</th><th>New domains</th><th>Account QBOs</th></tr></thead><tbody>{current.map(x=><tr key={x.start}><td>{short(x.start)} – {short(x.end)}</td><td>{fmt(x.sheets)}</td><td>{fmt(x.contacts)}</td><td>{fmt(x.newContacts)}</td><td>{fmt(x.domains)}</td><td>{fmt(x.newDomains)}</td><td>{fmt(x.accountQbos)}</td></tr>)}</tbody></table></div></details><p className="coe-exec-muted">Each bucket is independently deduplicated; domain and account counts cannot be added to produce period totals. Weeks are Sunday–Saturday CT; edge buckets may be partial. Ambiguous repeated workbook names can be omitted from domain buckets.</p></>:<p className="coe-exec-muted">Time-series data is unavailable from this API version.</p>}
  </section>
  <div className="coe-exec-two">
   <section className="coe-exec-section"><div className="coe-exec-heading"><div><span>02 / RESEARCH VALUE</span><h2>New contact production</h2></div></div><Donut value={t.newContacts} total={t.contacts} label="New contacts" detail={fmt(t.existingContacts)+' existing contact rows were also processed.'}/><button className="coe-exec-textlink" onClick={()=>onView('contacts')}>Explore research output →</button></section>
   <section className="coe-exec-section"><div className="coe-exec-heading"><div><span>03 / MARKET COVERAGE</span><h2>Expanding company discovery</h2></div></div><Donut value={t.newDomains} total={t.domains} label="New bridge domains" detail={domainPct===null?'No recorded bridge domains.':fmt(t.domains-t.newDomains)+' previously seen domains. Not a complete company inventory.'}/><button className="coe-exec-textlink" onClick={()=>onView('companies')}>Explore company discovery →</button></section>
  </div>
  <section className="coe-exec-section">
   <div className="coe-exec-heading"><div><span>04 / CLIENT PORTFOLIO</span><h2>Where our research effort is invested</h2></div><button className="coe-button" onClick={()=>onView('accounts')}>All accounts</button></div>
   <div className="coe-account-highlights">{ranked.map(x=><button type="button" className="coe-account-highlight" key={x.id} onClick={()=>onAccount(x.id)}><strong>{x.name}</strong><small>{x.accountOwnerName??'No eligible assignment in this view'}</small><div><span>Contacts <b>{fmt(x.contacts)}</b></span><span>New <b>{fmt(x.newContacts)}</b></span><span>Domains <b>{fmt(x.domains)}</b></span><span>Account QBOs <b>{fmt(x.accountQbos)}</b></span></div><div className="coe-highlight-track"><i style={{width:(ratio(x.newContacts,x.contacts)??0)+'%'}}/></div></button>)}</div>{!ranked.length&&<p>No recorded account activity for this selection.</p>}
   <p className="coe-exec-muted">Research follows the recorded workbook owner. QBO achievement follows the current account-to-COE mapping, not the origin of a contact. A dash means no eligible assigned-account count.</p>
  </section>
  <section className="coe-exec-section coe-observations">
   <div className="coe-exec-heading"><div><span>05 / MANAGEMENT BRIEF</span><h2>What the data tells us</h2></div></div>
   <div className="coe-observation"><span>Research</span><p>{top?top.name+' recorded '+fmt(top.newContacts)+' new contacts, the highest recorded output in this selection.':'No researcher output is recorded for this selection.'}</p><button className="coe-exec-textlink" onClick={()=>onView('team')}>Team performance →</button></div>
   <div className="coe-observation"><span>Account focus</span><p>{topAccount?topAccount.name+' led new-contact production with '+fmt(topAccount.newContacts)+' new contacts.':'No verified account research recorded.'} {highQbo?highQbo.name+' recorded '+fmt(highQbo.accountQbos)+' assigned-account QBOs, the highest in this selection.':''}</p><button className="coe-exec-textlink" onClick={()=>onView('accounts')}>Account performance →</button></div>
   <div className="coe-observation"><span>Campaign focus</span><p>{leadingCampaign?leadingCampaign.client+' · '+leadingCampaign.campaign+' recorded '+fmt(leadingCampaign.newContacts)+' new contacts. Review campaign relevance and SDR follow-up separately.':'No recorded campaign activity.'}</p><button className="coe-exec-textlink" onClick={()=>onView('campaigns')}>Campaign intelligence →</button></div>
   <div className="coe-observation"><span>Data confidence</span><p>{fmt(data.accuracy.selectedWorkbooksWithVerifiedClient)} of {fmt(data.accuracy.selectedWorkbooks)} selected workbook records have verified client IDs. {p&&!accountComparable?'Historical account coverage is incomplete; account-coverage deltas are withheld. ':''}{data.sharing.recordedSdrShares===null?'SDR delivery tracking is unavailable; processed workbooks are not confirmed deliveries.':'Delivery figures reflect recorded shares only.'}</p><button className="coe-exec-textlink" onClick={()=>onView('operations')}>Quality and operations →</button></div>
  </section>
 </div>
}
