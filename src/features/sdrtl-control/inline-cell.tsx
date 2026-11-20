import {useEffect,useState} from 'react'
import {Check,ChevronDown,ChevronLeft,ChevronRight,Columns3,RotateCcw} from 'lucide-react'

export type CellKind='sdr'|'client'|'identity'
export type GridCellValue=string|number|null
type Option={value:string;label:string}
const common='w-full min-w-[90px] rounded border border-indigo-300 bg-white px-2 py-1.5 text-xs outline-none focus:ring-2 focus:ring-indigo-200'

export function InlineCell({kind,id,column,value,version,canEdit,onSaved,options,format='text',placeholder='Not set'}:{
 kind:CellKind;id:number;column:string;value:GridCellValue;version:number|null;
 canEdit:boolean;onSaved:()=>Promise<void>;options?:Option[];
 format?:'text'|'number'|'date'|'textarea';placeholder?:string
}){
 const [editing,setEditing]=useState(false)
 const [draft,setDraft]=useState(value===null?'':String(value))
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState('')
 const [saved,setSaved]=useState(false)
 useEffect(()=>{if(!editing)setDraft(value===null?'':String(value))},[value,editing])
 const output=options?.find(x=>x.value===String(value??''))?.label||
  (value===null||value===''?placeholder:String(value))
 const commit=async(next:string)=>{
  if(busy)return
  if(next===(value===null?'':String(value))){setEditing(false);setError('');return}
  let parsed:GridCellValue=next.trim()===''?null:next.trim()
  if(column==='account_capacity'){
   if(!/^\d+$/.test(next)||Number(next)>100){setError('Enter a whole number from 0 to 100');return}
   parsed=Number(next)
  }
  if(column==='outreach_mode'&&parsed===null)parsed='UNSPECIFIED'
  if(kind==='identity'&&column==='joining_date'&&parsed===null){
   // Explicitly clearing an unknown historical date is supported and audited.
  }
  setBusy(true);setError('')
  try{
   const request=kind==='identity'?
    {kind,subjectId:id,column,value:parsed,expectedValue:value}:
    {kind,subjectId:id,column,value:parsed,expectedVersion:version??0}
   const res=await fetch('/api/lynx-auth/sdrtl/cell',{method:'POST',
    credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},
    body:JSON.stringify(request)})
   const data=await res.json() as {ok:boolean;error?:string}
   if(!res.ok||!data.ok)throw Error(data.error||'Cell update rejected')
   setEditing(false);setSaved(true);await onSaved()
  }catch(e){setError(e instanceof Error?e.message:'Unable to save cell')}
  finally{setBusy(false)}
 }
 if(!canEdit)return <span className="text-slate-600" title="Read-only derived or authoritative field">{output}</span>
 if(!editing)return <button type="button" title={'Edit '+column.replaceAll('_',' ')} onClick={()=>{setEditing(true);setSaved(false)}}
  className="min-w-[66px] max-w-[240px] rounded px-1.5 py-1 text-left text-xs text-indigo-700 hover:bg-indigo-50 focus:outline-none focus:ring-2 focus:ring-indigo-300">
  <span className="break-words">{output}</span>{saved&&<Check className="ml-1 inline size-3 text-emerald-700"/>}</button>
 return <div className="min-w-[140px] space-y-1" onClick={e=>e.stopPropagation()}>
  {options?<select autoFocus className={common} value={draft}
   disabled={busy} onChange={e=>{setDraft(e.target.value);void commit(e.target.value)}}>
   {[{value:'',label:'Not set'},...options].map(o=><option key={o.value} value={o.value}>{o.label}</option>)}
  </select>:
  format==='textarea'?<textarea autoFocus rows={3} maxLength={2000} className={common+' min-w-[210px]'}
   disabled={busy} value={draft} onChange={e=>setDraft(e.target.value)}
   onBlur={()=>void commit(draft)} onKeyDown={e=>{if(e.key==='Escape'){setEditing(false);setError('')}if(e.key==='Enter'&&e.ctrlKey)void commit(draft)}}/>:
  <input autoFocus className={common} type={format==='number'?'number':format==='date'?'date':'text'}
   min={format==='number'?0:undefined} max={format==='number'?100:undefined}
   disabled={busy} value={draft} onChange={e=>setDraft(e.target.value)}
   onBlur={()=>void commit(draft)} onKeyDown={e=>{if(e.key==='Enter')void commit(draft);if(e.key==='Escape'){setEditing(false);setError('')}}}/>}
  {busy&&<small role="status" className="text-[10px] text-slate-500">Saving…</small>}
  {error&&<small role="alert" className="block max-w-[220px] text-[10px] text-red-700">{error}
   <button type="button" onClick={()=>void commit(draft)} className="ml-1 underline">Retry</button></small>}
 </div>
}
export type ColumnsPreference={columns:string[];sort:{field?:string;direction?:'asc'|'desc';widths?:Record<string,number>};groupBy:string|null;version:number}
export const riskOptions=[{value:'HIGH',label:'High'},{value:'MEDIUM',label:'Medium'},{value:'LOW',label:'Low'}]
export const priorityOptions=[{value:'CRITICAL',label:'Critical'},{value:'HIGH',label:'High'},
 {value:'NORMAL',label:'Normal'},{value:'LOW',label:'Low'}]
