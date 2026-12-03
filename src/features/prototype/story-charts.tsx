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
/** OG Story charts are independent of the G2 visual system. Keep all values,
 * including zeros and unknowns, accessible without painting a wide table. */
export function StoryChart({title,items,description,unavailable=false,onSelect,actionLabel='View details',ranked=false,temporal=false,unit='QBOs'}:{title:string;items:ChartItem[];description?:string;unavailable?:boolean;onSelect?:(id:string)=>void;actionLabel?:string;ranked?:boolean;temporal?:boolean;unit?:string}){
 const [page,setPage]=useState(0)
 const sorted=ranked?[...items].sort((a,b)=>(b.value??-1)-(a.value??-1)||a.label.localeCompare(b.label)):items
 const size=temporal?10:6,pages=Math.max(1,Math.ceil(sorted.length/size)),current=Math.min(page,pages-1)
 const visible=sorted.slice(current*size,current*size+size)
 const max=Math.max(1,...sorted.map(r=>Math.max(r.value??0,r.target??0)))
 const split=sorted.some(r=>r.parts&&r.value!==null&&r.value>0)
 return <section className="story-chart" aria-label={title}><div className="story-chart-head"><div><h3>{title}</h3>{description&&<p>{description}</p>}</div>{split&&<div className="story-chart-key" aria-label="Chart legend"><span><i data-series="meeting"/>Meeting</span><span><i data-series="nda"/>NDA</span><span><i data-series="rfq"/>RFQ</span></div>}</div>
 {unavailable?<p role="status">Source incomplete or unavailable. Narrow the period; no values inferred.</p>:!visible.length?<p role="status">No matching recorded production in this selection.</p>:<><div className={temporal?'story-chart-plot story-chart-temporal':'story-chart-plot'}>{visible.map(r=>{
  const graphic=<><span className="story-chart-label" title={r.label}>{r.label}</span><span className="story-chart-track" aria-hidden="true">{r.value!==null&&<span className="story-chart-fill" style={{width:(r.value/max*100)+'%',height:temporal?(r.value/max*100)+'%':undefined}}>{r.parts&&r.value>0?r.parts.map((n,i)=><i key={i} data-series={['meeting','nda','rfq'][i]} style={temporal?{width:'100%',height:(n/r.value!*100)+'%'}:{width:(n/r.value!*100)+'%'}}/>):<i data-series="meeting" style={{width:'100%',height:'100%'}}/>}</span>}{r.target!==null&&r.target!==undefined&&<i className="story-chart-target" style={{left:(r.target/max*100)+'%'}}/>}</span><b className="story-chart-number">{format(r.value)}{r.target!==undefined&&<small> / {format(r.target)}</small>}</b></>
  const label=r.label+': '+format(r.value)+' '+unit+(r.parts?' · '+r.parts[0]+' meetings, '+r.parts[1]+' NDA, '+r.parts[2]+' RFQ':'')+(r.target!==undefined?' · target '+format(r.target):'')
  return onSelect?<button key={r.id} type="button" className="story-chart-row" aria-label={actionLabel+' — '+label} title={label} onClick={()=>onSelect(r.id)}>{graphic}</button>:<div key={r.id} className="story-chart-row" aria-label={label} title={label}>{graphic}</div>
 })}</div>{pages>1&&<div className="story-chart-page"><span>{current*size+1}–{Math.min((current+1)*size,items.length)} of {items.length}</span><button type="button" aria-label={'Previous '+title+' chart page'} disabled={current===0} onClick={()=>setPage(current-1)}><ChevronLeft size={15}/></button><button type="button" aria-label={'Next '+title+' chart page'} disabled={current>=pages-1} onClick={()=>setPage(current+1)}><ChevronRight size={15}/></button></div>}</>}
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
 return <div className="story-client-report"><p className="ss-foot">{scope} · Achievement-date production; current assignments and recorded contributions are distinct. This is not a company-wide client total.</p><div className="story-chart-grid"><StoryChart title="Client contribution" description="Select a bar to inspect a client's production." items={productionItems(clients,'client')} unavailable={unavailable} ranked onSelect={setSelected} actionLabel="Inspect client"/>
 <section className="story-chart-account"><div className="ss-period"><label>Client<select aria-label="Account Intelligence client" value={id} onChange={e=>setSelected(e.target.value)}><option value="">All in scope</option>{clients.map(c=><option key={c.id} value={c.id}>{c.client}</option>)}</select></label></div>{account&&<p className="ss-foot">{account.assignment} · Last qualifying QBO: {account.last||'Not recorded'}</p>}{metrics&&<div className="story-chart-account-metrics"><span><b>{metrics.total}</b> QBOs</span><span><b>{metrics.meetings}</b> Meetings</span><span><b>{metrics.ndas}</b> NDA</span><span><b>{metrics.rfqs}</b> RFQ</span></div>}<StoryChart key={id+'-'+range.from+'-'+range.to} title={account?'Selected client production':'Production over time'} description="Weekly totals in the selected period" items={productionItems(periods,'period').reverse()} unavailable={unavailable}/></section></div></div>
}
