import {useCallback,useEffect,useMemo,useState,type FormEvent} from 'react'
import {Link} from 'react-router-dom'
import {
 ArrowLeft,ArrowRight,CalendarDays,CheckCircle2,ChevronLeft,ChevronRight,
 Clock3,MessageSquareText,RefreshCcw,Search,ShieldCheck,UsersRound
} from 'lucide-react'

type Followup={at:string;status:string;notes:string;actor?:string}
type Proposal={requestedDate:string;requestedTimeCt:string;reason:string;requestedAt:string;awaitingSourceConfirmation:boolean}
type Outcome={prospectShowed:boolean;clientShowed:boolean;rating:number|null;notes:string;at:string;actor:string}
type Meeting={
 id:string;account:string;company:string;prospect:string;sdrEmail:string
 meetingDateCt:string;meetingTimeCt:string;meetingTimeLocal:string;meetingTimezone:string
 meetingDatetimeIst:string;approved:boolean;approval:string;status:string
 origin:'CHUCK'|'QFR';writable:boolean;proposal:Proposal|null
 followupCount:number;latestFollowup:Followup|null;rescheduleCount:number
 pmOutcome:Outcome|null;activityVersion:number;masterUpdatedAt:string
}
type Timeline={
 eventId:string;type:string;at:string;actor:string;notes:string
 from:Record<string,unknown>|null;to:Record<string,unknown>|null
 verdict:string;status:string
}
type Detail={meeting:Meeting;timeline:Timeline[];followups:Followup[]}
const ctDay=()=>{
 const parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/Chicago',
  year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date())
 const pick=(key:string)=>parts.find(x=>x.type===key)?.value||''
 return pick('year')+'-'+pick('month')+'-'+pick('day')
}
const shift=(day:string,offset:number)=>{
 const date=new Date(day+'T12:00:00Z')
 date.setUTCDate(date.getUTCDate()+offset)
 return date.toISOString().slice(0,10)
}
const short=(day:string)=>day?new Date(day+'T12:00:00Z').toLocaleDateString('en-US',
 {month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}):'Not scheduled'
const clean=(s:unknown)=>String(s??'').trim()
const clock=(time:string)=>time?new Date('2000-01-01T'+time+':00Z')
 .toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',timeZone:'UTC'}):'Time unavailable'
