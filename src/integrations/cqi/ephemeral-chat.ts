/**
 * Fixed 15-minute browser-tab chat lifetime. No storage, cookies, persistent
 * server-side session, broadcast channel, local history or shared tab state.
 * Background-tab timers may be paused: the UI also checks on visibility return.
 */
export const SDR_CHAT_TTL_MS=15*60*1000

export type ChatClock={
  now:()=>number
  schedule:(callback:()=>void,delayMs:number)=>number
  cancel:(timer:number)=>void
}
const browserClock:ChatClock={
  now:()=>Date.now(),
  schedule:(callback,delay)=>window.setTimeout(callback,delay),
  cancel:timer=>window.clearTimeout(timer)
}

export function startEphemeralChat(
  clearChat:()=>void,
  clock:ChatClock=browserClock
){
  let active=true
  let deadline=clock.now()+SDR_CHAT_TTL_MS
  let timer:number

  function arm():void{
    if(!active)return
    timer=clock.schedule(()=>{
      if(!active)return
      if(clock.now()>=deadline){
        deadline=clock.now()+SDR_CHAT_TTL_MS
        clearChat()
      }
      arm()
    },Math.max(1,deadline-clock.now()))
  }
  function renew():void{
    if(!active)return
    clock.cancel(timer)
    deadline=clock.now()+SDR_CHAT_TTL_MS
    arm()
  }
  function ensureFresh():boolean{
    if(!active)return false
    if(clock.now()<deadline)return true
    renew()
    clearChat()
    return false
  }
  function destroy():void{
    if(!active)return
    active=false
    clock.cancel(timer)
  }
  arm()
  return {renew,ensureFresh,destroy}
}
