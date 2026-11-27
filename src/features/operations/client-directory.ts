/** Canonical client directory projection for the Ops Hub.
 * The API already enforces employee scope. Never infer or join legacy Cleaner
 * account records by client name, file name, or display-name similarity.
 */
import type {CampaignClient} from './campaign-client';

export function canonicalDirectory(clients:readonly CampaignClient[]):CampaignClient[]{
 const seen=new Set<number>();
 const output:CampaignClient[]=[];
 for(const value of clients){
  if(!Number.isSafeInteger(value.client_id)||value.client_id<=0||
   typeof value.client_name!=='string'||value.client_name.trim().length===0||
   seen.has(value.client_id))continue;
  seen.add(value.client_id);
  output.push({...value,client_name:value.client_name.trim()});
 }
 return output.sort((a,b)=>a.client_name.localeCompare(b.client_name)||a.client_id-b.client_id);
}
