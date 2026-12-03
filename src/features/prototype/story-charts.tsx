import {useState} from 'react'
import {ChevronLeft,ChevronRight} from 'lucide-react'
import type {RegisterRow} from './story-dense-register'
import {clientPerformance,periodPerformance,evidenceForGroup,qboMetrics,type ClientSummary,type Range} from './story-simple-model.ts'
import './story-charts.css'

type ChartItem={id:string;label:string;value:number|null;parts?:[number,number,number];target?:number|null}
const finite=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)&&v>=0?v:null
const format=(v:number|null)=>v===null?'Not recorded':v.toLocaleString('en-IN',{maximumFractionDigits:1})
export function productionItems(rows:RegisterRow[],label:string,value='total',partKeys=['meetings','ndas','rfqs']):ChartItem[]{
 return rows.map(r=>{
  const v=finite(r[value]),parts=partKeys.map(k=>finite(r[k]))
  return {id:r.id,label:String(r[label]??'Unresolved'),value:v,...(v!==null&&parts.every(p=>p!==null)&&parts.reduce<number>((n,p)=>n+(p??0),0)===v?{parts:parts as [number,number,number]}:{})}
 })
}
/** A plotted OG Story chart, independent of the G2 visual system.
 * Temporal values are chronological; unknown observations break the line.
 * Category comparisons share a fixed zero-based scale across chart pages. */
