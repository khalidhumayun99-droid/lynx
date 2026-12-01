import assert from 'node:assert/strict'
import {chromium} from 'playwright'

const origin='http://127.0.0.1:4173'
const browser=await chromium.launch({headless:true,args:['--no-sandbox']})
const page=await browser.newPage({viewport:{width:1365,height:900}})
try{
 await page.goto(origin+'/',{waitUntil:'domcontentloaded'})
 await page.getByRole('heading',{name:'WHO AM I?'}).waitFor({state:'visible'})
 await page.getByRole('button',{name:/SDR.*Open the SDR workspace/i}).click()
 await page.waitForURL(origin+'/SDR')
 await page.getByRole('heading',{name:'Where would you like to go?'}).waitFor({state:'visible'})
 await page.getByRole('button',{name:'Show Insights pages'}).click()
 const nav=page.getByRole('navigation',{name:'Insights pages'})
 const links=[
  ['Executive Command Center','/Insights'],
  ['Compare & Forecast','/Insights/compare'],
  ['Client Intelligence','/Insights/clients'],
  ['People & Clusters','/Insights/sdrs'],
 ]
 for(const [name,path] of links){
  const link=nav.getByRole('link',{name:new RegExp(name,'i')})
  await link.waitFor({state:'visible'})
  assert.equal(await link.getAttribute('href'),path,'Dashboard must stay on original LYNX host')
 }
 await nav.getByRole('link',{name:/Compare & Forecast/i}).click()
 await page.waitForURL(origin+'/Insights/compare')
 await page.getByRole('navigation',{name:'Mobile insights navigation',exact:true}).waitFor({state:'visible'})
 await page.goto(origin+'/Insights',{waitUntil:'domcontentloaded'})
 await page.getByRole('heading',{name:'Our QBO scoreboard'}).waitFor({state:'visible'})
 assert.equal(await page.getByLabel('Workspace password').count(),0,'General leaderboard must be password-free')
 // The browser test supplies D1-shaped aggregate data, never API credentials.
 await page.route('**/api/sagi/aggregates?*',async route=>{
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({
   ok:true,schema:'SAGI_CALLING_AGGREGATES/v1',source:'injcoedb.sagi_call_logs',
   timeZone:'source-reported',from:'2026-11-01',to:'2026-11-12',total:14,truncated:false,
   rows:[
    {d:'2026-11-10',h:10,w:'SAGI_Bremer',s:'SDR fixture',p:'No Answer',cl:'Bremer',n:12},
    {d:'2026-11-10',h:11,w:'SAGI_Bremer',s:'SDR fixture',p:'Unmarked',cl:'Bremer',n:2}
   ]
  })})
 })
 // SAGI stays inside the original CHUCK SDR sidebar, has its own active
 // navigation item, and never inherits QBO login/period controls.
 await page.goto(origin+'/Insights/sdr/CallInsights/SAGI',{waitUntil:'domcontentloaded'})
 await page.getByRole('heading',{name:'SAGI · Calling Insights'}).waitFor({state:'visible'})
 const sidebar=page.getByRole('navigation',{name:'Mobile insights navigation',exact:true})
 const calling=sidebar.getByRole('link',{name:'Calling Insights'})
 await calling.waitFor({state:'visible'})
 assert.equal(await calling.getAttribute('href'),'/Insights/sdr/CallInsights/SAGI')
 // OG uses a semantic aria-current marker and theme CSS, not legacy utility colors.
 assert.equal(await calling.getAttribute('aria-current'),'page','SAGI entry must be active')
 assert.equal(await sidebar.locator('[aria-current="page"]').count(),1,'SAGI must be the sole active Insights route')
 const people=sidebar.getByRole('link',{name:'People & clusters',exact:true})
 if(await people.count())assert.notEqual(await people.getAttribute('aria-current'),'page','People should not be active on SAGI')
 assert.equal(await page.getByRole('button',{name:'Sign out'}).count(),0,'SAGI must not inherit QBO login')
 assert.equal(await page.getByLabel('Reporting period').count(),0,'SAGI owns its date filters')
 const sagi=page.frameLocator('iframe[title="SAGI hourly outbound calls and dispositions dashboard"]')
 await sagi.getByRole('heading',{name:'Hourly calls & dispositions'}).waitFor({state:'visible'})
 await sagi.getByText('Outbound calls',{exact:true}).waitFor({state:'visible'})
 await sagi.locator('#kTotal').filter({hasText:'14'}).waitFor({state:'visible'})
 const calls=await sagi.locator('#kTotal').textContent()
 assert.equal(calls?.trim(),'14','SAGI must render the live-data API response, never historical fiction')
 await sagi.locator('#dispSelect').selectOption({label:'No Answer'})
 assert.equal(await sagi.locator('#dispSelect').inputValue(),'No Answer')
 await page.setViewportSize({width:390,height:800})
 const mobileCalling=page.getByRole('navigation',{name:'Mobile insights navigation',exact:true}).getByRole('link',{name:'Calling Insights',exact:true})
 await mobileCalling.waitFor({state:'visible'})
 assert.equal(await mobileCalling.getAttribute('aria-current'),'page','SAGI remains active on mobile')
 await page.setViewportSize({width:1365,height:900})
 // Simulate an unavailable private source explicitly, then test the deliberate
 // fictional-preview action. Never rely on Vite's HTML fallback as an API.
 await page.route('**/api/chuck-insights/session',route=>route.fulfill({status:401,contentType:'application/json',body:JSON.stringify({ok:false})}))
 await page.goto(origin+'/Insights/management',{waitUntil:'domcontentloaded'})
 await page.getByRole('heading',{name:'Verify your LYNX session'}).waitFor({state:'visible'})
 assert.equal(await page.getByRole('link',{name:'Sign in with Slack OTP'}).count(),1)
 await page.unroute('**/api/chuck-insights/session')
 await page.route('**/api/chuck-insights/session',route=>route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({ok:false})}))
 await page.reload({waitUntil:'domcontentloaded'})
 const sample=page.getByRole('link',{name:/Explore fictional sample dashboards/i})
 await sample.waitFor({state:'visible'})
 await sample.click()
 await page.waitForURL(/\/Insights\/management\?.*sample=1/)
 await page.getByText('Design preview:').waitFor({state:'visible'})
 await page.getByRole('navigation',{name:'Mobile insights navigation',exact:true}).getByRole('link',{name:/Client intelligence/i}).click()
 await page.waitForURL(/\/Insights\/clients\?.*sample=1/)
 await page.getByText('Design preview:').waitFor({state:'visible'})
 await page.goto(origin+'/AdminControl',{waitUntil:'domcontentloaded'})
 await page.getByRole('heading',{name:'Admin Control',exact:true}).waitFor({state:'visible'})
 await page.getByRole('alert').first().waitFor({state:'visible'}) // async OTP denial must render
 await page.goto(origin+'/SDRChat',{waitUntil:'domcontentloaded'})
 await page.locator('main').first().waitFor({state:'visible'})
 await page.goto(origin+'/COEOps',{waitUntil:'domcontentloaded'})
 await page.locator('main').first().waitFor({state:'visible'})
 await page.goto(origin+'/MarketIntelligence',{waitUntil:'domcontentloaded'})
 await page.locator('main').first().waitFor({state:'visible'})
 console.log('PASS integrated LYNX routes: SDR menu -> internal Insights; Admin Control; SDR Chat; Operations; Market Intelligence')
}finally{await browser.close()}
