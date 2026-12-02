/** Story-only links to exact native tools. No role selection grants access. */
import type {Identity,Destination} from '../lynx-og/navigation.ts'
import {canViewCoeIntelligence} from '../lynx-og/navigation.ts'
export type ToolChapter='Work'|'Clients'|'Performance'|'Intelligence'
export type StoryTool={key:string;path:string;title:string;chapter:ToolChapter;roles:readonly string[];description:string}
export const WORKBENCH_TOOLS:readonly StoryTool[]=[
 {key:'pm',path:'/PM',title:'PM Meeting Workspace',chapter:'Work',roles:['PM','APM','ATL','TL'],description:'Original meeting register: assignment, outcomes, invitation status, reschedule and history.'},
 {key:'sdrtl',path:'/SDRTL',title:'SDR TL Control Center',chapter:'Work',roles:['TL','ATL'],description:'Original employee and client plans, capacity, priority, manager assessments, QBO review and assignments.'},
 {key:'campaigns',path:'/Campaigns',title:'Campaign Workspace',chapter:'Work',roles:['ATL','TL','COE','COE_ATL','COE_TL','PM','APM'],description:'Create campaigns, assign tasks and track execution.'},
 {key:'operations',path:'/COEOps',title:'COE Operations Hub',chapter:'Work',roles:['ATL','TL','COE_ATL','COE_TL','PM','APM'],description:'Original workbook delivery, sharing and verification controls.'},
 {key:'domain',path:'/DomainEngine',title:'Domain Engine',chapter:'Work',roles:['COE','COE_ATL','COE_TL'],description:'Company and contact discovery, sheet preparation and existing prospecting tools.'},
 {key:'chat',path:'/SDRChat',title:'SDR Chat',chapter:'Work',roles:['SDR'],description:'Original conversational workflow.'},
 {key:'admin',path:'/AdminControl',title:'Admin Control',chapter:'Work',roles:[],description:'Existing authorized employee, login, organization and QBO administration.'},
 {key:'leaderboard',path:'/Insights',title:'QBO leaderboard',chapter:'Performance',roles:['SDR','ATL','TL'],description:'Original detailed performance register and ranking.'},
 {key:'management',path:'/Insights/management',title:'Management Overview',chapter:'Performance',roles:['TL','ATL'],description:'Original permission-scoped management analytics.'},
 {key:'people',path:'/Insights/sdrs',title:'SDR directory and scorecards',chapter:'Performance',roles:['TL','ATL','SDR'],description:'Original individual performance and evidence.'},
 {key:'clusters',path:'/Insights/clusters',title:'ATL cluster analysis',chapter:'Performance',roles:['TL','ATL'],description:'Historical cluster reporting.'},
 {key:'comparison',path:'/Insights/compare',title:'Compare periods',chapter:'Performance',roles:['SDR','ATL','TL'],description:'Original detailed comparison tools.'},
 {key:'pace',path:'/Insights/pace',title:'Pace and forecast',chapter:'Performance',roles:['SDR','ATL','TL'],description:'Original pace and forecast tools.'},
 {key:'sagi',path:'/Insights/sdr/CallInsights/SAGI',title:'SAGI Calling Insights',chapter:'Performance',roles:['SDR','ATL','TL'],description:'Original call activity, filters and call analytics.'},
 {key:'meeting-report',path:'/Insights/meetings',title:'Meeting performance register',chapter:'Performance',roles:['SDR','ATL','TL','PM','APM'],description:'Detailed meeting performance reporting.'},
 {key:'coe',path:'/COE/Dashboard',title:'COE executive intelligence',chapter:'Performance',roles:['COE','COE_ATL','COE_TL'],description:'Original research output, quality, contact/domain counts and client contribution.'},
 {key:'client-report',path:'/Insights/clients',title:'Client performance',chapter:'Clients',roles:['SDR','ATL','TL','PM','APM'],description:'Original client performance reporting.'},
 {key:'market-analytics',path:'/market-analytics',title:'Market Analytics',chapter:'Intelligence',roles:['COE','COE_ATL','COE_TL'],description:'Existing market research and analytics; source availability remains unchanged.'},
 {key:'market-intelligence',path:'/MarketIntelligence',title:'Market Intelligence',chapter:'Intelligence',roles:['COE','COE_ATL','COE_TL'],description:'Existing internal/external market evidence and implications.'}
]
export function toolHref(t:StoryTool){return '/story/'+t.chapter.toLowerCase()+'/tools/'+t.key}
export function toolForPath(path:string){return WORKBENCH_TOOLS.find(t=>toolHref(t)===path.toLowerCase().replace(/\/+$/,''))}
export function canOpenStoryTool(t:StoryTool,identity:Identity|undefined,destinations:Destination[]){
 if(!identity)return false
 const role=identity.role
 // Match the original route's explicit front-door rules. Every native API
 // performs its own checks. Super Admin can discover all tools, not spoof roles.
 if(t.key==='pm')return ['pm','apm','atl','tl'].includes(role)
 if(t.key==='operations')return ['coe_atl','coe_tl','atl','tl','pm'].includes(role)
 if(t.key==='campaigns')return identity.superAdmin===true||['coe','coe_atl','coe_tl','atl','tl','apm','pm'].includes(role)
 if(t.key==='coe')return canViewCoeIntelligence(identity)
 if(t.key==='admin')return identity.admin||identity.readOnly||identity.superAdmin===true
 return destinations.some(d=>d.href.toLowerCase()===t.path.toLowerCase())||identity.superAdmin===true
}
