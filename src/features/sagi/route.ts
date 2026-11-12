/** Password-free SAGI is separate from CHUCK QBO Insights. */
export const SAGI_CALLING_ROUTE='/Insights/sdr/CallInsights/SAGI'
const normalized=(path:string)=>String(path||'').replace(/\/+$/,'').toLowerCase()
export function isSagiCallingRoute(path:string){return normalized(path)===normalized(SAGI_CALLING_ROUTE)}
export function isPeopleClusterRoute(path:string){
 const p=normalized(path)
 if(p.startsWith('/insights/sdr/callinsights/'))return false
 return p==='/insights/sdrs'||p.startsWith('/insights/sdr/')||p.startsWith('/insights/clusters')||p.startsWith('/insights/meetings')
}
