import type { OperationsAccount, OperationsSheet } from '../operations/api'

/** Delivery throughput, never QBO performance. */
export type AtlAccount = Pick<OperationsAccount, 'account_id' | 'client_name' | 'atl_name'>
export type AtlSheet = Pick<OperationsSheet,'workbook_id' | 'account_id' | 'atl_name' | 'mapping_status' | 'processed_at' | 'total_leads' | 'sdr_sharing_status' | 'client_verification_status'>
export type AtlClusterRow = {
  atl: string; accounts: number; accountNames: string[]; workbooks: number; previousWorkbooks: number;
  leads: number; shared: number; verified: number; awaitingReply: number; notShared: number;
  workbooksPerDay: number; daily: {date: string; workbooks: number}[]
}
export type AtlClusterOverview = {
  days: number; from: string; through: string; previousFrom: string; previousThrough: string;
  clusters: AtlClusterRow[]; unattributedWorkbooks: number
}
const dateParts = new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'})
function indiaDay(date: Date): string | null {
  if (Number.isNaN(date.getTime())) return null
  const parts=dateParts.formatToParts(date)
  const read=(name:string)=>parts.find(p=>p.type===name)?.value ?? ''
  return read('year')+'-'+read('month')+'-'+read('day')
}
function dateShift(day:string,offset:number):string {
  return new Date(Date.parse(day+'T00:00:00Z')+offset*86400000).toISOString().slice(0,10)
}
function sheetDay(value:string|null|undefined):string|null {
  if(!value)return null
  return indiaDay(new Date(value))
}
export function buildAtlClusterOverview(accounts:readonly AtlAccount[],sheets:readonly AtlSheet[],now:Date=new Date(),days:7|30=7):AtlClusterOverview {
  const through=indiaDay(now)
  if(!through)throw new Error('Invalid date')
  const from=dateShift(through,-days+1),previousFrom=dateShift(from,-days),previousThrough=dateShift(from,-1)
  const byAccount=new Map<string,AtlAccount>(),byAtl=new Map<string,AtlClusterRow>()
  for(const account of accounts) {
    if(!account.account_id||byAccount.has(account.account_id))continue
    byAccount.set(account.account_id,account)
    const atl=account.atl_name?.trim()
    if(!atl)continue
    if(!byAtl.has(atl))byAtl.set(atl,{
      atl,accounts:0,accountNames:[],workbooks:0,previousWorkbooks:0,
      leads:0,shared:0,verified:0,awaitingReply:0,notShared:0,workbooksPerDay:0,
      daily:Array.from({length:days},(_,i)=>({date:dateShift(from,i),workbooks:0}))
    })
    const group=byAtl.get(atl)!
    group.accounts+=1
    group.accountNames.push(account.client_name)
  }
  let unattributedWorkbooks=0
  const deduped=new Set<string>()
  for(const sheet of sheets) {
    if(!sheet.workbook_id||deduped.has(sheet.workbook_id))continue
    deduped.add(sheet.workbook_id)
    const day=sheetDay(sheet.processed_at)
    if(!day||day<previousFrom||day>through)continue
    const current=day>=from
    const owner=sheet.account_id?byAccount.get(sheet.account_id):null
    const atl=owner?.atl_name?.trim()
    if(sheet.mapping_status!=='MATCHED'||!atl||!sheet.atl_name?.trim()||atl!==sheet.atl_name.trim()) {
      if(current)unattributedWorkbooks+=1
      continue
    }
    const group=byAtl.get(atl)
    if(!group){if(current)unattributedWorkbooks+=1;continue}
    if(!current){group.previousWorkbooks+=1;continue}
    group.workbooks+=1
    group.leads+=Number.isFinite(sheet.total_leads)?Math.max(0,sheet.total_leads):0
    if(sheet.sdr_sharing_status==='SHARED')group.shared+=1
    if(sheet.sdr_sharing_status==='NOT_SHARED')group.notShared+=1
    if(sheet.client_verification_status==='APPROVED')group.verified+=1
    if(sheet.client_verification_status==='AWAITING_REPLY')group.awaitingReply+=1
    const bucket=group.daily.find(x=>x.date===day)
    if(bucket)bucket.workbooks+=1
  }
  const clusters=[...byAtl.values()]
  for(const group of clusters){
    group.workbooksPerDay=group.workbooks/days
    group.accountNames.sort((a,b)=>a.localeCompare(b))
  }
  clusters.sort((a,b)=>a.atl.localeCompare(b.atl))
  return {days,from,through,previousFrom,previousThrough,clusters,unattributedWorkbooks}
}
export type QboPace={target:number|null;remaining:number|null;requiredPerDay:number|null;projected:number|null;onTrack:boolean|null}
export function calculateQboPace(actual:number,target:number|null,elapsedDays:number,totalDays:number):QboPace {
  if(target===null||!Number.isFinite(target)||target<0||!Number.isFinite(actual)||actual<0||
      !Number.isInteger(elapsedDays)||elapsedDays<1||!Number.isInteger(totalDays)||totalDays<1||elapsedDays>totalDays)
    return {target:null,remaining:null,requiredPerDay:null,projected:null,onTrack:null}
  const projected=actual/elapsedDays*totalDays
  const remaining=Math.max(0,target-actual)
  const daysLeft=totalDays-elapsedDays
  return {target,remaining,requiredPerDay:daysLeft>0?remaining/daysLeft:null,projected,onTrack:projected>=target}
}
