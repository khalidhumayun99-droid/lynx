import {useCallback,useEffect,useMemo,useRef,useState} from 'react'
import {applyDailyPatch,dailyCalls,dailyRowKey,type DailyPlan,type DailyPatch,type LeaveChange,type OverrideChange} from './call-allocation-daily-model.ts'
import {validCount} from './call-allocation-model.ts'

const blank=(version:number):DailyPatch=>({expectedVersion:version,leaves:[],allocations:[]})
const hasChanges=(p:DailyPatch)=>p.leaves.length>0||p.allocations.length>0
class DailyError extends Error{constructor(message:string,readonly status:number,readonly retryAfter:number){super(message)}}
async function request<T>(path:string,body?:DailyPatch,signal?:AbortSignal):Promise<T>{
 const r=await fetch(path,{credentials:'same-origin',cache:'no-store',signal,...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})})
 const raw:unknown=await r.json().catch(()=>null)
 const b=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw as Record<string,unknown>:{}
 if(!r.ok||b.ok!==true)throw new DailyError(typeof b.error==='string'?b.error:'Daily allocation unavailable',r.status,r.status===429?Math.min(300,Math.max(1,Number(r.headers.get('Retry-After'))||60)):0)
 return b as unknown as T
}
function checked(plan:DailyPlan):DailyPlan{
 if(plan?.ok!==true||!Number.isSafeInteger(plan.version)||!Array.isArray(plan.days)||plan.days.length!==3||!Array.isArray(plan.rows)||!Array.isArray(plan.people)||!Array.isArray(plan.clients))throw Error('Daily plan confirmation unavailable')
 return plan
}
/** Same saved daily plan for management and SDR. All date/employee filters
 * and edits are local; only explicit refresh/save performs a request. */
