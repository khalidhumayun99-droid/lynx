import {useEffect,useMemo,useRef,useState} from 'react'
import {DenseRegister,type RegisterRow} from './story-dense-register'
import {meetingColumns,meetingDefaultHidden,meetingSchedule,universalMeetingRow,assignmentEligible,assignMeetingBatch,BULK_ASSIGN_LIMIT,type BulkAssignmentResult} from './story-meeting-register-model'
import './story-meeting-register.css'

type Rights={canAssignPm:boolean;canReassignPm:boolean}
type Option={value:string;label:string}
const request=async(path:string,signal:AbortSignal,body?:object)=>{
 const r=await fetch('/api/lynx-auth/pm/'+path,{credentials:'same-origin',cache:'no-store',signal,...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})})
 const raw:unknown=await r.json().catch(()=>null)
 return {ok:r.ok,status:r.status,body:raw&&typeof raw==='object'&&!Array.isArray(raw)?raw as Record<string,unknown>:{}}
}
export function StoryMeetingRegister({title='Meeting Register',source,management=false,truncated=false,allowBulk=false,identityKey='',onOpen,onChanged}:{title?:string;source:readonly object[];management?:boolean;truncated?:boolean;allowBulk?:boolean;identityKey?:string;onOpen:(id:string)=>void;onChanged?:()=>void}){
 const rows=useMemo(()=>source.map(universalMeetingRow),[source])
 const [rights,setRights]=useState<Rights|null>(null),[batch,setBatch]=useState<RegisterRow[]|null>(null),[options,setOptions]=useState<Option[]>([]),[target,setTarget]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[results,setResults]=useState<BulkAssignmentResult[]|null>(null),[resetKey,setResetKey]=useState(0)
 const dialog=useRef<HTMLDialogElement>(null),inFlight=useRef<AbortController|null>(null),mounted=useRef(true),busyRef=useRef(false)
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;inFlight.current?.abort()}},[])
 useEffect(()=>{if(!allowBulk)return;const ctrl=new AbortController();void request('access',ctrl.signal).then(r=>{if(!ctrl.signal.aborted)setRights(r.ok&&r.body.ok===true&&r.body.role==='pm'&&r.body.canAssignPm===true?{canAssignPm:true,canReassignPm:r.body.canReassignPm===true}:null)}).catch(()=>{if(!ctrl.signal.aborted)setRights(null)});return()=>ctrl.abort()},[allowBulk,identityKey,resetKey])
 useEffect(()=>{if(!batch)return;const el=dialog.current;el?.showModal();return()=>{if(el?.open)el.close()}},[batch])
 useEffect(()=>{if(!batch)return;const ctrl=new AbortController();setOptions([]);setTarget('');void request('pms',ctrl.signal).then(r=>{if(ctrl.signal.aborted)return;if(!r.ok||r.body.ok!==true||!Array.isArray(r.body.options))throw Error('Active AM directory unavailable.');setOptions(r.body.options.filter((v):v is Option=>!!v&&typeof v==='object'&&typeof v.value==='string'&&typeof v.label==='string'&&/^[UW][A-Z0-9]{8,16}$/.test(v.value)))}).catch(e=>{if(!ctrl.signal.aborted)setError(e instanceof Error?e.message:'AM directory unavailable.')});return()=>ctrl.abort()},[batch])
 const close=()=>{if(busyRef.current)return;setBatch(null);setError('');setResults(null)}
 const begin=(selected:RegisterRow[])=>{if(!allowBulk||!rights?.canAssignPm||busyRef.current||!selected.length)return;setError('');setResults(null);setBatch(selected.map(r=>({...r})))}
 const apply=async()=>{
  if(!batch||!allowBulk||!rights?.canAssignPm||busyRef.current||results||!options.some(o=>o.value===target))return
  const current=new Map(rows.map(r=>[r.id,r]))
  if(batch.some(r=>{const fresh=current.get(r.id);return !fresh||!assignmentEligible(fresh,rights.canReassignPm)||fresh.assignment_version!==r.assignment_version||fresh.assignment_updated_at!==r.assignment_updated_at||fresh.assigned_member_id!==r.assigned_member_id})){setError('Selection changed. Close this dialog, refresh and select the meetings again.');return}
  busyRef.current=true;setBusy(true);setError('');setResults([])
  const ctrl=new AbortController();inFlight.current=ctrl
  try{await assignMeetingBatch(batch,target,rights.canReassignPm,(payload,signal)=>request('assign',signal,payload),ctrl.signal,r=>{if(mounted.current)setResults(old=>[...(old??[]),r])})}
  catch(e){if(mounted.current)setError(e instanceof Error?e.message:'Assignment could not be verified.')}
  finally{inFlight.current=null;busyRef.current=false;if(mounted.current){setBusy(false);setResetKey(n=>n+1);onChanged?.()}}
 }
 const canSelect=rights?.canAssignPm===true&&!!onChanged
 const resultMap=new Map((results??[]).map(r=>[r.id,r]))
 return <>
 <DenseRegister title={title} description="One meeting intelligence catalogue. RSVP, SDR confirmation, planned follow-ups and AM outcomes are distinct evidence. Scheduled dates and displayed follow-up times use CT." rows={rows} columns={meetingColumns} meetingSchedule={meetingSchedule} initialHidden={meetingDefaultHidden(management)} layoutVersion="am-meetings-v2" customTools truncated={truncated} selection={canSelect?{limit:BULK_ASSIGN_LIMIT,eligible:r=>assignmentEligible(r,rights!.canReassignPm),disabled:!allowBulk||busy,resetKey,onBulk:begin}:undefined} renderCell={(r,c)=>c.key==='id'&&!management?<button type="button" className="pm-meeting-id" onClick={()=>onOpen(r.id)}>{r.id}</button>:r[c.key]==null||r[c.key]===''?'Not recorded':undefined} action={r=><button type="button" {...(!management?{'aria-label':'Manage meeting '+r.id}:{})} onClick={()=>onOpen(r.id)}>{management?'Open':'Open ↗'}</button>}/>
 {batch&&<dialog ref={dialog} className="story-bulk-meeting-dialog" aria-label="Bulk Update meetings" onCancel={e=>{e.preventDefault();close()}}>
 <div className="story-bulk-meeting-head"><div><span className="p2-eyebrow">Meeting assignments</span><h2>Bulk Update · {batch.length} meetings</h2></div><button type="button" disabled={busy} onClick={close}>Close</button></div>
 <p>{rights?.canReassignPm?'Assign or reassign':'Assign unassigned meetings'} to one active AM. Each meeting retains its own audit and revision check. This is not an all-or-nothing transaction.</p>
 <label>Responsible AM<select aria-label="Responsible AM" disabled={busy||results!==null} value={target} onChange={e=>setTarget(e.target.value)}><option value="">Select AM…</option>{options.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
 <div className="story-bulk-meeting-list"><table><thead><tr><th>Response ID</th><th>Client / prospect</th><th>Current AM</th><th>Result</th></tr></thead><tbody>{batch.map(r=>{const result=resultMap.get(r.id);return <tr key={r.id}><td>{r.id}</td><td>{r.client} · {r.company}</td><td>{r.pm||'Unassigned'}</td><td>{result?result.status.replaceAll('_',' ')+': '+result.detail:busy?'Pending…':'Ready for review'}</td></tr>})}</tbody></table></div>
 {error&&<p role="alert">{error}</p>}
 {results&&<p role="status">{results.length} / {batch.length} processed · {results.filter(r=>r.status==='assigned').length} assigned · {results.filter(r=>r.status==='unchanged').length} unchanged · {results.filter(r=>r.status==='failed'||r.status==='unverified'||r.status==='not_attempted').length} require review.</p>}
 <div className="story-bulk-meeting-actions">{results===null?<button type="button" className="ss-primary" disabled={busy||!target||!allowBulk||!rights?.canAssignPm} onClick={()=>void apply()}>Assign selected meetings</button>:<button type="button" disabled={busy} onClick={close}>Done</button>}</div>
 </dialog>}
 </>
}
