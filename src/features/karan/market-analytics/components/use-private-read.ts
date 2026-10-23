import {useCallback,useEffect,useRef,useState} from 'react'
import {readPrivateIntelligence,type PrivateReadRoute,type PrivateDataState} from '../lib/private-api'

/** MI-05: deliberately initiated, abortable ephemeral reads. Never auto-fetch or persist. */
export function usePrivateRead<T>(route:PrivateReadRoute){
 const [state,setState]=useState<PrivateDataState<T>>({state:'disabled'})
 const active=useRef<AbortController|null>(null)
 useEffect(()=>()=>{active.current?.abort();active.current=null},[])
 const load=useCallback(async(body:Record<string,unknown>={})=>{
  active.current?.abort()
  const controller=new AbortController()
  active.current=controller
  setState({state:'loading'})
  const result=await readPrivateIntelligence<T>(route,body,{enabled:true,signal:controller.signal})
  if(!controller.signal.aborted&&active.current===controller)setState(result)
  return controller.signal.aborted?null:result
 },[route])
 const clear=useCallback(()=>{
  active.current?.abort()
  active.current=null
  setState({state:'disabled'})
 },[])
 return {state,load,clear}
}