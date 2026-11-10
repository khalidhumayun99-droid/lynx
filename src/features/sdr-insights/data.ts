import {useEffect,useState} from 'react'
import type {InsightsSnapshot} from './demo'

/**
 * Zero private QFR/SDR data is bundled or requested by this pilot.
 * Production remains fail-closed until signed employee identity and scope policy are installed.
 */
export function useInsightsSnapshot(){
 const [snapshot,setSnapshot]=useState<InsightsSnapshot|null>(null)
 const [error,setError]=useState<string|null>(null)
 const [loading,setLoading]=useState(true)
 useEffect(()=>{
  let alive=true
  async function load(){
   try{
    if(import.meta.env.VITE_ATL_SYNTHETIC_PREVIEW!=='true')
     throw new Error('CHUCK employee analytics is not connected. Verified employee authentication is required before enabling real QBO records.')
    const {demoSnapshot}=await import('./demo')
    if(alive)setSnapshot(demoSnapshot)
   }catch(e){
    if(alive)setError(e instanceof Error?e.message:'Unable to open verified insights data')
   }finally{if(alive)setLoading(false)}
  }
  void load()
  return ()=>{alive=false}
 },[])
 return {snapshot,error,loading}
}
