/** Navigation is presentation only. Server routes and release flags remain authoritative. */
export type Category='Core Work'|'Intelligence'|'Performance'|'Team & Control'|'Personal'
export type Destination={href:string;title:string;description:string;category:Category}
export type Identity={id:string;name:string;role:string;admin:boolean;readOnly:boolean}
export const CATEGORIES:Category[]=['Core Work','Intelligence','Performance','Team & Control','Personal']
export const HOME:Destination={href:'/MyWorkspace',title:'My Workspace',description:'Your verified identity and available workspaces.',category:'Personal'}
export const LEGACY_SELECTOR:Destination={href:'/Workspaces',title:'Workspace selector',description:'Return to the existing workspace chooser.',category:'Personal'}
export const LEGACY_TOOLS:Destination[]=[
 {href:'/DomainEngine',title:'Domain Engine',description:'Prospecting intelligence and domain operations.',category:'Core Work'},
 {href:'/history',title:'History',description:'Previous domain checks and exports.',category:'Core Work'},
 {href:'/clients',title:'Clients',description:'Client accounts and ownership.',category:'Core Work'},
 {href:'/campaigns',title:'Campaigns',description:'Campaigns and target lists.',category:'Core Work'},
 {href:'/suppression',title:'Suppression',description:'Existing Do Not Prospect lists.',category:'Core Work'},
 {href:'/qbo',title:'QBO records',description:'Existing Domain Engine QBO exclusions.',category:'Core Work'},
 {href:'/analytics',title:'Analytics',description:'Domain Engine yield and overlap.',category:'Performance'},
 {href:'/MarketIntelligence',title:'Market Intelligence',description:'Research and evidence.',category:'Intelligence'},
 {href:'/market-analytics',title:'Market Analytics',description:'Market research analytics.',category:'Intelligence'},
 {href:'/COEOps',title:'Operations Hub',description:'Existing COE operations workspace; access checked on entry.',category:'Core Work'},
 {href:'/SDRChat',title:'SDR Chat',description:'Existing SDR conversational workspace.',category:'Core Work'},
]
export const SDR_HUB:Destination={href:'/SDR/Workspaces',title:'SDR workspace',description:'Open existing SDR tools and insights.',category:'Core Work'}
export function employeeDestinations(person:Identity,sdrtlAccess:boolean):Destination[]{
 const list:Destination[]=[HOME]
 if(person.role==='sdr')list.push(SDR_HUB)
 if(person.role==='atl'||person.role==='tl')list.push({href:'/Insights',title:'Team insights',description:'Open the existing authenticated team dashboards.',category:'Performance'})
 if(['coe_atl','coe_tl','atl','tl'].includes(person.role))list.push(LEGACY_TOOLS.find(x=>x.href==='/COEOps')!)
 if(sdrtlAccess)list.push({href:'/SDRTL',title:'SDR TL Control Center',description:'Private SDR management, client plans and QBO inspection.',category:'Team & Control'})
 if(person.admin||person.readOnly)list.push({href:'/AdminControl',title:person.readOnly?'Management view':'Admin Control',description:person.readOnly?'Read-only operational oversight.':'Permission-controlled administrative views.',category:'Team & Control'})
 if(person.admin&&!person.readOnly)list.push({href:'/Insights/admin',title:'Employee directory',description:'Existing authenticated administrative roster.',category:'Team & Control'})
 return list
}
/** Preserve the old dock only in legacy SIR mode. Do not infer new grants from a workspace selection. */
export function legacyDestinations(mode:'sir'|'sdr'|null):Destination[]{
 if(mode==='sdr')return [HOME,LEGACY_SELECTOR,SDR_HUB,{href:'/Insights',title:'CHUCK Insights',description:'Existing SDR insights workspace.',category:'Performance'},{href:'/SDRChat',title:'SDR Chat',description:'Existing SDR conversational workspace.',category:'Core Work'}]
 return [HOME,LEGACY_SELECTOR,...LEGACY_TOOLS]
}
export function isDestination(pathname:string,d:Destination){
 const p=pathname.toLowerCase().replace(/\/+$/,''),h=d.href.toLowerCase().replace(/\/+$/,'')
 return p===h||(h==='/marketintelligence'&&p.startsWith(h+'/'))||(h==='/insights'&&p.startsWith(h+'/')&&!p.startsWith('/insights/admin'))
}
export function visibleSavedPaths(paths:unknown,destinations:Destination[]):string[]{
 if(!Array.isArray(paths))return []
 return [...new Set(paths.filter((p):p is string=>typeof p==='string'&&destinations.some(d=>d.href===p)))].slice(0,20)
}
export function searchDestinations(destinations:Destination[],query:string){
 const words=query.trim().toLowerCase().split(/\s+/).filter(Boolean)
 return destinations.filter(d=>words.every(w=>(d.title+' '+d.description+' '+d.category).toLowerCase().includes(w)))
}
