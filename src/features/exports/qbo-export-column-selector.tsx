import {useState} from 'react'
import {QBO_EXPORT_COLUMNS,QBO_EXPORT_GROUPS,ALL_QBO_COLUMNS,DEFAULT_QBO_COLUMNS,REQUIRED_QBO_COLUMNS,RESTRICTED_QBO_COLUMN_LABELS,resolveQboExportColumns,type QboExportColumnId} from './qbo-export-columns.ts'

type Props={
 value:readonly QboExportColumnId[]
 onChange:(columns:QboExportColumnId[])=>void
 disabled?:boolean
}

/** Controlled selector for the authenticated /Export page.
 * The backend must resolve the same selection; this component never authorizes records.
 */
export function QboExportColumnSelector({value,onChange,disabled=false}:Props){
 const [search,setSearch]=useState('')
 const [expanded,setExpanded]=useState(true)
 const selected=new Set(resolveQboExportColumns([...value]))
 const change=(ids:QboExportColumnId[])=>onChange(resolveQboExportColumns(ids))
 const toggle=(id:QboExportColumnId)=>{
  if(REQUIRED_QBO_COLUMNS.includes(id))return
  const next=new Set(selected)
  if(next.has(id))next.delete(id);else next.add(id)
  change([...next])
 }
 const toggleGroup=(group:typeof QBO_EXPORT_GROUPS[number])=>{
  const members=QBO_EXPORT_COLUMNS.filter(c=>c.group===group&&!c.required)
  const next=new Set(selected)
  const all=members.every(c=>next.has(c.id))
  for(const c of members){if(all)next.delete(c.id);else next.add(c.id)}
  change([...next])
 }
 const query=search.trim().toLowerCase()
 return <section className="card padded" aria-labelledby="qbo-column-title">
  <div className="section-head">
   <div><h2 id="qbo-column-title">Choose export columns</h2>
    <p>Choose exactly which business fields appear in your CSV. Your authorized records stay the same.</p></div>
   <button type="button" className="btn quiet" onClick={()=>setExpanded(!expanded)} aria-expanded={expanded}>{expanded?'Hide':'Show'} columns</button>
  </div>
  <p className="small text-muted" role="status">{selected.size} of {ALL_QBO_COLUMNS.length} available columns selected. Response ID is always included.</p>
  {expanded&&<fieldset disabled={disabled} className="mt16 space-y-4">
   <legend className="sr-only">Column selection</legend>
   <div className="flex flex-wrap gap-2">
    <button type="button" className="btn tiny-btn" onClick={()=>change([...DEFAULT_QBO_COLUMNS])}>Standard report</button>
    <button type="button" className="btn tiny-btn" onClick={()=>change([...ALL_QBO_COLUMNS])}>Select all available</button>
    <button type="button" className="btn tiny-btn" onClick={()=>change([...REQUIRED_QBO_COLUMNS])}>Clear optional columns</button>
   </div>
   <label className="block text-sm font-medium">Search columns
    <input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="e.g. approval, follow-up" className="mt-1 block w-full rounded-lg border border-slate-300 bg-transparent p-2"/>
   </label>
   {QBO_EXPORT_GROUPS.map(group=>{
    const groupColumns=QBO_EXPORT_COLUMNS.filter(c=>c.group===group)
    const visible=groupColumns.filter(c=>(c.label+' '+group).toLowerCase().includes(query))
    if(!visible.length)return null
    const count=groupColumns.filter(c=>selected.has(c.id)).length
    const optional=groupColumns.filter(c=>!c.required)
    return <div className="rounded-xl border border-slate-300 p-3" key={group}>
     <div className="flex items-center justify-between gap-2">
      <h3 className="text-sm font-semibold">{group} <span className="font-normal text-muted">({count}/{groupColumns.length})</span></h3>
      {optional.length>0&&<button type="button" className="btn quiet tiny-btn" onClick={()=>toggleGroup(group)}>{optional.every(c=>selected.has(c.id))?'Clear group':'Select group'}</button>}
     </div>
     <div className="mt-3 grid gap-2 sm:grid-cols-2">
      {visible.map(c=><label key={c.id} className="flex items-start gap-2 text-sm">
       <input type="checkbox" className="mt-1" checked={selected.has(c.id)} disabled={disabled||c.required} onChange={()=>toggle(c.id)}/>
       <span>{c.label}{c.required&&<small className="ml-1 text-muted">(required)</small>}</span>
      </label>)}
     </div>
    </div>
   })}
   {!QBO_EXPORT_COLUMNS.some(c=>(c.label+' '+c.group).toLowerCase().includes(query))&&<p>No matching columns.</p>}
   <p className="small text-muted">Restricted fields not offered: {RESTRICTED_QBO_COLUMN_LABELS.join(', ')}. They require a separate approved policy.</p>
  </fieldset>}
 </section>
}
