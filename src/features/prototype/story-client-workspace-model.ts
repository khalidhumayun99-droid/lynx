/** URL identity is navigation only; the server authenticates each read/write. */
export const CLIENT_VIEWS=[['overview','Overview'],['campaigns','Campaigns'],['qbos','Performance'],['intelligence','Intelligence'],['activity','Operations']] as const;
export type ClientView=typeof CLIENT_VIEWS[number][0];
export function clientWorkspaceView(value:string|null):ClientView{return CLIENT_VIEWS.some(([key])=>key===value)?value as ClientView:'overview'}
export const campaignIdFromQuery=(value:string|null)=>value&&/^[1-9]\d*-\d{2}-\d{2}-\d{4}(?:-\d{2})?$/.test(value)&&Number.isSafeInteger(Number(value.split('-')[0]))?value:null;
export function clientIdFromCampaign(id:string):number|null{return campaignIdFromQuery(id)?Number(id.split('-')[0]):null}
export function storyClientHref(clientId:number,view:ClientView='overview',search='',campaign?:string){
 if(!Number.isSafeInteger(clientId)||clientId<=0)return '/story/work/campaigns';
 const q=new URLSearchParams(search);q.delete('view');q.delete('campaign');q.delete('client');q.delete('role');q.delete('person');
 if(view!=='overview')q.set('view',view);
 if(view==='campaigns'&&campaign&&clientIdFromCampaign(campaign)===clientId)q.set('campaign',campaign);
 return '/story/client/'+clientId+(q.size?'?'+q.toString():'');
}
export function storyCampaignHref(id:string){const clientId=clientIdFromCampaign(id);return clientId===null?'/story/work/campaigns':storyClientHref(clientId,'campaigns','',id)}
