import type {CampaignDetail,EvidenceEntry,EvidenceSnapshot} from './campaign-client.ts';
import {studioDate} from './campaign-studio-model.ts';
import {legacyCycles} from '../../integrations/operations/campaign-continuation.ts';

export type OutcomeGroup={date:string|null;entries:EvidenceEntry[];qualifying:number;unresolved:number};
/** Only the explicitly attributed canonical records are eligible. Missing or
 * invalid achievement dates stay in a separate unplaced group; do not infer
 * dates from mapping timestamps, booked dates, or launch. */
export function groupCampaignOutcomes(snapshot:EvidenceSnapshot|null):OutcomeGroup[]{
 const groups=new Map<string|null,OutcomeGroup>();
 const seen=new Set<number>();
 for(const entry of snapshot?.entries??[]){
  if(entry.link.evidenceKind!=='QBO'||seen.has(entry.link.sourceId))continue;
  seen.add(entry.link.sourceId);
  const date=studioDate(entry.source?.date);
  const g=groups.get(date)??{date,entries:[],qualifying:0,unresolved:0};
  g.entries.push(entry);
  if(entry.source?.eligible===true&&date)g.qualifying++;
  if(!entry.source)g.unresolved++;
  groups.set(date,g);
 }
 return [...groups.values()].sort((a,b)=>(a.date??'9999-12-31').localeCompare(b.date??'9999-12-31'));
}
export function outcomeCountLabel(g:OutcomeGroup){return g.entries.length+' mapped · '+(g.unresolved?'qualification incomplete':g.qualifying+' qualifying')}
export type JourneyCycle={key:string;label:string;start:string|null;through:string|null;decision:string|null;note:string};
export function journeyCycles(detail:CampaignDetail):{cycles:JourneyCycle[];unavailable:boolean}{
 if(detail.schedule)return {unavailable:false,cycles:detail.schedule.cycles.map(({cycle:c})=>({key:'schedule:'+c.cycleNumber,label:c.cycleNumber===1?'Original cycle':'Extension '+(c.cycleNumber-1),start:studioDate(c.startDate),through:studioDate(c.reviews.at(-1)?.forecastDue),decision:c.reviews.at(-1)?.status==='COMPLETED'?c.reviews.at(-1)?.decision??null:null,note:c.deliveries.filter(d=>d.status==='COMPLETED').length+' / '+c.deliveries.length+' deliveries complete'}))};
 try{return {unavailable:false,cycles:legacyCycles(detail.campaign.payload.continuationV1).map(c=>({key:'legacy:'+c.number,label:'Extension '+c.number,start:c.start,through:c.through,decision:c.review?.decision??null,note:c.weeks+' weeks · brief v'+c.strategyVersion}))}}catch{return {cycles:[],unavailable:true}}
}
/** Display actual direct workflow edges, reducing redundant transitive edges
 * when no responsibility is selected. The server remains the source of truth. */
export function conciseJourneyEdges(edges:{from:string;to:string}[]){
 return edges.filter((edge,i)=>{
  const seen=new Set<string>([edge.from]),queue=[edge.from];
  while(queue.length){const from=queue.shift()!;for(const [j,e] of edges.entries()){if(i===j||e.from!==from)continue;if(e.to===edge.to)return false;if(!seen.has(e.to)){seen.add(e.to);queue.push(e.to)}}}
  return true;
 });
}
export function journeyCurve(ax:number,ay:number,bx:number,by:number,vertical=false){
 const points=Array.from({length:25},(_,i)=>{const t=i/24,s=t*t*t*(10+t*(-15+6*t));return (ax+(bx-ax)*(vertical?s:t)).toFixed(1)+' '+(ay+(by-ay)*(vertical?t:s)).toFixed(1)});
 return 'M '+points.join(' L ');
}
