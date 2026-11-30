import {sortRanking,type SortDirection} from './ranking.ts'
export type ResearchMetrics={sheets:number;contacts:number;newContacts:number;domains:number;newDomains:number}
export type AccountResearch=ResearchMetrics&{id:number;name:string}
export type AssignedAccount={id:number;name:string;accountOwnerId:number;accountOwnerName:string;accountQbos:number}
export type AccountInsight=AccountResearch&{accountOwnerName:string|null;accountQbos:number|null}
export type AccountMetric='contacts'|'newContacts'|'domains'|'newDomains'|'sheets'|'accountQbos'
export const accountMetricLabels:Record<AccountMetric,string>={contacts:'Contacts processed',newContacts:'New contacts',domains:'Companies covered',newDomains:'New bridge domains',sheets:'Workbooks processed',accountQbos:'Assigned account QBOs'}
export function mergeAccountInsights(research:AccountResearch[],assigned:AssignedAccount[]):AccountInsight[]{
 const result=new Map<number,AccountInsight>()
 for(const row of research)result.set(row.id,{...row,accountOwnerName:null,accountQbos:null})
 for(const account of assigned){
  const existing=result.get(account.id)
  result.set(account.id,{...(existing??{id:account.id,name:account.name,sheets:0,contacts:0,newContacts:0,domains:0,newDomains:0}),accountOwnerName:account.accountOwnerName,accountQbos:account.accountQbos})
 }
 return [...result.values()]
}
export function rankAccounts(rows:AccountInsight[],metric:AccountMetric,direction:SortDirection='desc'):AccountInsight[]{return sortRanking(rows,r=>r[metric],direction,r=>r.name)}
