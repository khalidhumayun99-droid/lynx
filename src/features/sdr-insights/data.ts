import {useEffect,useState} from 'react'
import {useSearchParams} from 'react-router-dom'
import type {InsightsSnapshot} from './demo'
import {shouldReuseInsightsCache} from './readiness-policy'
import {readPilotScope,scopedSampleSnapshot} from './pilot-workspace'

/** The synthetic preview has NO business API bindings. Real records come from
 * the signed LYNX session and are served ONLY by CHUCK Data Engine.
 */
let cache:{snapshot:InsightsSnapshot;time:number}|null=null
export function invalidateInsightsCache(){cache=null}
export function useInsightsSnapshot(){
 const [params]=useSearchParams()
 const sample=import.meta.env.VITE_ATL_SYNTHETIC_PREVIEW==='true'||params.get('sample')==='1'
 const [snapshot,setSnapshot]=useState<InsightsSnapshot|null>(null)
 const [error,setError]=useState<string|null>(null)
 const [loading,setLoading]=useState(true)
 const [revision,setRevision]=useState(0)
 useEffect(()=>{
  let alive=true
  const controller=new AbortController()
  const boundedSignal=()=>AbortSignal.any([controller.signal,AbortSignal.timeout(25000)])
  async function load(){
   if(alive){setLoading(true);setError(null)}
   try{
    if(sample){
     const {demoSnapshot}=await import('./demo')
     if(alive)setSnapshot(scopedSampleSnapshot(demoSnapshot,readPilotScope()))
     return
    }
    if(cache&&shouldReuseInsightsCache({demo:sample,cacheAgeMs:Date.now()-cache.time})){
     if(alive)setSnapshot(cache.snapshot)
     return
    }
    const session=await fetch('/api/chuck-insights/session',{credentials:'same-origin',cache:'no-store',signal:boundedSignal()})
    if(session.status===401)throw Error('LOGIN_REQUIRED')
    if(session.status===403)throw Error('ACCESS_DENIED')
    if(session.status===404)throw Error('PILOT_LOGIN')
    if(session.status===503)throw Error('The live CHUCK workspace is temporarily unavailable; no fictional data has been substituted.')
    if(!session.ok)throw Error('The secure CHUCK workspace is not enabled yet.')
    const now=new Date()
    const end=now.toISOString().slice(0,10)
    const from=new Date(now.getTime()-730*86400000).toISOString().slice(0,10)
    const res=await fetch('/api/chuck-insights/snapshot',{
     method:'POST',credentials:'same-origin',cache:'no-store',signal:boundedSignal(),
     headers:{'Content-Type':'application/json'},
     body:JSON.stringify({start:from,end,asOf:end})
    })
    if(res.status===401)throw Error('LOGIN_REQUIRED')
    if(res.status===403)throw Error('ACCESS_DENIED')
    if(!res.ok)throw Error('Unable to retrieve authorized QBO data from CHUCK.')
    const result:unknown=await res.json()
    if(!result||typeof result!=='object'||Array.isArray(result))throw Error('Invalid data response')
    const x=result as Record<string,unknown>
    if(x.ok!==true||x.schema!=='CHUCK_QBO_INSIGHTS/v1'||
       !Array.isArray(x.records)||!Array.isArray(x.people)||typeof x.asOf!=='string')throw Error('Invalid CHUCK data contract')
    const data={
      people:x.people,records:x.records,asOf:x.asOf,source:'CHUCK_DATA_DB',demo:false,
      crossClusterDaily:Array.isArray(x.crossClusterDaily)?x.crossClusterDaily:[],
      dataQuality:x.dataQuality&&typeof x.dataQuality==='object'?x.dataQuality:undefined,
      privacy:x.privacy
    } as InsightsSnapshot
    // Private CHUCK records are never cached across session/role changes.
    cache=null
    if(alive)setSnapshot(data)
   }catch(e){
    if(alive){setSnapshot(null);setError(e instanceof Error&&e.name==='TimeoutError'?'CHUCK Insights request timed out. Retry the authorized data request.':e instanceof Error?e.message:'Unable to open CHUCK Insights')}
   }finally{if(alive)setLoading(false)}
  }
  void load()
  return ()=>{alive=false;controller.abort()}
 },[revision,sample])
 return {snapshot,error,loading,reload:()=>{cache=null;setRevision(v=>v+1)}}
}
