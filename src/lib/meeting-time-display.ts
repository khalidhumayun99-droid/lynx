/** Presentation only: preserve wall-clock time zones and sort real clock values. */
export function meetingClockMinutes(value:unknown):number|null{
 if(typeof value!=='string')return null
 const t=/^(\d{1,2}):([0-5]\d)(?::[0-5]\d(?:\.\d+)?)?(?:\s+(AM|PM))?$/i.exec(value.trim())
 if(!t)return null
 let h=Number(t[1])
 const marker=t[3]?.toUpperCase()
 if(marker){if(h<1||h>12)return null;h=h%12+(marker==='PM'?12:0)}
 else if(h>23)return null
 return h*60+Number(t[2])
}
export function formatMeetingClock(value:unknown):string|null{
 const m=meetingClockMinutes(value)
 return m===null?null:(Math.floor(m/60)%12||12)+':'+String(m%60).padStart(2,'0')+' '+(m<720?'AM':'PM')
}
export function formatMeetingWallDateTime(value:unknown):string|null{
 if(typeof value!=='string')return null
 const match=/^(\d{4}-\d{2}-\d{2})[T ](.+)$/.exec(value.trim())
 if(!match)return null
 const clock=formatMeetingClock(match[2])
 return clock?match[1]+' · '+clock:null
}
export function formatMeetingInstant(value:unknown,timeZone:string):string|null{
 if(typeof value!=='string'||!/(?:Z|[+-]\d{2}:?\d{2})$/i.test(value))return null
 const instant=Date.parse(value)
 return Number.isFinite(instant)?new Intl.DateTimeFormat('en-US',{timeZone,year:'numeric',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',hour12:true}).format(instant):null
}
type Slot={date:unknown;time:unknown;id:unknown}
const day=(v:unknown)=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)?v:null
/** Date then chronological time; unknown times last per date even when descending. */
export function compareMeetingSlots(a:Slot,b:Slot,direction:1|-1=1){
 const ad=day(a.date),bd=day(b.date)
 if(ad===null&&bd!==null)return 1
 if(bd===null&&ad!==null)return -1
 if(ad!==bd)return String(ad).localeCompare(String(bd))*direction
 const at=meetingClockMinutes(a.time),bt=meetingClockMinutes(b.time)
 if(at===null&&bt!==null)return 1
 if(bt===null&&at!==null)return -1
 if(at!==null&&bt!==null&&at!==bt)return (at-bt)*direction
 return String(a.id).localeCompare(String(b.id),undefined,{numeric:true})
}
