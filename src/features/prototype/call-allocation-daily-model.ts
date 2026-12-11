/** Rolling operational allocation: no capacity, productivity or performance metrics. */
import {validCount,validId} from './call-allocation-model.ts'
export type LeaveEntry={onLeave:boolean;actorId:number;at:string}
export type OverrideEntry={calls:number;actorId:number;at:string}
export type LeaveDates=Record<string,LeaveEntry>
export type DailyOverrides=Record<string,Record<string,OverrideEntry>>
export type DailyPerson={id:number;name:string;leave:Record<string,boolean>}
export type DailyClient={id:number;name:string;editable:boolean}
export type DailyRow={clientId:number;sdrId:number;standardCalls:number;overrides:Record<string,number>;editable:boolean}
export type DailyPlan={ok:true;version:number;viewerId:number;canEdit:boolean;today:string;days:string[];people:DailyPerson[];clients:DailyClient[];rows:DailyRow[]}
export type LeaveChange={sdrId:number;date:string;onLeave:boolean}
export type OverrideChange={clientId:number;sdrId:number;date:string;calls:number|null}
export type DailyPatch={expectedVersion:number;leaves:LeaveChange[];allocations:OverrideChange[]}
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v)
export function rollingDays(today:string){return [0,1,2].map(n=>new Date(Date.parse(today+'T00:00:00Z')+n*86400000).toISOString().slice(0,10))}
function audited(v:Record<string,unknown>){return validId(v.actorId)&&typeof v.at==='string'&&Number.isFinite(Date.parse(v.at))}
export function rollingLeaves(raw:string,days:string[]):LeaveDates{
 const v:unknown=JSON.parse(raw);if(!object(v))throw Error('Invalid stored leave dates')
 const out:LeaveDates={}
 for(const day of days){if(!Object.hasOwn(v,day))continue;const x=v[day];if(!object(x)||typeof x.onLeave!=='boolean'||!audited(x))throw Error('Invalid stored leave date');out[day]=x as LeaveEntry}
 return out
}
export function rollingOverrides(raw:string,days:string[]):DailyOverrides{
 const v:unknown=JSON.parse(raw);if(!object(v))throw Error('Invalid stored daily overrides')
 const out:DailyOverrides={}
 for(const day of days){if(!Object.hasOwn(v,day))continue;const x=v[day];if(!object(x)||Object.keys(x).length>500)throw Error('Invalid stored daily override')
  const next:Record<string,OverrideEntry>={}
  for(const [id,entry] of Object.entries(x)){if(!/^[1-9]\d*$/.test(id)||!validId(Number(id))||!object(entry)||!validCount(entry.calls)||!audited(entry))throw Error('Invalid stored daily override');next[id]=entry as OverrideEntry}
  if(Object.keys(next).length)out[day]=next
 }
 return out
}
export const dailyRowKey=(clientId:number,sdrId:number)=>clientId+':'+sdrId
export const dailyCalls=(r:DailyRow,day:string)=>r.overrides[day]??r.standardCalls
export function applyDailyPatch(base:DailyPlan,patch:DailyPatch):DailyPlan{
 const next=structuredClone(base)
 for(const change of patch.leaves){const person=next.people.find(p=>p.id===change.sdrId);if(!person||!next.days.includes(change.date))throw Error('Invalid leave edit');person.leave[change.date]=change.onLeave}
 for(const change of patch.allocations){const client=next.clients.find(c=>c.id===change.clientId);if(!client?.editable||!next.people.some(p=>p.id===change.sdrId)||!next.days.includes(change.date)||change.calls!==null&&!validCount(change.calls))throw Error('Invalid daily allocation')
  let row=next.rows.find(r=>r.clientId===change.clientId&&r.sdrId===change.sdrId)
  if(!row){row={clientId:change.clientId,sdrId:change.sdrId,standardCalls:0,overrides:{},editable:true};next.rows.push(row)}
  if(!row.editable)throw Error('Daily allocation outside your scope')
  if(change.calls===null)delete row.overrides[change.date];else row.overrides[change.date]=change.calls
 }
 next.rows=next.rows.filter(r=>r.standardCalls>0||Object.keys(r.overrides).length>0)
 return next
}