export function DailyAllocationView({ownerManager,readOnly=false,onPendingChange,revision=0}:{ownerManager?:number;readOnly?:boolean;onPendingChange?:(pending:boolean)=>void;revision?:number}){
 const path='/api/lynx-call-allocation?'+new URLSearchParams({view:'daily',...(ownerManager===undefined?{}:{ownerManage:'1',manager:String(ownerManager)})})
 const [base,setBase]=useState<DailyPlan|null>(null),[patch,setPatch]=useState<DailyPatch>(()=>blank(0)),[day,setDay]=useState(''),[employee,setEmployee]=useState(''),[client,setClient]=useState('')
 const [newClient,setNewClient]=useState(''),[newPerson,setNewPerson]=useState(''),[newCalls,setNewCalls]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[loading,setLoading]=useState(true),[reload,setReload]=useState(0),[conflict,setConflict]=useState(false),[uncertain,setUncertain]=useState(false),[retryUntil,setRetryUntil]=useState(0)
 const lock=useRef(false),alive=useRef(true)
 const draft=useMemo(()=>base?applyDailyPatch(base,patch):null,[base,patch])
 const dirty=hasChanges(patch),pending=dirty||busy||uncertain,editable=!!base?.canEdit&&!readOnly
 const blocked=busy||conflict||uncertain||!editable
 useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[])
 useEffect(()=>{onPendingChange?.(pending);return()=>onPendingChange?.(false)},[pending,onPendingChange])
 useEffect(()=>{if(!pending)return;const before=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue=''};window.addEventListener('beforeunload',before);return()=>window.removeEventListener('beforeunload',before)},[pending])
 useEffect(()=>{if(!retryUntil)return;const t=setTimeout(()=>setRetryUntil(0),Math.max(0,retryUntil-Date.now()));return()=>clearTimeout(t)},[retryUntil])
 const install=useCallback((p:DailyPlan)=>{setBase(p);setPatch(blank(p.version));setConflict(false);setUncertain(false);setDay(d=>p.days.includes(d)?d:p.today);setEmployee(e=>e&&p.people.some(x=>String(x.id)===e)?e:readOnly?String(p.viewerId):'');setClient(c=>p.clients.some(x=>String(x.id)===c)?c:'')},[readOnly])
 useEffect(()=>{const ctrl=new AbortController();setLoading(true);setError('');setNotice('');setBase(null);setPatch(blank(0));request<DailyPlan>(path,undefined,ctrl.signal).then(p=>{if(!ctrl.signal.aborted)install(checked(p))}).catch(e=>{if(!ctrl.signal.aborted)setError(e instanceof Error?e.message:'Allocation unavailable')}).finally(()=>{if(!ctrl.signal.aborted)setLoading(false)});return()=>ctrl.abort()},[path,reload,revision,install])
 const stageLeave=(x:LeaveChange)=>{if(blocked||!base)return;setPatch(p=>{const leaves=p.leaves.filter(y=>y.sdrId!==x.sdrId||y.date!==x.date);if((base.people.find(y=>y.id===x.sdrId)?.leave[x.date]??false)!==x.onLeave)leaves.push(x);return {...p,leaves}});setNotice('')}
 const stageCalls=(x:OverrideChange)=>{if(blocked||!base||x.calls!==null&&!validCount(x.calls))return;setPatch(p=>{const allocations=p.allocations.filter(y=>y.clientId!==x.clientId||y.sdrId!==x.sdrId||y.date!==x.date);const previous=base.rows.find(r=>r.clientId===x.clientId&&r.sdrId===x.sdrId)?.overrides[x.date]??null;if(previous!==x.calls)allocations.push(x);return {...p,allocations}});setNotice('')}
 const refresh=()=>{if(lock.current)return;if(pending&&!window.confirm('Discard unsaved daily changes and load the latest plan?'))return;setReload(n=>n+1)}
 const discard=()=>{if(lock.current||!base)return;if(conflict||uncertain){refresh();return}if(dirty&&!window.confirm('Discard unsaved daily changes?'))return;setPatch(blank(base.version));setError('');setNotice('Draft discarded')}
 const save=async()=>{
  if(!base||!editable||lock.current||!dirty||conflict||retryUntil>Date.now())return
  lock.current=true;setBusy(true);setError('');setNotice('')
  try{const r=await request<{ok:true;version:number;plan:DailyPlan;already?:boolean}>(path,patch);const p=checked(r.plan);if(p.version!==r.version||p.version<base.version||p.version>base.version+1)throw Error('Daily save not confirmed')
   if(alive.current){install(p);setNotice(r.already?'Previous daily save confirmed':'Daily changes saved')}
  }catch(e){if(alive.current){setError(e instanceof Error?e.message:'Daily save unavailable');const status=e instanceof DailyError?e.status:0;if(status===429)setRetryUntil(Date.now()+(e instanceof DailyError?e.retryAfter:60)*1000);else if(status===409){setConflict(true);setUncertain(false)}else if(status===401||status===403){setBase(null);setPatch(blank(0));setUncertain(false)}else if(status===0||status>=500)setUncertain(true)}}finally{lock.current=false;if(alive.current)setBusy(false)}
 }
 if(!draft||!base)return <section className="ss-section" aria-label="Call allocation"><h2>{readOnly?'Call Allocation':'Availability & Leave'}</h2><p role={error?'alert':'status'}>{error||'Loading verified daily allocations…'}</p>{!loading&&<button type="button" onClick={refresh}>Retry</button>}</section>
 const rows=draft.rows.filter(r=>(!employee||String(r.sdrId)===employee)&&(!client||String(r.clientId)===client)&&(r.standardCalls>0||Object.hasOwn(r.overrides,day)))
 const person=draft.people.find(p=>String(p.id)===employee)
 const name=(id:number)=>draft.people.find(p=>p.id===id)?.name??'Employee #'+id
 const clientName=(id:number)=>draft.clients.find(c=>c.id===id)?.name??'Client #'+id
 const addValid=!!newClient&&!!newPerson&&newCalls.trim()!==''&&validCount(Number(newCalls))
 return <section className="ss-section" aria-label={readOnly?'Call allocation':'Daily allocation editor'}>
  <div className="ss-split"><div><span className="ss-kicker">Operational plan</span><h2>{readOnly?'Call Allocation':'Availability & Leave'}</h2><p>Three-day rolling plan · Central Time. Regular allocations are unchanged by daily edits.</p></div><div className="ss-period">{editable&&<><span role="status">{busy?'Saving…':conflict?'Plan changed — draft retained':uncertain?'Save unconfirmed':retryUntil?'Rate limited — draft retained':dirty?'Unsaved changes':notice||'Saved plan'}</span><button type="button" disabled={busy||!dirty} onClick={discard}>Discard</button><button type="button" className="ss-primary" disabled={busy||!dirty||conflict||!!retryUntil} onClick={()=>void save()}>{uncertain?'Verify / retry save':'Save Changes'}</button></>}<button type="button" disabled={busy} onClick={refresh}>{pending?'Discard & refresh':'Refresh'}</button></div></div>
  {error&&<p className="ss-error" role="alert">{error}</p>}
  <div className="ss-period"><label>Allocation date <select aria-label="Allocation date" value={day} onChange={e=>setDay(e.target.value)}>{draft.days.map(d=><option key={d} value={d}>{d}{d===draft.today?' · Today':''}</option>)}</select></label><label>Employee <select aria-label="Allocation employee" value={employee} onChange={e=>setEmployee(e.target.value)}><option value="">All Team</option>{draft.people.map(p=><option key={p.id} value={p.id}>{p.name}{p.id===draft.viewerId?' (Me)':''}</option>)}</select></label><label>Client <select aria-label="Allocation client" value={client} onChange={e=>setClient(e.target.value)}><option value="">All clients</option>{draft.clients.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label></div>
  {editable&&<><h3>Mark employee leave</h3><p className="ss-foot">Select one or more dates. Leave flags do not transfer calls automatically; edit temporary allocations below. Cancelling leave does not remove a previously saved override.</p><div style={{overflowX:'auto'}}><table className="w-full text-sm"><thead><tr><th className="text-left p-2">Employee</th>{draft.days.map(d=><th className="p-2" key={d}>{d}</th>)}</tr></thead><tbody>{draft.people.filter(p=>!employee||String(p.id)===employee).map(p=><tr key={p.id} className="border-t border-border"><td className="p-2">{p.name}</td>{draft.days.map(d=><td className="p-2 text-center" key={d}><label><input type="checkbox" aria-label={'Leave '+p.name+' '+d} checked={!!p.leave[d]} disabled={blocked} onChange={e=>stageLeave({sdrId:p.id,date:d,onLeave:e.target.checked})}/> {p.leave[d]?'On leave':'Available'}</label></td>)}</tr>)}</tbody></table></div></>}
  {!editable&&person&&<p role="status">{person.name} · {person.leave[day]?'On leave':'Available'} · {day}</p>}
  <h3>{readOnly?'Assigned clients':'Temporary allocations'}</h3>
  <div style={{overflowX:'auto'}}><table className="w-full text-sm" aria-label="Daily allocated calls"><thead><tr>{['Client','Employee','Availability','Standard calls','Allocated calls',...(editable?['Action']:[])].map(h=><th key={h} className="p-2 text-left">{h}</th>)}</tr></thead><tbody>{rows.map(r=><tr className="border-t border-border" key={dailyRowKey(r.clientId,r.sdrId)}><td className="p-2">{clientName(r.clientId)}</td><td className="p-2">{name(r.sdrId)}</td><td className="p-2">{draft.people.find(p=>p.id===r.sdrId)?.leave[day]?'On leave':'Available'}</td><td className="p-2">{r.standardCalls}</td><td className="p-2">{editable&&r.editable?<input className="ca-field" style={{width:'100px'}} type="number" min={0} max={1000000} aria-label={'Daily calls '+clientName(r.clientId)+' '+name(r.sdrId)} disabled={blocked} value={dailyCalls(r,day)} onChange={e=>{if(e.target.value!==''&&validCount(Number(e.target.value)))stageCalls({clientId:r.clientId,sdrId:r.sdrId,date:day,calls:Number(e.target.value)})}}/>:dailyCalls(r,day)}{Object.hasOwn(r.overrides,day)&&<small className="block text-muted-foreground">Temporary</small>}</td>{editable&&<td className="p-2">{r.editable?<button type="button" disabled={blocked||!Object.hasOwn(r.overrides,day)} onClick={()=>stageCalls({clientId:r.clientId,sdrId:r.sdrId,date:day,calls:null})}>Use standard</button>:<small>TL scope required</small>}</td>}</tr>)}</tbody></table></div>
  {!rows.length&&<p className="ss-foot">No assigned calls for this selection.</p>}
  {editable&&<div className="space-y-2 rounded-xl border border-border p-3"><h3>Add temporary client assignment</h3><div className="ss-period"><select aria-label="New allocation client" value={newClient} onChange={e=>setNewClient(e.target.value)} disabled={blocked}><option value="">Select client</option>{draft.clients.filter(c=>c.editable).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select><select aria-label="New allocation employee" value={newPerson} onChange={e=>setNewPerson(e.target.value)} disabled={blocked}><option value="">Select SDR</option>{draft.people.map(p=><option key={p.id} value={p.id}>{p.name}{p.leave[day]?' · On leave':''}</option>)}</select><input aria-label="New allocated calls" type="number" min={0} max={1000000} value={newCalls} disabled={blocked} onChange={e=>setNewCalls(e.target.value)}/><button type="button" disabled={blocked||!addValid} onClick={()=>{stageCalls({clientId:Number(newClient),sdrId:Number(newPerson),date:day,calls:Number(newCalls)});setEmployee('');setClient('');setNewCalls('')}}>Add assignment</button></div></div>}
 </section>
}
