/** Read-only Ops Hub adapter for newly activated central clients.
 * Existing legacy accounts keep their original account IDs and history.
 * Never infer a client identity from a name or filename.
 * This adapter is only for clients enrolled by the new canonical D1 triggers.
 */
import type {CampaignClient} from './campaign-client';
import type {OperationsAccount} from './api';

export const AUTO_CLIENT_ENROLLMENT_SOURCE='auto_client_registry_active_20261127';

export function appendNewlyOnboardedAccounts(
 legacy:readonly OperationsAccount[],verified:readonly CampaignClient[]
):OperationsAccount[]{
 const oldIds=new Set(legacy.map(a=>a.account_id));
 const newRows:OperationsAccount[]=[];
 for(const item of verified){
  if(item.enrollment_source!==AUTO_CLIENT_ENROLLMENT_SOURCE)continue;
  if(!Number.isSafeInteger(item.client_id)||item.client_id<=0)continue;
  if(typeof item.client_name!=='string'||!item.client_name.trim())continue;
  const accountId='central_'+item.client_id;
  if(oldIds.has(accountId))continue;
  oldIds.add(accountId);
  newRows.push({
   account_id:accountId,client_id:item.client_id,source:'AUTO_ENROLLED',
   client_name:item.client_name,
   sir_name:item.coe_name?.trim()||'Not assigned',
   atl_name:item.atl_name?.trim()||'Not assigned',
   next_delivery_due_date:null,delivery_schedule_note:null,record_version:0
  });
 }
 // Keep the legacy list unchanged; the view of the new clients is strictly additive.
 return [...legacy,...newRows];
}
