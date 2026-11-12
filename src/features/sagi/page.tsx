import {useEffect,useRef,useState} from 'react'
import {InsightsShell} from '../sdr-insights/shell'

/**
 * SAGI is independent of QBO Insights. The sandboxed preview asset contains
 * fictional calling activity and local CSV tools only; it cannot access cookies,
 * D1, CHUCK APIs, or other same-origin storage.
 */
export function SagiCallingInsightsPage(){
 const iframeRef=useRef<HTMLIFrameElement>(null)
 const [frameHeight,setFrameHeight]=useState(1700)
 useEffect(()=>{
  const onMessage=(event:MessageEvent)=>{
   if(event.source!==iframeRef.current?.contentWindow)return
   if(event.data?.kind!=='SAGI_EMBED_HEIGHT')return
   const height=Number(event.data?.height)
   if(!Number.isFinite(height)||height<400||height>12000)return
   setFrameHeight(Math.ceil(height)+4)
  }
  window.addEventListener('message',onMessage)
  return ()=>window.removeEventListener('message',onMessage)
 },[])
 return <InsightsShell title="SAGI · Calling Insights" eyebrow="SDR WORKSPACE · CALL ANALYTICS">
  <div className="overflow-hidden rounded-2xl border border-[#e3e9f2] bg-white shadow-[0_5px_21px_rgba(19,38,68,0.045)]">
   <iframe
    ref={iframeRef}
    title="SAGI hourly outbound calls and dispositions dashboard"
    src="/sagi-hourly.html"
    sandbox="allow-scripts allow-downloads"
    referrerPolicy="no-referrer"
    loading="eager"
    className="block w-full border-0"
    style={{height:frameHeight}}
   />
  </div>
 </InsightsShell>
}
