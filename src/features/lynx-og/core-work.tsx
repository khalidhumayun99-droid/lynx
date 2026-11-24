import {useId,type ReactNode} from 'react'
import {CheckCircle2,ChevronRight} from 'lucide-react'
import './core-work.css'

/** Native OG presentation components. All state, data and permissions remain
 * owned by the workspace which renders them. No fetching or mutation here. */
export function OgPageLead({eyebrow,title,description,actions,children}:{eyebrow:string;title:string;description:string;actions?:ReactNode;children?:ReactNode}){
 return <header className="og-core-lead"><div className="og-core-lead-copy"><p className="og-core-kicker">{eyebrow}</p><h1>{title}</h1><p className="og-core-description">{description}</p>{children}</div>{actions&&<div className="og-core-actions">{actions}</div>}</header>
}
export function OgSectionTitle({number,title,description,actions}:{number?:string;title:string;description?:string;actions?:ReactNode}){
 return <div className="og-core-section-title"><div className="og-core-section-copy">{number&&<span className="og-core-step-number" aria-hidden="true">{number}</span>}<div><h2>{title}</h2>{description&&<p>{description}</p>}</div></div>{actions&&<div className="og-core-actions">{actions}</div>}</div>
}
export function OgMetricStrip({children,label}:{children:ReactNode;label:string}){
 return <section className="og-core-metrics" aria-label={label}>{children}</section>
}
export function OgMetric({label,value,detail,icon}:{label:string;value:ReactNode;detail?:ReactNode;icon?:ReactNode}){
 return <div className="og-core-metric"><div className="og-core-metric-label"><span>{label}</span>{icon&&<span className="og-core-metric-icon" aria-hidden="true">{icon}</span>}</div><div className="og-core-value">{value}</div>{detail&&<div className="og-core-metric-foot">{detail}</div>}</div>
}
export function OgStepRail({label,steps}:{label:string;steps:{id:string;title:string;detail:string;complete?:boolean}[]}){
 const id=useId()
 return <nav className="og-core-step-rail" aria-labelledby={id}><p id={id} className="og-core-kicker">{label}</p><div className="og-core-steps">{steps.map((s,i)=><a key={s.id} href={'#'+s.id} className="og-core-step" onClick={e=>{const target=document.getElementById(s.id);if(!target)return;e.preventDefault();target.scrollIntoView({block:'start'});target.focus({preventScroll:true})}}><span className="og-core-step-number">{s.complete?<CheckCircle2 size={16}/>:String(i+1).padStart(2,'0')}</span><span className="og-core-step-copy"><strong>{s.title}</strong><small>{s.detail}</small></span><ChevronRight size={15} aria-hidden="true"/></a>)}</div></nav>
}
export function OgFocusLine({children,aside}:{children:ReactNode;aside?:ReactNode}){
 return <div className="og-core-focus"><span>{children}</span><span className="og-core-focus-line" aria-hidden="true"/>{aside&&<span className="og-core-focus-aside">{aside}</span>}</div>
}
export function OgToolbar({children,label}:{children:ReactNode;label:string}){
 return <section className="og-core-toolbar" aria-label={label}>{children}</section>
}
