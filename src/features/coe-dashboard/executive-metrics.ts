export type PeriodPreset='today'|'yesterday'|'week'|'lastWeek'|'month'|'lastMonth'|'custom'
export type ComparisonMode='auto'|'previous'|'alignedMonth'|'lastMonth'|'custom'|'none'
export type Granularity='daily'|'weekly'|'monthly'
export type DateRange=[string,string]
export type ResearchMetric={sheets:number;contacts:number;newContacts:number;domains:number;newDomains:number}
export type TrendBucket=ResearchMetric&{start:string;end:string;accountQbos:number;accounts:number;linkedWorkbooks:number}
export type Trends=Record<Granularity,TrendBucket[]>
export type Coverage={periodWorkbooks?:number;periodWorkbooksWithVerifiedClient?:number;periodWorkbooksWithKnownOwner?:number;selectedWorkbooks:number;selectedWorkbooksWithVerifiedClient:number;selectedWorkbooksWithKnownOwner:number}
export type ExecutiveData={start:string;end:string;totals:ResearchMetric&{existingContacts:number;accountQbos:number};accuracy:Coverage;trends?:Trends;accountResearch?:Array<ResearchMetric&{id:number;name:string}>;members:Array<ResearchMetric&{id:number|null;name:string;accountQbos:number}>;clients:Array<{id:number;name:string;accountOwnerName:string;accountOwnerId:number;accountQbos:number}>;campaigns:Array<ResearchMetric&{clientId:number|null;client:string;campaign:string}>;sharing:{recordedSdrShares:number|null};health:{qfrStatus:string|null;lastQfrRefresh:string|null};comparison?:ExecutiveData}
export const todayCT=()=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'America/Chicago',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day}
export const shiftDate=(d:string,n:number)=>{const x=new Date(d+'T00:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)}
export const periodDays=([start,end]:DateRange)=>Math.round((Date.parse(end)-Date.parse(start))/86400000)+1
const monthStart=(day:string)=>day.slice(0,7)+'-01'
const priorMonth=(day:string):DateRange=>{const end=shiftDate(monthStart(day),-1);return [monthStart(end),end]}
export function presetRange(p:PeriodPreset,now=todayCT()):DateRange{
 const sun=shiftDate(now,-new Date(now+'T00:00:00Z').getUTCDay())
 switch(p){case'today':return[now,now];case'yesterday':return[shiftDate(now,-1),shiftDate(now,-1)];case'week':return[sun,now];case'lastWeek':return[shiftDate(sun,-7),shiftDate(sun,-1)];case'lastMonth':return priorMonth(now);default:return[monthStart(now),now]}
}
export function validPeriod([s,e]:DateRange,now=todayCT()){const valid=(v:string)=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;return valid(s)&&valid(e)&&s<=e&&e<=now&&periodDays([s,e])<=93}
export function comparisonRange(mode:ComparisonMode,preset:PeriodPreset,range:DateRange,custom:DateRange):DateRange|null{
 if(mode==='none')return null
 if(mode==='custom')return custom
 const [start,end]=range
 if(mode==='auto')mode=preset==='month'?'alignedMonth':preset==='lastMonth'?'lastMonth':'previous'
 const [ps,pe]=priorMonth(start)
 if(mode==='lastMonth')return[ps,pe]
 if(mode==='alignedMonth'){
  // Match elapsed dates within the preceding calendar month, clamping its last day.
  const offset=Number(start.slice(-2))-1,begin=shiftDate(ps,Math.min(offset,periodDays([ps,pe])-1))
  const finish=shiftDate(begin,periodDays(range)-1)
  return[begin,finish>pe?pe:finish]
 }
 return[shiftDate(start,-periodDays(range)),shiftDate(start,-1)]
}
export function delta(current:number,prior:number|null){if(prior===null)return null;return{absolute:current-prior,percent:prior===0?null:100*(current-prior)/prior}}
export function completeIdentity(c:Coverage,kind:'client'|'owner'){
 const n=c.periodWorkbooks,known=kind==='client'?c.periodWorkbooksWithVerifiedClient:c.periodWorkbooksWithKnownOwner
 return typeof n==='number'&&typeof known==='number'&&n===known
}
export const ratio=(n:number,d:number)=>d>0?100*n/d:null
export function scopeComparable(current:Coverage,previous:Coverage,client:boolean,owner:boolean){return(!client||(completeIdentity(current,'client')&&completeIdentity(previous,'client')))&&(!owner||(completeIdentity(current,'owner')&&completeIdentity(previous,'owner')))}
