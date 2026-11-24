import {OgSectionTitle,OgFocusLine} from '@/features/lynx-og/core-work'
import {useEffect,useState} from 'react'
import {CheckCircle2,UserRoundPlus,ShieldCheck} from 'lucide-react'

type Atl={memberId:string;name:string}
type Mode='admin'|'sdrtl'
type Preview={ok:true;ticket:string;after?:Record<string,unknown>;expiresInSeconds?:number;canApply?:boolean}
type Capabilities={ok:true;canApply?:boolean;canOnboard?:boolean;previewAvailable?:boolean;reason?:string}
type Values={name:string;memberId:string;email:string;joiningDate:string;atlMemberId:string}
const empty:Values={name:'',memberId:'',email:'',joiningDate:'',atlMemberId:''}
const fieldStyle='mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-300'
const AUTO_REASON='SDR onboarding through verified organization directory'
const validate=(x:Values)=>x.name.trim().length>=2&&
 /^[UW][A-Z0-9]{8,16}$/.test(x.memberId)&&
 /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x.email.trim())&&
 /^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(x.joiningDate)&&
 x.atlMemberId.length>0

/** Only verified department lead or owner Super Admin can use these endpoints. */
export function SdrOnboardingPanel({mode,atls,onCommitted}:{
 mode:Mode;atls:Atl[];onCommitted:()=>Promise<void>
}){
 const base=mode==='admin'?'/api/lynx-auth/admin/full/':'/api/lynx-auth/sdrtl/org/'
 const [draft,setDraft]=useState<Values>(empty)
 const [preview,setPreview]=useState<Preview|null>(null)
 const [cap,setCap]=useState<Capabilities|null>(null)
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState('')
 const [success,setSuccess]=useState('')
 useEffect(()=>{
  let alive=true
  void fetch(base+'capabilities',{credentials:'same-origin',cache:'no-store'})
   .then(async r=>{
    const data=await r.json() as Capabilities
    if(alive&&r.ok)setCap(data)
   }).catch(()=>{if(alive)setCap(null)})
  return ()=>{alive=false}
 },[base])
 const canSave=mode==='admin'?cap?.canApply===true:cap?.canOnboard===true
 const update=(key:keyof Values,value:string)=>{
  setDraft(s=>({...s,[key]:value}));setPreview(null);setError('');setSuccess('')
 }
 async function action(endpoint:'preview'|'apply'){
  setBusy(true);setError('');setSuccess('')
  try{
   const body=endpoint==='preview'?{
    kind:'person.create',key:draft.memberId,
    expectedUpdatedAt:null,
    patch:{name:draft.name.trim(),email:draft.email.trim(),
     manager_member_id:draft.atlMemberId,joining_date:draft.joiningDate},
    reason:AUTO_REASON
   }:{ticket:preview?.ticket,confirmation:'APPLY'}
   const response=await fetch(base+endpoint,{
    method:'POST',credentials:'same-origin',cache:'no-store',
    headers:{'Content-Type':'application/json'},body:JSON.stringify(body)
   })
   const data=await response.json() as Preview&{error?:string;applied?:boolean}
   if(!response.ok||!data.ok)throw Error(data.error||'Validated SDR operation unavailable')
   if(endpoint==='preview'){
    if(!data.ticket)throw Error('Signed preview was not returned')
    setPreview(data)
   }else{
    if(!data.applied)throw Error('The SDR was not created')
    setSuccess('SDR added to the canonical directory and recorded in the audit history. Account assignment remains optional.')
    setPreview(null);setDraft(empty)
    await onCommitted()
   }
  }catch(e){setError(e instanceof Error?e.message:'Unable to complete SDR onboarding')}
  finally{setBusy(false)}
 }
 return <section className="og-control-editor og-performance-card rounded-2xl border border-indigo-200 bg-white p-5 shadow-sm" aria-label="Add new SDR">
  <OgSectionTitle title="Add SDR" description="Create a verified identity and reporting assignment." actions={<UserRoundPlus className="size-5 text-indigo-600"/>}/>
  <p className="mb-4 text-xs leading-5 text-slate-600">
   Register a new SDR with a unique Slack identity, work email and joining date.
   Choose their reporting ATL so the employee enters the correct department team.
   <strong> Account assignment is optional</strong> and can be completed separately.
   New SDRs start with capacity 2; ATL capacity is calculated from their reporting SDRs.
  </p>
  <OgFocusLine>Employee identity & team</OgFocusLine><div className="grid gap-3 sm:grid-cols-2">
   <label className="text-xs font-semibold text-slate-700">Full name
    <input className={fieldStyle} type="text" maxLength={120} autoComplete="off"
     value={draft.name} onChange={e=>update('name',e.target.value)} placeholder="Employee full name"/>
   </label>
   <label className="text-xs font-semibold text-slate-700">Slack member ID
    <input className={fieldStyle} type="text" maxLength={17} spellCheck={false}
     autoCapitalize="characters" value={draft.memberId} onChange={e=>update('memberId',e.target.value.trim().toUpperCase())}
     placeholder="U…"/>
   </label>
   <label className="text-xs font-semibold text-slate-700">Work email
    <input className={fieldStyle} type="email" maxLength={200} autoComplete="off"
     value={draft.email} onChange={e=>update('email',e.target.value)} placeholder="employee@company.com"/>
   </label>
   <label className="text-xs font-semibold text-slate-700">Joining date
    <input className={fieldStyle} type="date" value={draft.joiningDate}
     onChange={e=>update('joiningDate',e.target.value)}/>
   </label>
   <label className="text-xs font-semibold text-slate-700 sm:col-span-2">Reporting ATL
    <select className={fieldStyle} value={draft.atlMemberId}
     onChange={e=>update('atlMemberId',e.target.value)}>
     <option value="">Select the authorized ATL</option>
     {atls.map(a=><option value={a.memberId} key={a.memberId}>{a.name}</option>)}
    </select>
   </label>
  </div>
  {error&&<p role="alert" className="mt-3 rounded-lg bg-rose-50 p-3 text-xs text-rose-800">{error}</p>}
  {success&&<p role="status" className="mt-3 rounded-lg bg-emerald-50 p-3 text-xs text-emerald-800">{success}</p>}
  {preview?<div className="og-control-signed-preview mt-4 rounded-xl border border-indigo-200 bg-indigo-50 p-4">
   <h3 className="text-sm font-bold text-indigo-900">Review the new SDR</h3>
   <dl className="mt-2 grid gap-1 text-xs text-indigo-900">
    <div>Employee: <strong>{draft.name}</strong></div>
    <div>Slack: <strong>{draft.memberId}</strong></div>
    <div>Email: <strong>{draft.email}</strong></div>
    <div>Joining date: <strong>{draft.joiningDate}</strong></div>
    <div>ATL: <strong>{atls.find(x=>x.memberId===draft.atlMemberId)?.name||'Unverified'}</strong></div>
    <div>Account capacity: <strong>2</strong> · Assigned accounts: <strong>none</strong></div>
   </dl>
   <p className="mt-2 text-xs text-indigo-900">Confirmation uses your signed Slack OTP session; the reason and audit entry are generated automatically.</p>
   <button type="button" disabled={!canSave||busy} onClick={()=>void action('apply')}
    className="mt-3 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white disabled:opacity-40">
    <ShieldCheck className="size-4"/>{busy?'Adding…':'Confirm Add SDR'}
   </button>
   {!canSave&&<p className="mt-2 text-xs text-amber-700">Onboarding writes await a fresh verified OTP and the dedicated release gate.</p>}
  </div>:<button type="button" disabled={busy||!validate(draft)||!cap?.previewAvailable}
   onClick={()=>void action('preview')}
   className="mt-4 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white disabled:opacity-40">
   <CheckCircle2 className="size-4"/>{busy?'Checking…':'Review new SDR'}
  </button>}
 </section>
}
