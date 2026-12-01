import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
const browser=await chromium.launch({headless:true})
const page=await browser.newPage({viewport:{width:1440,height:960}})
const errors=[],base='http://lynx-role-preview.test:4173'
page.on('pageerror',e=>errors.push(e.message))
const people=[{user_id:1,display_name:'Example SDR',role:'SDR',team:'SDR'},{user_id:2,display_name:'Example ATL',role:'ATL',team:'SDR'},{user_id:3,display_name:'Example TL',role:'TL',team:'SDR'},{user_id:4,display_name:'Example COE',role:'COE',team:'COE'},{user_id:5,display_name:'Example COE ATL',role:'COE_ATL',team:'COE'},{user_id:6,display_name:'Example COE TL',role:'COE_TL',team:'COE'},{user_id:7,display_name:'Example PM',role:'PM',team:'APM'},{user_id:8,display_name:'Example APM',role:'APM',team:'APM'}]
const line=(user_id,manager_user_id,relation_scope)=>({user_id,manager_user_id,relation_scope})
const assign=(user_id,responsibility)=>({client_id:2001,user_id,responsibility,display_name:people.find(p=>p.user_id===user_id).display_name})
const ct=new Intl.DateTimeFormat('en-US',{timeZone:'America/Chicago',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()),today=['year','month','day'].map(k=>ct.find(x=>x.type===k)?.value).join('-')
const q={response_id:101,client_id:2001,client_name:'Example Client',company:'Example Prospect',qbo:'Meeting',booked_date:today,achievement_date:today,eligible:1,approval:'Approved',approval_status:'APPROVED',sdr_user_id:1,sdr_evidence:'RECORDED'}
const data={ok:true,from:today,to:today,today,generated_at:new Date().toISOString(),read_only:true,viewer_user_id:1,people,lines:[line(1,2,'SDR_ATL'),line(2,3,'ATL_TL'),line(4,5,'ORG_MANAGER'),line(5,6,'ORG_MANAGER')],clients:[{client_id:2001,client_name:'Example Client'}],assignments:[assign(2,'ATL'),assign(4,'COE'),assign(8,'APM')],campaigns:[{client_id:2001,campaign_id:'example-campaign',title:'Example campaign',status:'DRAFT',due_date:today,owner:'Example PM',hypothesis:'Example hypothesis',objective:'Example objective',industry:'Industry',geography:'Region'}],tasks:[{client_id:2001,campaign_id:'example-campaign',record_id:'task',title:'Example task',status:'PENDING',due_date:today,stage:'Planning',owner_user_id:7,owner:'Example PM',requires_approval:1}],qbos:[q,{...q,response_id:102,eligible:0,approval:'Pending / unverified',approval_status:'PENDING',sdr_evidence:'CURRENT_DIRECTORY'}],followups:[{response_id:101,client_id:2001,client_name:'Example Client',company:'Example Prospect',owner_user_id:1,due_at:today+'T00:00:00Z'}],meetings:[{response_id:101,client_id:2001,client_name:'Example Client',company:'Example Prospect',date_ct:today,time_ct:'09:30',pm_user_id:7,pm:'Example PM',approval:'Approved',outcome:'Show',outcome_source:'PM recorded',rating:8}],workbooks:[{workbook_id:2001261201001,client_id:2001,client_name:'Example Client',workbook_name:'Example workbook.xlsx',processed_at:today+'T00:00:00Z',total_rows:200,sharing_status:'SHARED',verification_status:'APPROVED'}],delivery:[{client_id:2001,client_name:'Example Client',next_due:today}],verifications:[],qbo_truncated:false,followup_truncated:false,meeting_truncated:false}
const payload=url=>{const view=url.searchParams.get('view');if(view==='portfolio')return {...data,qbos:[{client_id:2001,month:today.slice(0,7),qbos:1,approved_meetings:1,ndas:0,rfqs:0}],bookings:[{client_id:2001,booked:2,approved:1,rejected:0}],outcomes:[{client_id:2001,outcome:'Show',n:1}]};return data}
await page.route(base+'/**',async route=>{
 const url=new URL(route.request().url())
 const respond=body=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)})
 if(url.pathname==='/api/lynx-auth/status')return respond({ok:true,enabled:true})
 if(url.pathname==='/api/lynx-auth/session')return respond({ok:true,user:{id:'test-employee',name:'Example SDR',role:'sdr',admin:false,readOnly:false}})
 if(url.pathname==='/api/lynx-auth/activity')return respond({ok:true})
 if(url.pathname==='/api/prototype/data'){assert.equal(route.request().method(),'GET');return respond(payload(url))}
 if(url.pathname.startsWith('/api/'))return route.fulfill({status:404,contentType:'application/json',body:'{"ok":false,"error":"Unmocked test endpoint"}'})
 const response=await route.fetch({url:'http://127.0.0.1:4173'+url.pathname+url.search,headers:{...route.request().headers(),host:'127.0.0.1:4173'}});return route.fulfill({response})
})
mkdirSync('operations/tests/prototype-previews',{recursive:true})
try{
 await page.goto(base+'/prototype',{waitUntil:'domcontentloaded'})
 await page.getByRole('heading',{name:'Start with the work you do.'}).waitFor()
 assert.equal(await page.locator('.rw-role-link').count(),8)
 await page.screenshot({path:'operations/tests/prototype-previews/home.png',fullPage:true})
 const roles=[['SDR','SDR','My follow-ups'],['SDR/ATL','SDR ATL','Review queue'],['SDR/TL','SDR TL','ATL cluster comparison'],['COE','COE','Workbook register'],['COE/ATL','COE ATL','Contributor workload'],['COE/TL','COE TL','Research organization coverage'],['PM','PM','My next seven days'],['APM','APM','Assigned client portfolio']]
 for(const [route,title,section] of roles){
  await page.goto(base+'/prototype/'+route,{waitUntil:'domcontentloaded'})
  await page.getByRole('heading',{name:title+' Workspace',exact:true}).waitFor()
  await page.getByRole('heading',{name:section,exact:true}).waitFor()
  assert.equal(await page.locator('main[data-prototype-view^="role-"]').count(),1)
  assert.equal(await page.getByRole('combobox',{name:'Preview person'}).count(),1)
  assert.equal(await page.getByRole('combobox',{name:'Reporting period'}).count(),1)
  await page.screenshot({path:'operations/tests/prototype-previews/'+route.replaceAll('/','-')+'.png',fullPage:true})
 }
 await page.goto(base+'/prototype/SDR',{waitUntil:'domcontentloaded'})
 await page.getByRole('heading',{name:'My follow-ups'}).waitFor()
 assert.equal(await page.getByRole('combobox',{name:'Preview person'}).inputValue(),'1')
 await page.getByRole('combobox',{name:'Preview person'}).selectOption('all')
 assert.match(page.url(),/person=all/)
 await page.getByRole('combobox',{name:'Role workspace'}).selectOption('COE')
 await page.getByRole('heading',{name:'COE Workspace'}).waitFor()
 await page.getByRole('heading',{name:'Workbook register'}).waitFor()
 assert.equal(await page.getByRole('combobox',{name:'Preview person'}).inputValue(),'all')
 await page.getByRole('searchbox',{name:'Search worklist'}).fill('unmatched-example-query')
 await page.getByText('No matching records.',{exact:true}).first().waitFor()
 await page.setViewportSize({width:390,height:844})
 await page.getByRole('searchbox',{name:'Search worklist'}).fill('')
 await page.screenshot({path:'operations/tests/prototype-previews/coe-mobile.png',fullPage:true})
 const dimensions=await page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}))
 assert.ok(dimensions.scroll<=dimensions.width+2,'Mobile page should not overflow horizontally: '+JSON.stringify(dimensions))
 await page.setViewportSize({width:1440,height:960})
 await page.goto(base+'/prototype/Client360/2001',{waitUntil:'domcontentloaded'})
 await page.getByRole('heading',{name:'Example Client',exact:true}).waitFor()
 await page.getByRole('heading',{name:'Campaign hypotheses & progress'}).waitFor()
 await page.screenshot({path:'operations/tests/prototype-previews/client360.png',fullPage:true})
 await page.getByRole('link',{name:'Example campaign'}).click()
 await page.getByRole('dialog',{name:'Campaign details'}).waitFor()
 await page.keyboard.press('Escape')
 await page.getByRole('dialog',{name:'Campaign details'}).waitFor({state:'hidden'})
 assert.deepEqual(errors,[])
 console.log('PASS eight role routes, self/default perspective, role switch, search, mobile width and Client 360 drawer')
}finally{await browser.close()}