const shortLabel=(label:string,temporal:boolean)=>{
 if(!temporal)return label
 if(/^\d{4}-\d{2}-\d{2}$/.test(label))return label.slice(5)
 if(/^\d{4}-\d{2}-\d{2} — \d{4}-\d{2}-\d{2}$/.test(label)){
  const [a,b]=label.split(' — ')
  return a.slice(0,7)===b.slice(0,7)&&a.endsWith('-01')&&Number(b.slice(8))>=28?a.slice(0,7):a.slice(5)
 }
 return label
}
function axisMaximum(value:number){if(value<=1)return 1;const magnitude=10**Math.floor(Math.log10(value)),step=value/magnitude;return ([1,2,2.5,5,10].find(x=>x>=step)??10)*magnitude}
export function StoryChart({title,items,description,unavailable=false,onSelect,actionLabel='View details',ranked=false,temporal=false,unit='QBOs'}:{title:string;items:ChartItem[];description?:string;unavailable?:boolean;onSelect?:(id:string)=>void;actionLabel?:string;ranked?:boolean;temporal?:boolean;unit?:string}){
 const [page,setPage]=useState<number|null>(null),[focus,setFocus]=useState<string|null>(null)
 const sorted=ranked?[...items].sort((a,b)=>(b.value??-1)-(a.value??-1)||a.label.localeCompare(b.label)):items
 const size=temporal?31:6,pages=Math.max(1,Math.ceil(sorted.length/size)),current=Math.max(0,Math.min(page??(temporal?pages-1:0),pages-1))
 const visible=sorted.slice(current*size,current*size+size)
 const max=axisMaximum(Math.max(1,...sorted.map(r=>Math.max(r.value??0,r.target??0))))
 const split=!temporal&&visible.some(r=>r.parts&&r.value!==null&&r.value>0)
 const axis=[max,max/2,0],x=(i:number)=>(i+.5)/Math.max(1,visible.length)*1000,y=(v:number)=>(1-v/max)*100
 const line=visible.reduce((acc,r,i)=>r.value===null?acc:acc+((i===0||visible[i-1]?.value===null?' M ':' L ')+x(i)+' '+y(r.value)),'')
 const active=visible.find(r=>r.id===focus)
 const fullLabel=(r:ChartItem)=>r.label+': '+format(r.value)+' '+unit+(r.parts?' · '+r.parts[0]+' meetings, '+r.parts[1]+' NDA, '+r.parts[2]+' RFQ':'')+(r.target!==undefined?' · target '+format(r.target):'')
 return <section className="story-chart" aria-label={title}><div className="story-chart-head"><div><h3>{title}</h3>{description&&<p>{description}</p>}</div>{split&&<div className="story-chart-key" aria-label="Chart legend"><span><i data-series="meeting"/>Meeting</span><span><i data-series="nda"/>NDA</span><span><i data-series="rfq"/>RFQ</span></div>}</div>
 {unavailable?<p role="status">Source incomplete or unavailable. Narrow the period; no values inferred.</p>:!visible.length?<p role="status">No matching recorded production in this selection.</p>:<>
 <div className="story-graph" data-chart-type={temporal?'line':'column'}><span className="story-graph-unit">{unit}</span><div className="story-graph-layout"><div className="story-graph-yaxis" aria-hidden="true">{axis.map((v,i)=><span key={i} style={{top:(i*50)+'%'}}>{format(v)}</span>)}</div>
 <div className="story-graph-main"><div className="story-graph-stage" style={{gridTemplateColumns:'repeat('+visible.length+',minmax(0,1fr))'}}>
 <svg className="story-graph-lines" viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true"><path className="story-graph-gridlines" d="M0 0H1000 M0 50H1000 M0 100H1000"/>{temporal&&line&&<path data-plot-line className="story-graph-line" d={line}/>}</svg>
 {visible.map(r=>{
  const label=fullLabel(r),position=(r.value??0)/max*100
  const mark=temporal?<>{r.value!==null&&<span className="story-graph-point" data-plot-value={r.value} style={{bottom:position+'%'}}/>}</>:<>{r.value!==null&&r.value>0&&<span className="story-graph-column" data-plot-value={r.value} style={{height:position+'%'}}>{r.parts&&r.value>0?r.parts.map((n,j)=><i key={j} data-series={['meeting','nda','rfq'][j]} style={{height:(n/r.value!*100)+'%'}}/>):<i data-series="meeting" style={{height:'100%'}}/>}</span>}{r.value===0&&<span className="story-graph-zero" data-plot-value="0"/>}{r.target!==undefined&&r.target!==null&&<span className="story-graph-target" style={{bottom:(r.target/max*100)+'%'}}/>}<span className="story-graph-value" style={{bottom:'min(calc('+position+'% + 3px), calc(100% - 14px))'}}>{r.value===null?'—':format(r.value)}</span></>
  const props={className:'story-graph-hit',title:label,'aria-label':onSelect?actionLabel+' — '+label:label,onMouseEnter:()=>setFocus(r.id),onMouseLeave:()=>setFocus(null),onFocus:()=>setFocus(r.id),onBlur:()=>setFocus(null)}
  return onSelect?<button key={r.id} type="button" {...props} onClick={()=>onSelect(r.id)}>{mark}</button>:<div key={r.id} role="img" tabIndex={0} {...props}>{mark}</div>
 })}
 </div><div className={'story-graph-xaxis'+(temporal?' story-graph-time-axis':'')} style={{gridTemplateColumns:'repeat('+visible.length+',minmax(0,1fr))'}} aria-hidden="true">{visible.map((r,i)=><span key={r.id} title={r.label}>{!temporal||visible.length<=6||i===0||i===visible.length-1||i===Math.floor((visible.length-1)/2)?shortLabel(r.label,temporal):''}</span>)}</div></div></div></div>
 <div className="story-graph-caption"><span aria-live="polite">{active?fullLabel(active):temporal?'Chronological production · hover or focus a point for its value.':onSelect?'Select a column to inspect the recorded evidence.':'Values use the selected reporting scope.'}</span></div>
 {pages>1&&<div className="story-chart-page"><span>{current*size+1}–{Math.min((current+1)*size,items.length)} of {items.length}</span><button type="button" aria-label={'Previous '+title+' chart page'} disabled={current===0} onClick={()=>{setFocus(null);setPage(current-1)}}><ChevronLeft size={15}/></button><button type="button" aria-label={'Next '+title+' chart page'} disabled={current>=pages-1} onClick={()=>{setFocus(null);setPage(current+1)}}><ChevronRight size={15}/></button></div>}</>}
 </section>
}
export function StoryClientReport({rows,assigned,range,today,unavailable,scope}:{rows:RegisterRow[];assigned:ClientSummary[];range:Range;today:string;unavailable:boolean;scope:string}){
 const [selected,setSelected]=useState('')
 const clients=unavailable?[]:clientPerformance(rows,range,assigned)
 const id=clients.some(c=>c.id===selected)?selected:''
 const account=clients.find(c=>c.id===id)
 const earned=id?evidenceForGroup(rows,range,id,'client','daily'):rows
 const metrics=qboMetrics(earned,range,today,unavailable)
 const periods=unavailable?[]:periodPerformance(earned,range,'weekly',today)
 return <div className="story-client-report"><p className="ss-foot">{scope} · Achievement-date production; current assignments and recorded contributions are distinct. This is not a company-wide client total.</p><div className="story-chart-grid"><StoryChart title="Client contribution" description="Select a column to inspect a client's production." items={productionItems(clients,'client')} unavailable={unavailable} ranked onSelect={setSelected} actionLabel="Inspect client"/>
 <section className="story-chart-account"><div className="ss-period"><label>Client<select aria-label="Account Intelligence client" value={id} onChange={e=>setSelected(e.target.value)}><option value="">All in scope</option>{clients.map(c=><option key={c.id} value={c.id}>{c.client}</option>)}</select></label></div>{account&&<p className="ss-foot">{account.assignment} · Last qualifying QBO: {account.last||'Not recorded'}</p>}{metrics&&<div className="story-chart-account-metrics"><span><b>{metrics.total}</b> QBOs</span><span><b>{metrics.meetings}</b> Meetings</span><span><b>{metrics.ndas}</b> NDA</span><span><b>{metrics.rfqs}</b> RFQ</span></div>}<StoryChart key={id+'-'+range.from+'-'+range.to} title={account?'Selected client production':'Production over time'} description="Weekly totals in the selected period" items={productionItems(periods,'period').reverse()} temporal unavailable={unavailable}/></section></div></div>
}
