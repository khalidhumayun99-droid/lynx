import {useEffect,useMemo,useRef,useState} from 'react'
import {useOgAppearance} from '../lynx-og/appearance'
import {sagiAppearanceMessage} from '../lynx-og/workspace-palette'
import {InsightsShell} from '../sdr-insights/shell'

type Bucket={d:string;h:number;w:string;s:string;p:string;cl:string;n:number}
type Feed={status:'loading'|'ok'|'error';rows:Bucket[];label:string;truncated?:boolean}
const empty:Feed={status:'loading',rows:[],label:'Connecting to CHUCK · no sample data'}
const stamp=(d:Date)=>d.toISOString().slice(0,10)

/** SAGI is separate from QBO. The sandbox receives aggregate-only data by postMessage. */
export function SagiCallingInsightsPage(){
 const iframeRef=useRef<HTMLIFrameElement>(null)
 const {prefs}=useOgAppearance()
 const theme=useMemo(()=>sagiAppearanceMessage(prefs),[prefs])
 const [frameHeight,setFrameHeight]=useState(1700)
 const [feed,setFeed]=useState<Feed>(empty)
 useEffect(()=>{
  const ctrl=new AbortController()
  const now=new Date(),from=stamp(new Date(now.getTime()-30*86400000)),to=stamp(now)
  const url='/api/sagi/aggregates?from='+from+'&to='+to
  ;(async()=>{
   try{
    const response=await fetch(url,{signal:ctrl.signal,credentials:'omit',cache:'no-store'})
    if(!response.ok)throw Error('SAGI API unavailable')
    const data:unknown=await response.json()
    const source=data as {ok?:boolean;schema?:string;rows?:Bucket[];truncated?:boolean}
    if(source?.ok!==true||source.schema!=='SAGI_CALLING_AGGREGATES/v1'||!Array.isArray(source.rows))
      throw Error('Invalid SAGI response')
    if(!ctrl.signal.aborted)setFeed({
     status:'ok',rows:source.rows,truncated:source.truncated===true,
     label:source.rows.length?'CHUCK D1 · SAGI source clock':'No synchronized SAGI calls yet'
    })
   }catch{
    if(!ctrl.signal.aborted)setFeed({status:'error',rows:[],
      label:'SAGI data unavailable · sample counts disabled'})
   }
  })()
  return ()=>ctrl.abort()
 },[])
 const sendFeed=(current:Feed)=>{
  iframeRef.current?.contentWindow?.postMessage({kind:'SAGI_FEED',...current},'*')
 }
 const sendTheme=()=>iframeRef.current?.contentWindow?.postMessage(theme,'*')
 useEffect(()=>{sendFeed(feed)},[feed])
 useEffect(()=>{sendTheme()},[theme])
 useEffect(()=>{
  const onMessage=(event:MessageEvent)=>{
   if(event.source!==iframeRef.current?.contentWindow)return
   if(event.data?.kind==='SAGI_FRAME_READY'){sendFeed(feed);sendTheme();return}
   if(event.data?.kind!=='SAGI_EMBED_HEIGHT')return
   const h=Number(event.data?.height)
   if(Number.isFinite(h)&&h>=400&&h<=12000)setFrameHeight(Math.ceil(h)+4)
  }
  window.addEventListener('message',onMessage)
  return ()=>window.removeEventListener('message',onMessage)
 },[feed,theme])
 return <InsightsShell title="SAGI · Calling Insights" eyebrow="SDR WORKSPACE · CALL ANALYTICS">
  <div className="og-sagi-frame overflow-hidden rounded-2xl border border-[#e3e9f2] bg-white shadow-[0_5px_21px_rgba(19,38,68,0.045)]">
   <iframe ref={iframeRef} title="SAGI hourly outbound calls and dispositions dashboard"
    src={import.meta.env.BASE_URL+'sagi-hourly.html'} sandbox="allow-scripts allow-downloads"
    referrerPolicy="no-referrer" loading="eager" className="block w-full border-0"
    style={{height:frameHeight}} onLoad={()=>{sendFeed(feed);sendTheme()}} />
  </div>
 </InsightsShell>
}