const statusTone=(value:string)=>{
 const status=value.toLowerCase()
 if(status==='show')return 'bg-emerald-50 text-emerald-700 border-emerald-200'
 if(status.includes('no show')||status.includes('cancel'))return 'bg-rose-50 text-rose-700 border-rose-200'
 if(status.includes('resched'))return 'bg-amber-50 text-amber-800 border-amber-200'
 return 'bg-slate-100 text-slate-600 border-slate-200'
}
const call=async(url:string,options?:RequestInit)=>{
 const response=await fetch(url,{credentials:'same-origin',cache:'no-store',...options})
 const body:unknown=await response.json().catch(()=>null)
 if(!body||typeof body!=='object')throw Error('Unexpected server response')
 const data=body as Record<string,unknown>
 if(!response.ok||data.ok!==true)throw Error(clean(data.error)||'Request failed')
 return data
}
const pill='rounded-full border px-3 py-1 text-[11px] font-semibold'
const input='w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100'
const panel='rounded-2xl border border-slate-200 bg-white shadow-[0_10px_30px_rgba(22,34,60,0.04)]'
export function PmWorkspacePage(){
 const [from,setFrom]=useState(ctDay)
 const [to,setTo]=useState(()=>shift(ctDay(),6))
 const [query,setQuery]=useState('')
 const [rows,setRows]=useState<Meeting[]>([])
 const [offset,setOffset]=useState(0)
 const [hasMore,setHasMore]=useState(false)
 const [loading,setLoading]=useState(true)
 const [error,setError]=useState('')
 const [selected,setSelected]=useState<Detail|null>(null)
 const [action,setAction]=useState<'none'|'outcome'|'reschedule'>('none')
 const [saving,setSaving]=useState(false)
 const [notice,setNotice]=useState('')
 const [prospectShowed,setProspectShowed]=useState('')
 const [clientShowed,setClientShowed]=useState('')
 const [rating,setRating]=useState('')
 const [notes,setNotes]=useState('')
 const [newDate,setNewDate]=useState('')
 const [newTime,setNewTime]=useState('')
 const [reason,setReason]=useState('')
 const load=useCallback(async()=>{
  setLoading(true);setError('')
  try{
   const params=new URLSearchParams({from,to,offset:String(offset),search:query})
   const result=await call('/api/lynx-auth/pm/meetings?'+params)
   setRows(result.rows as Meeting[])
   setHasMore(result.hasMore===true)
  }catch(e){setRows([]);setError(e instanceof Error?e.message:'Meetings unavailable')}
  finally{setLoading(false)}
 },[from,to,offset,query])
 useEffect(()=>{void load()},[load])
 const open=async(id:string)=>{
  setAction('none');setError('');setNotice('')
  try{
   const result=await call('/api/lynx-auth/pm/meeting?id='+encodeURIComponent(id))
   setSelected(result as unknown as Detail)
  }catch(e){setError(e instanceof Error?e.message:'Meeting details unavailable')}
 }
 const refresh=async(id?:string)=>{
  await load()
  if(id)await open(id)
 }
 const beginOutcome=()=>{
  if(!selected)return
  const previous=selected.meeting.pmOutcome
  setProspectShowed(previous?(previous.prospectShowed?'YES':'NO'):'')
  setClientShowed(previous?(previous.clientShowed?'YES':'NO'):'')
  setRating(previous?.rating?String(previous.rating):'')
  setNotes(previous?.notes||'')
  setAction('outcome');setNotice('')
 }
 const beginReschedule=()=>{
  if(!selected)return
  setNewDate(selected.meeting.meetingDateCt)
  setNewTime(selected.meeting.meetingTimeCt||'09:00')
  setReason('');setAction('reschedule');setNotice('')
 }
 const save=async(event:FormEvent)=>{
  event.preventDefault()
  if(!selected||!selected.meeting.writable||action==='none')return
  setSaving(true);setNotice('')
  const meeting=selected.meeting
  try{
   const common={id:meeting.id,expectedVersion:meeting.activityVersion,
    expectedUpdatedAt:meeting.masterUpdatedAt,requestId:crypto.randomUUID()}
   const payload=action==='outcome'?{
    ...common,prospectShowed:prospectShowed==='YES',clientShowed:clientShowed==='YES',
    rating:rating?Number(rating):null,notes
   }:{...common,newDate,newTimeCt:newTime,reason}
   const result=await call('/api/lynx-auth/pm/'+action,{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)
   })
   const warning=clean(result.warning)
   const text=action==='outcome'?'Meeting outcome saved with an audit record.':
    result.sourceConfirmed===true?'CHUCK meeting schedule updated. Verify the external invitation.':
    'QFR reschedule request recorded; source calendar confirmation is still required.'
   setAction('none');setNotice(warning?text+' '+warning:text)
   // Keep the success message visible and reload the selected row.
   await load()
   const detail=await call('/api/lynx-auth/pm/meeting?id='+encodeURIComponent(meeting.id))
   setSelected(detail as unknown as Detail)
  }catch(e){setNotice(e instanceof Error?e.message:'Save failed')}
  finally{setSaving(false)}
 }
 const counts=useMemo(()=>({
  total:rows.length,
  shows:rows.filter(x=>x.status==='Show').length,
  noShows:rows.filter(x=>x.status==='No Show').length,
  pending:rows.filter(x=>!['Show','No Show'].includes(x.status)).length
 }),[rows])
 const changeWeek=(delta:number)=>{
  setFrom(x=>shift(x,delta));setTo(x=>shift(x,delta));setOffset(0)
 }
 return <main className="min-h-dvh bg-[#f4f6fa] text-[#1f2a44]">
  <div className="mx-auto max-w-[1500px] px-5 pb-16 pt-7 md:px-9">
   <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
    <Link to="/MyWorkspace" className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 hover:text-indigo-700"><ArrowLeft className="size-4"/> All workspaces</Link>
    <span className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500"><ShieldCheck className="size-4 text-indigo-600"/> Verified PM / APM access</span>
   </div>
   <header className="mb-6 rounded-3xl bg-[#182443] px-6 py-7 text-white shadow-lg md:px-9">
    <div className="flex flex-wrap items-start justify-between gap-5">
     <div><p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.22em] text-indigo-200">LYNX / PM Operations</p>
      <h1 className="text-3xl font-semibold tracking-[-0.04em] md:text-4xl">Meeting workspace</h1>
      <p className="mt-3 max-w-xl text-sm leading-6 text-slate-300">One place for aligned meetings, SDR follow-ups and evidence-backed PM outcomes. Schedule filters use Central Time—not booking dates.</p>
     </div>
     <button className="inline-flex items-center gap-2 rounded-xl border border-white/20 px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/10" type="button" onClick={()=>void load()}><RefreshCcw className="size-4"/> Refresh data</button>
    </div>
   </header>
   <section className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Visible meeting totals">
    {[
     {label:'Aligned meetings',value:counts.total,note:'Current result page'},
     {label:'Show',value:counts.shows,note:'Recorded attendance'},
     {label:'No Show',value:counts.noShows,note:'Recorded absence'},
     {label:'Other / pending',value:counts.pending,note:'Awaiting outcome or reschedule'}
    ].map((stat,i)=><div className={panel+' p-5'} key={stat.label}>
     <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">{stat.label}</p>
     <p className="mt-2 text-3xl font-semibold tracking-[-0.05em]">{stat.value}</p>
     <p className="mt-1 text-xs text-slate-500">{stat.note}</p>
    </div>)}
   </section>
   <section className={panel+' mb-5 p-4 md:p-5'}>
    <div className="grid items-end gap-3 md:grid-cols-[1fr_1fr_1.6fr_auto]">
     <label className="block text-xs font-semibold text-slate-600">Meeting date from (CT)<input className={input+' mt-2'} type="date" value={from} onChange={e=>{setFrom(e.target.value);setOffset(0)}}/></label>
     <label className="block text-xs font-semibold text-slate-600">Meeting date through (CT)<input className={input+' mt-2'} type="date" value={to} onChange={e=>{setTo(e.target.value);setOffset(0)}}/></label>
     <label className="block text-xs font-semibold text-slate-600">Find a meeting<div className="relative mt-2"><Search className="pointer-events-none absolute left-3 top-3 size-4 text-slate-400"/><input className={input+' pl-9'} value={query} placeholder="Response ID, client, company or prospect" onChange={e=>{setQuery(e.target.value);setOffset(0)}}/></div></label>
     <div className="flex gap-2"><button type="button" onClick={()=>changeWeek(-7)} className="rounded-xl border border-slate-200 p-3 hover:bg-slate-50" aria-label="Previous week"><ChevronLeft className="size-4"/></button><button type="button" onClick={()=>changeWeek(7)} className="rounded-xl border border-slate-200 p-3 hover:bg-slate-50" aria-label="Next week"><ChevronRight className="size-4"/></button></div>
    </div>
   </section>
   {error&&<div role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>}
   <section className={panel+' overflow-hidden'}>
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
     <div><h2 className="text-base font-semibold">Aligned meeting schedule</h2><p className="text-xs text-slate-500">Meetings only. Click any row to inspect follow-ups and record outcomes.</p></div>
     <span className="inline-flex items-center gap-2 text-xs font-medium text-slate-500"><CalendarDays className="size-4"/> {short(from)} – {short(to)}</span>
    </div>
    <div className="overflow-x-auto">
     <table className="w-full min-w-[1080px] border-collapse text-left text-sm">
      <thead><tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-[0.09em] text-slate-500">
       <th className="p-4">Meeting (CT)</th><th className="p-4">Client / Company</th><th className="p-4">Prospect</th><th className="p-4">Response ID</th><th className="p-4">Follow-up</th><th className="p-4">PM outcome</th><th className="p-4">Action</th>
      </tr></thead>
      <tbody>
       {loading?<tr><td colSpan={7} className="px-5 py-16 text-center text-sm text-slate-500">Loading verified meeting records…</td></tr>:
        !rows.length?<tr><td colSpan={7} className="px-5 py-16 text-center text-sm text-slate-500">No meetings match this Central Time date range.</td></tr>:
        rows.map(meeting=><tr key={meeting.id} className="border-b border-slate-100 align-top transition hover:bg-indigo-50/40">
         <td className="whitespace-nowrap p-4"><div className="font-semibold">{short(meeting.meetingDateCt)}</div><div className="mt-1 flex items-center gap-1 text-xs text-slate-500"><Clock3 className="size-3.5"/>{clock(meeting.meetingTimeCt)} CT</div></td>
         <td className="p-4"><div className="font-semibold">{meeting.account||'Not recorded'}</div><div className="mt-1 max-w-52 text-xs text-slate-500">{meeting.company||'Not recorded'}</div></td>
         <td className="p-4"><div className="font-medium">{meeting.prospect||'Not recorded'}</div><div className="mt-1 text-[11px] text-slate-400">{meeting.sdrEmail||'SDR unknown'}</div></td>
         <td className="p-4"><span className="font-mono text-xs font-semibold text-indigo-700">{meeting.id}</span><div className="mt-1 text-[10px] text-slate-400">{meeting.origin}</div></td>
         <td className="p-4"><div className="text-xs font-semibold">{meeting.followupCount?meeting.followupCount+' update(s)':'No update'}</div><p className="mt-1 max-w-56 truncate text-xs text-slate-500" title={meeting.latestFollowup?.notes}>{meeting.latestFollowup?.status||'No confirmation recorded'}</p></td>
         <td className="p-4"><span className={pill+' '+statusTone(meeting.status)}>{meeting.status}</span>{meeting.proposal&&<p className="mt-1 text-[11px] text-amber-700">Requested: {short(meeting.proposal.requestedDate)}</p>}</td>
         <td className="p-4"><button className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100" type="button" onClick={()=>void open(meeting.id)}>Open <ArrowRight className="size-3.5"/></button></td>
        </tr>)}
      </tbody>
     </table>
    </div>
    <div className="flex items-center justify-between px-5 py-4 text-xs text-slate-500">
     <span>Showing {rows.length?offset+1:0}–{offset+rows.length} meetings · filtered by scheduled date</span>
     <div className="flex gap-2"><button type="button" className="rounded-lg border px-3 py-1.5 disabled:opacity-40" disabled={offset===0||loading} onClick={()=>setOffset(x=>Math.max(0,x-100))}>Previous</button><button type="button" className="rounded-lg border px-3 py-1.5 disabled:opacity-40" disabled={!hasMore||loading} onClick={()=>setOffset(x=>x+100)}>Next</button></div>
    </div>
   </section>
   {selected&&<div className="fixed inset-0 z-50 flex justify-end bg-slate-900/50" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)setSelected(null)}}>
    <section role="dialog" aria-modal="true" aria-label="Meeting details and PM actions" className="flex h-full w-full max-w-[640px] flex-col overflow-y-auto bg-[#f7f8fc] shadow-2xl">
     <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-slate-200 bg-white px-6 py-5">
      <div><p className="text-[11px] font-bold uppercase tracking-[0.14em] text-indigo-600">Meeting • {selected.meeting.id}</p><h2 className="mt-1 text-xl font-semibold">{selected.meeting.account} <> {selected.meeting.company}</h2><p className="mt-1 text-xs text-slate-500">{selected.meeting.prospect} · {short(selected.meeting.meetingDateCt)} · {clock(selected.meeting.meetingTimeCt)} CT</p></div>
      <button type="button" className="rounded-lg border px-3 py-2 text-sm hover:bg-slate-50" onClick={()=>{setSelected(null);setAction('none')}} aria-label="Close meeting details">Close</button>
     </div>
     <div className="space-y-4 p-5 md:p-6">
      <div className={panel+' p-5'}>
       <div className="flex flex-wrap items-center gap-2">
        <span className={pill+' '+statusTone(selected.meeting.status)}>{selected.meeting.status}</span>
        <span className={pill+' border-slate-200 bg-slate-50 text-slate-600'}>{selected.meeting.origin}</span>
        {!selected.meeting.approved&&<span className={pill+' border-amber-200 bg-amber-50 text-amber-700'}>{selected.meeting.approval}</span>}
       </div>
       <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
        <div><p className="text-xs text-slate-500">Central Time meeting</p><p className="font-semibold">{short(selected.meeting.meetingDateCt)} · {clock(selected.meeting.meetingTimeCt)}</p></div>
        <div><p className="text-xs text-slate-500">Original prospect time</p><p className="font-semibold">{selected.meeting.meetingTimeLocal} · {selected.meeting.meetingTimezone}</p></div>
        <div><p className="text-xs text-slate-500">Recorded follow-ups</p><p className="font-semibold">{selected.meeting.followupCount}</p></div>
        <div><p className="text-xs text-slate-500">PM rating</p><p className="font-semibold">{selected.meeting.pmOutcome?.rating?selected.meeting.pmOutcome.rating+'/10':'Not recorded'}</p></div>
       </div>
       {selected.meeting.proposal&&<p className="mt-4 rounded-xl bg-amber-50 p-3 text-xs text-amber-800">New date requested: <strong>{short(selected.meeting.proposal.requestedDate)}</strong>. Awaiting QFR calendar/source confirmation; the official meeting date remains unchanged.</p>}
       <div className="mt-5 flex flex-wrap gap-2">
        <button type="button" onClick={beginOutcome} disabled={!selected.meeting.writable||saving} className="rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:bg-slate-300">Record Show / No Show</button>
        <button type="button" onClick={beginReschedule} disabled={!selected.meeting.writable||saving} className="rounded-xl border border-indigo-200 px-4 py-2.5 text-xs font-semibold text-indigo-700 disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-400">Reschedule meeting</button>
       </div>
       {!selected.meeting.writable&&<p className="mt-3 text-xs text-amber-700">This record is not an approved, supported Meeting source. PM editing is disabled; history remains viewable.</p>}
      </div>
      {notice&&<p role="status" className="rounded-xl border border-indigo-200 bg-indigo-50 p-4 text-sm text-indigo-900">{notice}</p>}
      {action!=='none'&&<form onSubmit={e=>void save(e)} className={panel+' p-5'}>
       <div className="mb-4 flex items-center justify-between"><h3 className="text-base font-semibold">{action==='outcome'?'Record PM attendance':'Record reschedule'}</h3><button type="button" onClick={()=>setAction('none')} className="text-xs font-semibold text-slate-500">Cancel</button></div>
       {action==='outcome'?<div className="space-y-3">
        <label className="block text-xs font-semibold text-slate-600">Prospect attended?<select required className={input+' mt-1.5'} value={prospectShowed} onChange={e=>setProspectShowed(e.target.value)}><option value="">Choose</option><option value="YES">Yes</option><option value="NO">No</option></select></label>
        <label className="block text-xs font-semibold text-slate-600">Client attended?<select required className={input+' mt-1.5'} value={clientShowed} onChange={e=>setClientShowed(e.target.value)}><option value="">Choose</option><option value="YES">Yes</option><option value="NO">No</option></select></label>
        <label className="block text-xs font-semibold text-slate-600">PM rating (1–10){prospectShowed==='YES'?' · required':''}<select required={prospectShowed==='YES'} className={input+' mt-1.5'} value={rating} onChange={e=>setRating(e.target.value)}><option value="">Not provided</option>{Array.from({length:10},(_,i)=><option key={i+1} value={i+1}>{i+1}</option>)}</select></label>
        <label className="block text-xs font-semibold text-slate-600">Meeting notes<textarea className={input+' mt-1.5 min-h-28 resize-y'} maxLength={2000} value={notes} onChange={e=>setNotes(e.target.value)} placeholder="Who attended? What happened? Follow-up required?"/></label>
       </div>:<div className="space-y-3">
        <p className="rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-600">Schedule changes use <strong>Central Time</strong>. CHUCK-owned meetings update immediately; legacy QFR meetings create an audited pending request until their source calendar is updated.</p>
        <label className="block text-xs font-semibold text-slate-600">New meeting date (CT)<input className={input+' mt-1.5'} required type="date" value={newDate} onChange={e=>setNewDate(e.target.value)}/></label>
        <label className="block text-xs font-semibold text-slate-600">New meeting time (CT)<input className={input+' mt-1.5'} required type="time" value={newTime} onChange={e=>setNewTime(e.target.value)}/></label>
        <label className="block text-xs font-semibold text-slate-600">Reason (required)<textarea className={input+' mt-1.5 min-h-24'} required minLength={8} maxLength={500} value={reason} onChange={e=>setReason(e.target.value)} placeholder="Why was this meeting moved?"/></label>
       </div>}
       <button disabled={saving} className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50" type="submit"><CheckCircle2 className="size-4"/>{saving?'Recording…':action==='outcome'?'Save audited outcome':'Save reschedule'}</button>
      </form>}
      <div className={panel+' p-5'}><div className="mb-3 flex items-center gap-2"><MessageSquareText className="size-4 text-indigo-600"/><h3 className="text-sm font-semibold">SDR follow-up updates</h3></div>
       {!selected.followups.length?<p className="text-sm text-slate-500">No SDR follow-ups recorded for this meeting.</p>:
        <div className="space-y-3">{selected.followups.map((f,i)=><div key={i} className="rounded-xl bg-slate-50 p-3"><div className="flex flex-wrap justify-between gap-2 text-xs"><span className="font-semibold">{f.status||'Updated'}</span><span className="text-slate-500">{f.at?new Date(f.at).toLocaleString():'Date unavailable'}</span></div><p className="mt-1 whitespace-pre-wrap text-xs leading-5 text-slate-600">{f.notes||'No notes recorded'}</p></div>)}</div>}
      </div>
      <div className={panel+' p-5'}><div className="mb-3 flex items-center gap-2"><UsersRound className="size-4 text-indigo-600"/><h3 className="text-sm font-semibold">Meeting event history</h3></div>
       {!selected.timeline.length?<p className="text-xs text-slate-500">No journey events recorded.</p>:
        <ol className="space-y-3">{selected.timeline.map((e,i)=><li key={e.eventId||i} className="border-l-2 border-slate-200 pl-3"><div className="text-xs font-semibold">{e.type.replaceAll('_',' ')} {e.verdict?'· '+e.verdict:''}</div><div className="mt-0.5 text-[11px] text-slate-500">{e.at?new Date(e.at).toLocaleString():''} {e.actor?' · '+e.actor:''}</div>{e.notes&&<p className="mt-1 whitespace-pre-wrap text-xs leading-5 text-slate-600">{e.notes}</p>}</li>)}</ol>}
      </div>
     </div>
    </section>
   </div>}
  </div>
 </main>
}
