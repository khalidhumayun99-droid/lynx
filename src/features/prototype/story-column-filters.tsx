import {Children,isValidElement,useEffect,useMemo,useRef,useState,type ReactNode,type MouseEvent,type CSSProperties} from 'react'
import {useLocation} from 'react-router-dom'
import {isStoryPath} from './story-paths.ts'
import {columnFilterOptions,emptyColumnFilter,filterTableRows,inferFilterKind,validColumnFilter,type ColumnFilter,type FilterColumn,type FilterOperator,type FilterValue} from './story-column-filter-model.ts'
import {registerSnapshotCsv,registerExportFilename} from './story-register-model.ts'
import './story-column-filters.css'

/** A Story-only opt-in for shared legacy components. Never stores values or changes access scope. */
export function useStoryFiltersEnabled(){return isStoryPath(useLocation().pathname)}
export function storyCellText(value:ReactNode):FilterValue{
 if(value==null||typeof value==='boolean')return null
 if(typeof value==='string'||typeof value==='number')return value
 if(isValidElement<{children?:ReactNode}>(value))return storyCellText(value.props.children)
 if(Array.isArray(value))return Children.toArray(value).map(storyCellText).filter(x=>x!=null&&x!=='').join(' ')
 return null
}
export const storyTextColumns=(headers:readonly string[]):FilterColumn[]=>headers.flatMap((label,i)=>!label.trim()||/^action(?:s)?$/i.test(label.trim())?[]:[{key:String(i),label}])
/** Client-side download only. Never requests records outside the caller's verified snapshot. */
export function downloadStoryCsv<T>(title:string,columns:readonly FilterColumn[],rows:readonly T[],get:(row:T,key:string)=>FilterValue,truncated=false){
 if(!columns.length||!rows.length)return
 const csv=registerSnapshotCsv(columns,rows,get)
 const blob=new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8;'})
 const url=URL.createObjectURL(blob),a=document.createElement('a')
 a.href=url;a.download=registerExportFilename(title,new Date().toISOString().slice(0,10),truncated);document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)
}
export function useStoryColumnFilters<T>(rows:readonly T[],columns:readonly FilterColumn[],get:(row:T,key:string)=>FilterValue,enabled=true){
 const [filters,setFilters]=useState<Record<string,ColumnFilter>>({}),[opened,setOpened]=useState<{key:string;anchor:DOMRect;trigger:HTMLButtonElement}|null>(null)
 // Filter only known columns and current authorized rows; never widen a server query.
 const active=useMemo(()=>Object.fromEntries(Object.entries(filters).filter(([key,f])=>columns.some(c=>c.key===key)&&validColumnFilter(f))),[columns,filters])
 const result=useMemo(()=>enabled?filterTableRows(rows,active,get):[...rows],[rows,active,get,enabled])
 const close=()=>{const trigger=opened?.trigger;setOpened(null);if(trigger?.isConnected)trigger.focus()}
 const clear=(key?:string)=>setFilters(old=>{if(!key)return {};const next={...old};delete next[key];return next})
 const column=enabled&&opened?columns.find(c=>c.key===opened.key):undefined
 const button=(key:string)=>{
  const c=columns.find(c=>c.key===key)
  if(!enabled||!c)return null
  return <button className="story-col-filter-trigger" type="button" title={'Filter '+c.label} aria-label={'Filter '+c.label} aria-haspopup="dialog" aria-pressed={!!active[key]} onClick={(e:MouseEvent<HTMLButtonElement>)=>{e.stopPropagation();setOpened({key,anchor:e.currentTarget.getBoundingClientRect(),trigger:e.currentTarget})}}><svg width="13" height="13" viewBox="0 0 24 24" fill={active[key]?'currentColor':'none'} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 5h18l-7 8v6l-4 2v-8z"/></svg></button>
 }
 const activeKeys=enabled?Object.keys(active):[]
 const controls=enabled?<>{activeKeys.length>0&&<div className="story-col-filter-summary" aria-label="Active column filters"><span>{result.length} of {rows.length} rows · {activeKeys.length} {activeKeys.length===1?'column':'columns'} filtered</span>{activeKeys.map(k=><button key={k} type="button" title={'Clear '+columns.find(c=>c.key===k)?.label+' filter'} onClick={()=>clear(k)}>{columns.find(c=>c.key===k)?.label} ×</button>)}<button className="story-col-filter-clear" type="button" onClick={()=>clear()}>Clear all column filters</button></div>}{column&&opened&&<FilterMenu key={column.key} column={column} values={rows.map(r=>get(r,column.key))} previous={active[column.key]} anchor={opened.anchor} onClose={close} onClear={()=>{clear(column.key);close()}} onApply={f=>{setFilters(old=>({...old,[column.key]:f}));close()}}/>}</>:null
 const exportButton=(title:string,truncated=false)=>enabled?<div className="story-table-export"><button type="button" disabled={!result.length||!columns.length} title={truncated?'Download matching returned rows; source coverage is incomplete':'Download all matching rows, not just this page'} onClick={()=>downloadStoryCsv(title,columns,result,get,truncated)}>Export CSV{truncated?' (partial)':''}</button></div>:null
 return {rows:result,button,controls,exportButton,revision:filters,activeCount:activeKeys.length}
}
const generalOps:readonly [FilterOperator,string][]=[['values','Select values'],['contains','Contains'],['equals','Equals'],['excludes','Does not contain'],['blank','Is blank'],['notBlank','Is not blank']]
function FilterMenu({column,values,previous,anchor,onClose,onApply,onClear}:{column:FilterColumn;values:FilterValue[];previous?:ColumnFilter;anchor:DOMRect;onClose:()=>void;onApply:(f:ColumnFilter)=>void;onClear:()=>void}){
 const kind=inferFilterKind(column,values)
 const [draft,setDraft]=useState<ColumnFilter>(()=>previous??emptyColumnFilter(kind)),[search,setSearch]=useState('')
 const ref=useRef<HTMLDialogElement>(null)
 useEffect(()=>{const el=ref.current;if(!el)return;el.showModal();const r=el.getBoundingClientRect();el.style.left=Math.max(8,Math.min(anchor.left,window.innerWidth-r.width-8))+'px';el.style.top=Math.max(8,Math.min(anchor.bottom+6,window.innerHeight-r.height-8))+'px';return()=>{if(el.open)el.close()}},[anchor])
 const options=columnFilterOptions(values),term=search.trim().toLowerCase(),matching=options.filter(x=>x.label.toLowerCase().includes(term)),shown=matching.slice(0,200)
 const selected=new Set(draft.values),allShown=shown.length>0&&shown.every(x=>selected.has(x.key))
 const setOperator=(operator:FilterOperator)=>setDraft(f=>({...f,operator,from:'',to:'',kind}))
 const setSelected=(keys:readonly string[],checked:boolean)=>setDraft(f=>{const next=new Set(f.values);for(const k of keys)if(checked)next.add(k);else next.delete(k);return {...f,values:[...next]}})
 const ops=kind==='text'?generalOps:[...generalOps,...([['atLeast',kind==='number'?'At least':'On / after'],['atMost',kind==='number'?'At most':'On / before'],['range','Between']] as const)]
 const comparison=['atLeast','atMost','range'].includes(draft.operator),inputType=comparison?kind==='date'?'date':kind==='time'?'time':kind==='number'?'number':'text':'text'
 const style={left:8,top:8} as CSSProperties
 return <dialog ref={ref} className="story-col-filter-menu" style={style} aria-label={'Filter '+column.label} onCancel={e=>{e.preventDefault();onClose()}} onClick={e=>{if(e.target===e.currentTarget){const b=e.currentTarget.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)onClose()}}}>
  <div className="story-col-filter-head"><strong>{column.label}</strong><button type="button" aria-label="Close column filter" onClick={onClose}>×</button></div>
  <label className="story-col-filter-field">Filter by<select aria-label="Filter condition" value={draft.operator} onChange={e=>setOperator(e.target.value as FilterOperator)}>{ops.map(([key,label])=><option value={key} key={key}>{label}</option>)}</select></label>
  {draft.operator==='values'?<><label className="story-col-filter-field">Search values<input autoFocus type="search" placeholder="Search values…" value={search} onChange={e=>setSearch(e.target.value)}/></label><label className="story-col-filter-choice story-col-filter-all"><input type="checkbox" checked={allShown} disabled={!shown.length} onChange={e=>setSelected(shown.map(x=>x.key),e.target.checked)}/><span>Select all shown</span><small>{draft.values.length} selected</small></label><div className="story-col-filter-values">{shown.map(x=><label className="story-col-filter-choice" key={x.key}><input type="checkbox" checked={selected.has(x.key)} onChange={e=>setSelected([x.key],e.target.checked)}/><span>{x.label}</span><small>{x.count}</small></label>)}{!shown.length&&<p>No matching values.</p>}</div>{matching.length>shown.length&&<small>Showing {shown.length} of {matching.length} distinct values. Search to narrow the list.</small>}</>:!['blank','notBlank'].includes(draft.operator)&&<><label className="story-col-filter-field">{draft.operator==='range'?'From':'Value'}<input type={inputType} step={inputType==='number'?'any':undefined} value={draft.from} onChange={e=>setDraft(f=>({...f,from:e.target.value}))}/></label>{draft.operator==='range'&&<label className="story-col-filter-field">To<input type={inputType} step={inputType==='number'?'any':undefined} value={draft.to} onChange={e=>setDraft(f=>({...f,to:e.target.value}))}/></label>}</>}
  <div className="story-col-filter-actions"><button type="button" onClick={onClear}>Clear filter</button><button type="button" onClick={onClose}>Cancel</button><button className="story-col-filter-apply" type="button" disabled={!validColumnFilter(draft)} onClick={()=>onApply(draft)}>Apply filter</button></div>
 </dialog>
}
