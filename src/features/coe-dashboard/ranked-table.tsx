import type {ReactNode} from 'react'
import {sortRanking,nextRanking,type RankValue,type Ranking} from './ranking'
type Cell=RankValue|{value:RankValue;content:ReactNode}
export const rankCell=(value:RankValue,content:ReactNode):Cell=>({value,content})
const raw=(v:Cell):RankValue=>v!==null&&typeof v==='object'?v.value:v
const display=(v:Cell):ReactNode=>v!==null&&typeof v==='object'?v.content:v==null?'—':typeof v==='number'?v.toLocaleString('en-IN'):v
export const percentCell=(n:number|null)=>rankCell(n,n===null?'—':n.toFixed(1)+'%')
export const changeCell=(n:number|null,percent=false)=>rankCell(n,n===null?'—':(n>0?'+':'')+(percent?n.toFixed(1)+'%':n.toLocaleString('en-IN')))
export function RankedTable({head,rows,sort,onSort,columns}:{head:string[];rows:Cell[][];sort:Ranking;onSort:(s:Ranking)=>void;columns?:readonly number[]}){
 const ordered=sortRanking(rows,r=>raw(r[sort.column]),sort.direction,r=>String(raw(r[0])??''))
 return <div className="coe-table-wrap"><table className="coe-table coe-ranked-table"><thead><tr>{head.map((h,i)=>{
  const sortable=columns?columns.includes(i):true,active=sortable&&sort.column===i
  return <th key={h} scope="col" aria-sort={active?(sort.direction==='asc'?'ascending':'descending'):undefined}>{sortable?<button type="button" className="coe-sort-heading" onClick={()=>onSort(nextRanking(sort,i))} aria-label={'Sort by '+h+(active?', currently '+(sort.direction==='asc'?'ascending':'descending'):'')}><span>{h}</span><span aria-hidden="true" className={active?'coe-sort-active':'coe-sort-idle'}>{active?(sort.direction==='asc'?'↑':'↓'):'↕'}</span></button>:h}</th>
 })}</tr></thead><tbody>{ordered.map((r,i)=><tr key={i}>{r.map((v,j)=><td key={j}>{display(v)}</td>)}</tr>)}</tbody></table>{!rows.length&&<p className="coe-note">No records for this selection.</p>}</div>
}
