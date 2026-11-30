/** Numeric ranking operates on raw values, never rendered strings. */
export type RankValue=number|string|null|undefined
export type SortDirection='asc'|'desc'
export type Ranking={column:number;direction:SortDirection}
export const descending=(column:number):Ranking=>({column,direction:'desc'})
export const nextRanking=(current:Ranking,column:number):Ranking=>({column,direction:current.column===column&&current.direction==='desc'?'asc':'desc'})
const absent=(v:RankValue)=>v==null||(typeof v==='number'&&!Number.isFinite(v))
export function sortRanking<T>(rows:readonly T[],value:(row:T)=>RankValue,direction:SortDirection,tie:(row:T)=>string=()=> ''):T[]{
 return rows.map((row,index)=>({row,index,value:value(row)})).sort((a,b)=>{
  const am=absent(a.value),bm=absent(b.value)
  if(am!==bm)return am?1:-1 // unavailable always last, even ascending
  let n=0
  if(!am&&!bm)n=typeof a.value==='number'&&typeof b.value==='number'?a.value-b.value:String(a.value).localeCompare(String(b.value),undefined,{numeric:true,sensitivity:'base'})
  return (direction==='asc'?n:-n)||tie(a.row).localeCompare(tie(b.row))||a.index-b.index
 }).map(x=>x.row)
}
export type DistributionAccount={id:number;accountOwnerId:number;accountOwnerName:string;accountQbos:number}
export type DistributionRow={id:number;name:string;current:number;previous:number|null;change:number|null;growth:number|null;share:number|null}
export function qboDistribution(current:readonly DistributionAccount[],previous?:readonly DistributionAccount[]):DistributionRow[]{
 // The API supplies only verified, currently assigned accounts. No contact,
 // researcher, campaign, or company-wide QBO count is used for this chart.
 const group=(list:readonly DistributionAccount[])=>{
  const result=new Map<number,{name:string;count:number}>()
  for(const a of list){const v=result.get(a.accountOwnerId);if(v)v.count+=a.accountQbos;else result.set(a.accountOwnerId,{name:a.accountOwnerName,count:a.accountQbos})}
  return result
 }
 const now=group(current),prior=previous?group(previous):null,total=[...now.values()].reduce((n,x)=>n+x.count,0)
 return [...now].map(([id,v])=>{
  const p=prior?.get(id)?.count??null
  return{id,name:v.name,current:v.count,previous:p,change:p===null?null:v.count-p,growth:p===null||p===0?null:100*(v.count-p)/p,share:total===0?null:100*v.count/total}
 })
}
