import type {QboInsightRecord,StaffMember} from './model'
import type {CrossClusterDaily} from './compare-model'

/**
 * PUBLIC FICTIONAL DATA ONLY.
 * No real staff, customers, phone numbers, recording links or conversation transcripts.
 * Names Karan P, Karan H and Bedavyas label DEMO clusters only;
 * every member and performance figure is fictional, not a real team roster.
 * This module is loaded exclusively in VITE_ATL_SYNTHETIC_PREVIEW builds.
 */
export type InsightsSnapshot={
 people:StaffMember[];records:QboInsightRecord[];asOf:string;source:string;demo:boolean
 crossClusterDaily?:CrossClusterDaily[];privacy?:{scope:string;ownAtl?:string|null;ownAtls?:string[];crossClusterAggregatesOnly?:boolean}
 dataQuality?:{forecastReady?:boolean;freshnessReason?:string|null;lastSuccessfulRefreshAt?:string|null;latestRefreshStatus?:string|null;recordLimitReached?:boolean}
}
const people:StaffMember[]=[
 {id:'demo-ava',name:'Ava Morgan',email:'ava@sample.invalid',atl:'Karan P',teamLead:'Example TL — North',active:true,avatarColor:'#5c6ad8'},
 {id:'demo-noah',name:'Noah Brooks',email:'noah@sample.invalid',atl:'Karan P',teamLead:'Example TL — North',active:true,avatarColor:'#c77b49'},
 {id:'demo-liam',name:'Liam Patel',email:'liam@sample.invalid',atl:'Karan H',teamLead:'Example TL — Central',active:true,avatarColor:'#438a83'},
 {id:'demo-zara',name:'Zara Chen',email:'zara@sample.invalid',atl:'Karan H',teamLead:'Example TL — Central',active:true,avatarColor:'#9b6d9f'},
 {id:'demo-ella',name:'Ella Reed',email:'ella@sample.invalid',atl:'Bedavyas',teamLead:'Example TL — West',active:true,avatarColor:'#cc9a3d'},
 {id:'demo-omar',name:'Omar Singh',email:'omar@sample.invalid',atl:'Bedavyas',teamLead:'Example TL — West',active:true,avatarColor:'#4179a6'},
]
const accounts=[
 {account:'Example Precision Systems',company:'Example Flight Components',process:'CNC machining',material:'Aluminum 6061',volume:'250 pieces / month',
  summary:'The prospect described a recurring precision-machining requirement for housings and fixtures. We discussed tolerance bands, inspection documentation, and drawing availability. The buyer requested a preliminary feasibility conversation before sharing final CAD files.'},
 {account:'Example Mobility Supply',company:'Example Motor Assemblies',process:'Forging',material:'Alloy steel',volume:'1,200 pieces / quarter',
  summary:'The operations team outlined its current sourcing process and discussed alternative suppliers for forged brackets. Key topics included annualized volume, heat treatment, lead-time variability, and the process needed for technical approval.'},
 {account:'Example Industrial Partners',company:'Example Pump Works',process:'Casting & machining',material:'Ductile iron',volume:'450 pieces / month',
  summary:'The buyer explained a requirement for cast pump bodies with secondary machining. The SDR confirmed the current supplier constraints, approximate lot sizes, and when a detailed RFQ package could be shared.'},
 {account:'Example Infrastructure',company:'Example Fluid Controls',process:'Sheet metal fabrication',material:'Stainless steel',volume:'800 assemblies / quarter',
  summary:'The conversation covered fabricated enclosures, finishing requirements, and supply continuity. The prospect agreed that a technical scoping meeting would help clarify surface finish and production-readiness expectations.'},
 {account:'Example Motion Engineering',company:'Example Motion Industries',process:'Injection molding',material:'Engineering polymer',volume:'5,000 units / year',
  summary:'We discussed recurring molded components, tooling ownership, and inspection sampling. The buyer noted that commercial quotation would depend on finalized resin requirements and an updated part drawing.'},
 {account:'Example Manufacturing Network',company:'Example Assembly Labs',process:'Laser cutting',material:'Mild steel',volume:'900 pieces / month',
  summary:'The SDR verified an active fabrication opportunity, material thickness, and the preferred production window. The prospect described the approval process and requested a technical capability overview.'},
]
const prospects=['Jordan Taylor','Alex Rivera','Casey Adams','Taylor Quinn','Morgan Blake','Jamie Park','Sam Riley','Dana Miller','Reese Jordan','Avery Lane']
const date=(month:string,day:number)=>month+'-'+String(day).padStart(2,'0')
function mkRecords(month:string,start=1):QboInsightRecord[]{
 const out:QboInsightRecord[]=[]
 let seq=start
 // Different output volumes and outcomes per SDR; all values are fictional.
 const counts=month==='2026-11'?[15,13,11,10,8,7]:[28,24,21,20,17,15]
 for(let person=0;person<people.length;person++){
  for(let i=0;i<counts[person];i++){
   const staff=people[person],a=accounts[(i+person*2)%accounts.length]
   const day=month==='2026-11'?1+((i*3+person)%10):1+((i*5+person)%29)
   const kind=(i%13===9?'RFQ':i%11===7?'NDA':'Meeting') as QboInsightRecord['qbo']
   const approval=i%9===6?'No':i%7===3?'': 'Yes'
   const state=i%12===7?'Cancelled':i%10===5?'No Show':i%8===4?'':'Show'
   const event=i%15===11?'Rescheduled':''
   const actualDay=month==='2026-11' && i%8===4?12+(i%3):day
   const outcome=actualDay>10&&month==='2026-11'?'':state
   const call=i%9===6?a.summary+' The team could not confirm readiness for the next step from the information currently available.':a.summary
   out.push({
    id:'DEMO-'+String(seq++).padStart(4,'0'),email:staff.email,
    achievement_date:date(month,day),booked_date:date(month,Math.max(1,day-2)),
    actual_date:kind==='Meeting'?date(month,actualDay):null,
    meeting_time:['9:30 AM','10:00 AM','11:30 AM','2:00 PM','3:30 PM'][i%5],time_zone:'CT',
    qbo:kind,record_type:kind==='Meeting'?'Meeting':'NonMeeting',
    account:a.account,company_name:a.company,prospect_name:prospects[(person+i)%prospects.length],
    job_title:['Procurement Manager','Plant Manager','Operations Director','Supply Chain Lead'][i%4],
    approved:kind==='Meeting'?approval:null,verdict:kind==='Meeting'?outcome:null,event:kind==='Meeting'?event:null,
    call_summary:call,call_recording:null,material:a.material,volume:a.volume,commodity_offered:a.process,
    specific_part:['Housings','Brackets','Pump bodies','Enclosures','Connectors','Fixtures'][i%6],
    urgency:['This quarter','Next 60 days','Exploratory'][i%3],os_update:null,source:'FICTIONAL PREVIEW',
    sdr_rating:kind==='Meeting'?3.4+((i+person)%4)*0.4:null,
    tl_rating:kind==='Meeting'?3.1+((i+person)%5)*0.35:null,
    atl:staff.atl,team_lead:staff.teamLead,client_invited:i%5===0?'No':'Yes',
    invite_accepted:i%3===1?'No':'Yes',
    updated_at:date(month,day)+'T13:00:00Z',
   })
  }
 }
 return out
}
const november=mkRecords('2026-11')
const october=mkRecords('2026-10',november.length+1)
// Intentionally one unknown-identity record to validate unmapped coverage.
november.push({
 ...november[0],id:'DEMO-UNMAPPED',email:'unknown@sample.invalid',
 account:'Example Unmapped Client',achievement_date:'2026-11-08',
 approved:'',verdict:'',call_summary:'Fictional unmatched record — no SDR owner assigned.'
})
export const demoSnapshot:InsightsSnapshot={
 people,records:[...november,...october],
 asOf:'2026-11-10T17:00:00+05:30',source:'FICTIONAL SAMPLE / NOT CHUCK D1',demo:true
}