export const outreachOptions=[{value:'EMAIL_ONLY',label:'Email Only'},
 {value:'CALLS_AND_EMAIL',label:'Calls & Email'},{value:'UNSPECIFIED',label:'Unspecified'}]
export function ColumnsMenu({available,visible,onChange,widths,onResize}:{available:{id:string;label:string;locked?:boolean}[];
 visible:string[];onChange:(columns:string[])=>void;widths?:Record<string,number>;
 onResize?:(column:string,delta:number)=>void}){
 const [open,setOpen]=useState(false)
 const shift=(id:string,direction:number)=>{
  const copy=[...visible],at=copy.indexOf(id),other=at+direction
  if(at<0||other<0||other>=copy.length)return
  ;[copy[at],copy[other]]=[copy[other],copy[at]]
  onChange(copy)
 }
 return <div className="relative">
  <button type="button" onClick={()=>setOpen(x=>!x)} aria-expanded={open}
   className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold">
   <Columns3 className="size-4"/>Columns <ChevronDown className="size-3"/></button>
  {open&&<div className="absolute right-0 top-full z-30 mt-1 w-72 rounded-xl border border-slate-200 bg-white p-3 shadow-xl">
   <p className="mb-2 text-xs font-bold">Show and order columns</p>
   {available.map(col=><div key={col.id} className="flex items-center justify-between gap-2 py-1">
    <label className="flex min-w-0 items-center gap-2 text-xs">
     <input type="checkbox" checked={visible.includes(col.id)} disabled={col.locked}
      onChange={e=>onChange(e.target.checked?[...visible,col.id]:visible.filter(x=>x!==col.id))}/>
     {col.label}</label>
    {visible.includes(col.id)&&<div className="flex items-center gap-1">
     {onResize&&<><button aria-label={'Narrow '+col.label} type="button" onClick={()=>onResize(col.id,-24)} className="rounded border px-1">−</button>
      <span className="text-[9px] text-slate-500">{widths?.[col.id]||144}px</span>
      <button aria-label={'Widen '+col.label} type="button" onClick={()=>onResize(col.id,24)} className="rounded border px-1">+</button></>}
     <button aria-label={'Move '+col.label+' left'} type="button" onClick={()=>shift(col.id,-1)}><ChevronLeft className="size-3"/></button>
     <button aria-label={'Move '+col.label+' right'} type="button" onClick={()=>shift(col.id,1)}><ChevronRight className="size-3"/></button>
    </div>}
   </div>)}
   <div className="mt-2 flex items-center justify-between border-t pt-2">
    <button type="button" className="inline-flex items-center gap-1 text-xs text-slate-500" onClick={()=>onChange(available.filter(x=>x.locked||!x.locked).map(x=>x.id))}><RotateCcw className="size-3"/>Show all</button>
    <button type="button" onClick={()=>setOpen(false)} className="rounded bg-indigo-600 px-3 py-1 text-xs font-bold text-white">Done</button>
   </div>
  </div>}
 </div>
}
