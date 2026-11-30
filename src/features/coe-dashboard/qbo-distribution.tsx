import {qboDistribution,sortRanking,type DistributionAccount,type Ranking} from './ranking'
const labels=['QBO achievement','Absolute change','Percentage change'] as const
const fmt=(v:number|null)=>v===null?'—':v.toLocaleString('en-IN')
const pct=(v:number|null)=>v===null?'—':v.toFixed(1)+'%'
const signed=(v:number|null,percent=false)=>v===null?'—':(v>0?'+':'')+(percent?v.toFixed(1)+'%':fmt(v))
export function QboDistribution({accounts,previous,sort,onSort,onOwner,onTeam}:{accounts:DistributionAccount[];previous?:DistributionAccount[];sort:Ranking;onSort:(s:Ranking)=>void;onOwner:(id:number)=>void;onTeam:()=>void}){
 const column=previous?sort.column:0
 const rank=sortRanking(qboDistribution(accounts,previous),r=>column===1?r.change:column===2?r.growth:r.current,sort.direction,r=>r.name)
 const max=Math.max(1,...rank.map(r=>r.current))
 const total=rank.reduce((n,r)=>n+r.current,0)
 return <section className="coe-exec-section coe-distribution">
  <div className="coe-exec-heading"><div><span>QBO ACHIEVEMENT / TEAM</span><h2>Account-attributed QBO distribution</h2></div><button className="coe-button" onClick={onTeam}>Team performance</button></div>
  <p>{fmt(total)} assigned-account QBOs across {fmt(rank.length)} current COE portfolio owners. Select a member to inspect their assigned portfolio.</p>
  <div className="coe-account-controls"><label>Rank by <select value={column} onChange={e=>onSort({column:Number(e.target.value),direction:'desc'})}>{labels.map((l,i)=><option key={l} value={i} disabled={i!==0&&!previous}>{l}</option>)}</select></label><button type="button" className="coe-button" aria-label="Toggle QBO ranking direction" onClick={()=>onSort({column,direction:sort.direction==='desc'?'asc':'desc'})}>{sort.direction==='desc'?'High to low ↓':'Low to high ↑'}</button></div>
  {rank.length>0?<div className="coe-dist-grid" role="group" aria-label="QBO achievement by assigned COE owner">{rank.map(r=><div key={r.id} className="coe-dist-row"><button type="button" className="coe-account-link" onClick={()=>onOwner(r.id)}>{r.name}</button><div className="coe-track" role="img" aria-label={r.name+': '+fmt(r.current)+' assigned-account QBOs'}><div className="coe-dist-fill" style={{width:100*r.current/max+'%'}}/></div><strong>{fmt(r.current)}</strong><span>{pct(r.share)} of selected QBOs</span>{previous&&<small>Previous {fmt(r.previous)} · {signed(r.change)} ({signed(r.growth,true)})</small>}</div>)}</div>:<p className="coe-note">No eligible COE account assignments in this selection.</p>}
  <p className="coe-exec-muted">Current Account → COE mapping only. Bar lengths represent selected-period QBO counts, even when ranked by change. Growth is unavailable for a zero or missing baseline.</p>
 </section>
}
