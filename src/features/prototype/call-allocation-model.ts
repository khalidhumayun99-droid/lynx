/** Call allocation V3: shared, deterministic calculations; no live writes or simulated performance. */
export type Calls=Record<string,number>
export type Cluster={id:number;name:string;override:number|null;incoming:number;outgoing:number}
export type Person={id:number;name:string;home:number;capacity:number;override:number|null;outsideAssigned:number;external:{clientId:number;name:string;calls:number}[]}
export type Account={id:number;name:string;cluster:number;target:number|null;alloc:Calls;version:number;editable:boolean}
export type Plan={ok:true;version:number;standard:number;role:'ATL'|'TL';clusters:Cluster[];people:Person[];accounts:Account[];canEdit:boolean;canSetDefault:boolean;warnings:string[];unassigned?:{id:number;name:string;atlId:number|null}[]}
export type Move={from:number|null;to:number;sdr:number;calls:number}
export type PerformanceFact={clientId:number|null;sdrId:number;booked:number;approved:number;nda:number;rfq:number;shows:number;noShows:number;calls:number|null}
export type Performance={ok:true;from:string;to:string;facts:PerformanceFact[];callNote:string}
export type Patch={expectedVersion:number;clients?:{clientId:number;atlId?:number;target:number|null;alloc:Calls}[];sdrCapacity?:Record<string,number|null>;atlCapacity?:Record<string,number|null>;standard?:number}
export const MAX_CALLS=1000000
export const HISTORY_MS=30*86400000
export const HISTORY_LIMIT=524288
export const sum=(values:Iterable<number>)=>{let n=0;for(const value of values)n+=value;return n}
export const total=(a:Account)=>sum(Object.values(a.alloc))
export const shortfall=(a:Account)=>a.target===null?0:Math.max(0,a.target-total(a))
export const surplus=(a:Account)=>a.target===null?0:Math.max(0,total(a)-a.target)
export const globalLoad=(p:Plan,sdr:number)=>sum(p.accounts.map(a=>a.alloc[String(sdr)]||0))+(p.people.find(x=>x.id===sdr)?.outsideAssigned||0)
export const clusterLocal=(p:Plan,c:Cluster)=>c.override??sum(p.people.filter(x=>x.home===c.id).map(x=>x.capacity))
export function effectiveCapacity(p:Plan,c:Cluster){return clusterLocal(p,c)+c.incoming-c.outgoing}
export const ratio=(n:number,d:number)=>d>0?Math.round(n/d*100):null
export function validCount(x:unknown):x is number{return typeof x==='number'&&Number.isSafeInteger(x)&&x>=0&&x<=MAX_CALLS}
export function validId(x:unknown):x is number{return typeof x==='number'&&Number.isSafeInteger(x)&&x>0}
export function validCalls(x:unknown):x is Calls{
 if(!x||typeof x!=='object'||Array.isArray(x))return false
 const e=Object.entries(x)
 return e.length<=500&&e.every(([id,n])=>/^[1-9]\d*$/.test(id)&&validId(Number(id))&&validCount(n)&&n>0)
}
export function retainedHistory<T extends {at:string}>(history:T[],entry:T,now:string){
 const cutoff=Date.parse(now)-HISTORY_MS
 const next=[...history.filter(e=>Number.isFinite(Date.parse(e.at))&&Date.parse(e.at)>=cutoff),entry]
 const encoded=JSON.stringify(next)
 if(new TextEncoder().encode(encoded).length>HISTORY_LIMIT)throw Error('30-day allocation history is at storage capacity. No data was overwritten.')
 return encoded
}
export function applyMoves(p:Plan,moves:Move[]){
 const accounts=p.accounts.map(a=>({...a,alloc:{...a.alloc}}))
 for(const m of moves){
  const src=m.from===null?undefined:accounts.find(a=>a.id===m.from),dest=accounts.find(a=>a.id===m.to),key=String(m.sdr)
  if(!dest?.editable||!validCount(m.calls)||m.calls===0||!p.people.some(x=>x.id===m.sdr)||m.from===m.to||m.from!==null&&(!src?.editable||(src.alloc[key]||0)<m.calls))throw Error('Invalid transfer')
  if(src){src.alloc[key]-=m.calls;if(src.alloc[key]===0)delete src.alloc[key]}
  const next=(dest.alloc[key]||0)+m.calls
  if(!validCount(next))throw Error('Allocation exceeds supported range')
  dest.alloc[key]=next
 }
 return accounts.filter(a=>p.accounts.some(b=>b.id===a.id&&JSON.stringify(b.alloc)!==JSON.stringify(a.alloc))).map(a=>({clientId:a.id,target:a.target,alloc:a.alloc}))
}
export function proposeBalance(p:Plan,selected:number|null,onlySdr?:number,onlyClient?:number):Move[]{
 const accounts=p.accounts.map(a=>({...a,alloc:{...a.alloc}})),moves:Move[]=[]
 const clusters=p.clusters.filter(c=>selected===null||c.id===selected)
 // First move surplus allocations within each cluster. Then use genuinely unused home SDR budget.
 for(const c of clusters){
  const aa=accounts.filter(a=>a.cluster===c.id&&a.editable)
  const gaps=aa.filter(a=>shortfall(a)>0&&(onlyClient===undefined||a.id===onlyClient)).sort((a,b)=>shortfall(b)-shortfall(a)||a.id-b.id)
  for(const dest of gaps){
   for(const src of aa.filter(a=>a.id!==dest.id&&surplus(a)>0).sort((a,b)=>surplus(b)-surplus(a)||a.id-b.id)){
    for(const sdr of Object.keys(src.alloc).map(Number).sort((a,b)=>Number(!!dest.alloc[String(b)])-Number(!!dest.alloc[String(a)])||a-b)){
     if(onlySdr!==undefined&&sdr!==onlySdr)continue
     const person=p.people.find(x=>x.id===sdr)
     if(!person||(p.role==='ATL'&&person.home!==c.id))continue
     const key=String(sdr),n=Math.min(shortfall(dest),surplus(src),src.alloc[key]||0)
     if(n<=0)continue
     moves.push({from:src.id,to:dest.id,sdr,calls:n});src.alloc[key]-=n;if(!src.alloc[key])delete src.alloc[key];dest.alloc[key]=(dest.alloc[key]||0)+n
    }
   }
  }
  let free=effectiveCapacity(p,c)-sum(aa.map(total))
  for(const dest of gaps)for(const person of p.people.filter(x=>x.home===c.id&&(onlySdr===undefined||x.id===onlySdr))){
   const key=String(person.id),available=person.capacity-person.outsideAssigned-sum(accounts.map(a=>a.alloc[key]||0))
   const n=Math.min(shortfall(dest),Math.max(0,free),Math.max(0,available))
   if(n<=0)continue
   moves.push({from:null,to:dest.id,sdr:person.id,calls:n});dest.alloc[key]=(dest.alloc[key]||0)+n;free-=n
  }
 }
 return moves
}
export function metrics(p:Plan,selected:number|null){
 const accounts=p.accounts.filter(a=>selected===null||a.cluster===selected)
 const clusters=p.clusters.filter(c=>selected===null||c.id===selected)
 const allocated=sum(accounts.map(total)),capacity=sum(clusters.map(c=>effectiveCapacity(p,c)))
 return {accounts,clusters,allocated,capacity,available:capacity-allocated,target:sum(accounts.map(a=>a.target??0)),unknownTargets:accounts.filter(a=>a.target===null).length,short:sum(accounts.map(shortfall)),extra:sum(accounts.map(surplus)),gaps:accounts.filter(a=>shortfall(a)>0).length}
}
export function performanceTotals(facts:PerformanceFact[]){
 const booked=sum(facts.map(f=>f.booked)),approved=sum(facts.map(f=>f.approved)),nda=sum(facts.map(f=>f.nda)),rfq=sum(facts.map(f=>f.rfq)),shows=sum(facts.map(f=>f.shows)),noShows=sum(facts.map(f=>f.noShows)),knownCalls=facts.filter(f=>f.calls!==null)
 return {booked,approved,nda,rfq,shows,noShows,showRate:ratio(shows,shows+noShows),calls:knownCalls.length?sum(knownCalls.map(f=>f.calls!)):null}
}
