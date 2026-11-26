/** PM calendar always uses Central Time, never QBO booked_date. */
export type PmPreset='today'|'tomorrow'|'yesterday'|'this_week'|'last_week'|'next_week'|'custom'
export const shiftDate=(day:string,days:number)=>{
 const d=new Date(day+'T12:00:00.000Z')
 if(!Number.isFinite(d.getTime()))return day
 d.setUTCDate(d.getUTCDate()+days)
 return d.toISOString().slice(0,10)
}
export const currentCtDate=(now:Date=new Date())=>{
 const parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/Chicago',
  year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now)
 const read=(part:string)=>parts.find(x=>x.type===part)?.value||''
 return read('year')+'-'+read('month')+'-'+read('day')
}
export const rangeForPreset=(preset:PmPreset,today:string=currentCtDate())=>{
 if(preset==='yesterday')return {from:shiftDate(today,-1),to:shiftDate(today,-1)}
 if(preset==='tomorrow')return {from:shiftDate(today,1),to:shiftDate(today,1)}
 if(preset==='today')return {from:today,to:today}
 const day=new Date(today+'T12:00:00.000Z').getUTCDay()
 const monday=shiftDate(today,-((day+6)%7))
 const mondayOffset=preset==='last_week'?-7:preset==='next_week'?7:0
 const from=shiftDate(monday,mondayOffset)
 return {from,to:shiftDate(from,6)}
}
export const rangeLength=(from:string,to:string)=>{
 const start=Date.parse(from+'T12:00:00Z'),end=Date.parse(to+'T12:00:00Z')
 if(!Number.isFinite(start)||!Number.isFinite(end))return 1
 return Math.min(366,Math.max(1,Math.round((end-start)/86400000)+1))
}
export const shiftRange=(from:string,to:string,days:number)=>({
 from:shiftDate(from,days),to:shiftDate(to,days)
})
