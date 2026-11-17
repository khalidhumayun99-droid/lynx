import {clientContributors,dateRange,forecastMonth,groupPace,previousWindow,
 rollingWindow,summarizeComparison} from './compare-model.ts'
import type {InsightsSnapshot} from './demo'

/** CHUCK-owned, already-authorized private snapshot only. Never use this model
 * with the anonymous /api/chuck-leaderboard response (which excludes clients).
 */
export function buildGeneralClientReport(snapshot:InsightsSnapshot){
 const asOf=snapshot.asOf.slice(0,10)
 const month=asOf.slice(0,7)
 const current=dateRange(month+'-01',asOf),prior=previousWindow(current)
 const contribution=clientContributors(snapshot.records,current,prior)
 const sourceFresh=snapshot.dataQuality?.forecastReady===true
 const rows=contribution.items.map((entry,index)=>{
  const stats=summarizeComparison(snapshot.records,{
   entity:'client',value:entry.client,current,prior
  })
  const forecast=forecastMonth({asOf,month,monthToDateQbos:entry.total,sourceFresh})
  return {
   rank:index+1,client:entry.client,total:entry.total,
   meetings:stats.current.meetings,ndas:stats.current.ndas,rfqs:stats.current.rfqs,
   pacePerDay:stats.current.pacePerWorkingDay,
   priorQbos:stats.prior.total,priorPace:stats.prior.pacePerWorkingDay,
   changePercent:stats.change.percent,changeAbsolute:stats.change.absolute,
   sharePercent:entry.sharePercent,projectedMonthEnd:forecast.projectedTotal
  }
 })
 return {asOf,month,current,prior,rows,allQbos:contribution.allQbos,
  unattributed:contribution.unattributed,scope:snapshot.privacy?.scope||'unknown'}
}
export function clientDailyTrend(snapshot:InsightsSnapshot,client:string){
 if(!client.trim())return []
 const range=rollingWindow(snapshot.asOf.slice(0,10),14)
 return groupPace(snapshot.records,range,'day',{entity:'client',value:client})
}
/** Simple weekday-only rate, not a staffing/leave-adjusted productivity score. */
export function measuredPace(qbos:number,elapsedWorkdays:number,totalWorkdays:number,forecastReady:boolean){
 if(!Number.isSafeInteger(qbos)||qbos<0||!Number.isSafeInteger(elapsedWorkdays)||
   elapsedWorkdays<1||!Number.isSafeInteger(totalWorkdays)||totalWorkdays<elapsedWorkdays)
  return {pacePerDay:null,projectedMonthEnd:null}
 const pacePerDay=Math.round(qbos/elapsedWorkdays*100)/100
 const projectedMonthEnd=forecastReady&&elapsedWorkdays>=3?
  Math.round(qbos/elapsedWorkdays*totalWorkdays):null
 return {pacePerDay,projectedMonthEnd}
}
