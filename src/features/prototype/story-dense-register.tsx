import {useEffect,useMemo,useState,type ReactNode} from 'react'
import {ArrowDownUp,Columns3,Search} from 'lucide-react'
import './story-workbench.css'
export type RegisterRow={id:string;[key:string]:string|number|null}
export type Column={key:string;label:string}
type Props={title:string;description?:string;rows:RegisterRow[];columns:Column[];filterKey?:string;action?:(r:RegisterRow)=>ReactNode;truncated?:boolean}
export function DenseRegister({title,description,rows,columns,filterKey,action,truncated=false}:Props){
 const [search,setSearch]=useState(''),[filter,setFilter]=useState('all'),[size,setSize]=useState(25),[page,setPage]=useState(0),[sort,setSort]=useState<{key:string;direction:1|-1}|null>(null),[hidden,setHidden]=useState<string[]>([]),[columnsOpen,setColumnsOpen]=useState(false)
 const visible=columns.filter(c=>!hidden.includes(c.key))
 const options=useMemo(()=>filterKey?[...new Set(rows.map(r=>String(r[filterKey]??'Not recorded')))].sort():[],[rows,filterKey])
 const result=useMemo(()=>{const term=search.trim().toLowerCase(),list=rows.filter(r=>(!filterKey||filter==='all'||String(r[filterKey]??'Not recorded')===filter)&&(!term||Object.values(r).some(x=>String(x??'').toLowerCase().includes(term))))
  return sort?[...list].sort((a,b)=>String(a[sort.key]??'').localeCompare(String(b[sort.key]??''),undefined,{numeric:true,sensitivity:'base'})*sort.direction||a.id.localeCompare(b.id,undefined,{numeric:true})):list
 },[rows,search,filter,filterKey,sort])
 const pages=Math.max(1,Math.ceil(result.length/size)),current=Math.min(page,pages-1),start=current*size
 useEffect(()=>setPage(0),[search,filter,size,sort,rows.length])
 const chooseSort=(key:string)=>setSort(s=>({key,direction:s?.key===key&&s.direction===1?-1:1}))
 return <section className="swb-register" aria-label={title}><div className="swb-register-head"><div><span className="p2-eyebrow">Operational register</span><h2>{title}</h2>{description&&<p>{description}</p>}</div><span className="swb-count">{result.length} records</span></div>
 <div className="swb-toolbar"><label className="swb-search"><Search size={15}/><input aria-label={'Search '+title} placeholder="Search all columns…" value={search} onChange={e=>setSearch(e.target.value)}/></label>{filterKey&&<label>Filter<select aria-label={'Filter '+title} value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All statuses / types</option>{options.map(v=><option key={v}>{v}</option>)}</select></label>}<label>Rows<select aria-label={'Rows per page — '+title} value={size} onChange={e=>setSize(Number(e.target.value))}>{[12,25,50,100,200].map(n=><option key={n} value={n}>{n}</option>)}</select></label><button type="button" onClick={()=>setColumnsOpen(v=>!v)} aria-expanded={columnsOpen}><Columns3 size={15}/> Columns</button></div>
 {columnsOpen&&<div className="swb-column-picker">{columns.map((c,i)=><label key={c.key}><input type="checkbox" checked={!hidden.includes(c.key)} disabled={i===0} onChange={e=>setHidden(v=>e.target.checked?v.filter(x=>x!==c.key):[...v,c.key])}/>{c.label}</label>)}<button onClick={()=>setHidden([])}>Show all</button></div>}
 {truncated&&<p className="swb-warning" role="status">Source coverage is truncated. Narrow the date range; counts represent returned records only.</p>}
 <div className="swb-scroll"><table className="swb-table"><thead><tr>{visible.map(c=><th key={c.key} scope="col" aria-sort={sort?.key===c.key?(sort.direction===1?'ascending':'descending'):'none'}><button type="button" onClick={()=>chooseSort(c.key)}>{c.label}<ArrowDownUp size={12}/></button></th>)}{action&&<th scope="col" className="swb-action">Action</th>}</tr></thead><tbody>{result.slice(start,start+size).map(r=><tr key={r.id}>{visible.map(c=><td key={c.key}>{r[c.key]??'—'}</td>)}{action&&<td className="swb-action">{action(r)}</td>}</tr>)}</tbody></table>{!result.length&&<div className="swb-empty">No matching recorded rows.</div>}</div><div className="swb-pagination"><span>{result.length?start+1:0}–{Math.min(start+size,result.length)} of {result.length} · {size} per page</span><div><button type="button" disabled={!current} onClick={()=>setPage(current-1)}>Previous</button><span>{current+1} / {pages}</span><button type="button" disabled={current>=pages-1} onClick={()=>setPage(current+1)}>Next</button></div></div></section>
}
