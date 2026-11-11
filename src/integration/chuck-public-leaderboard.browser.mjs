import assert from 'node:assert/strict'
import {chromium} from 'playwright'
const base=process.env.CHUCK_LEADERBOARD_URL||'https://lynx.injindiaops.workers.dev'
const resp=await fetch(base+'/api/chuck-leaderboard')
assert.equal(resp.status,200,'Public leaderboard endpoint must be available without login')
const raw=await resp.text()
const p=JSON.parse(raw)
assert.equal(p.ok,true)
assert.equal(p.schema,'CHUCK_QBO_PUBLIC_LEADERBOARD/v1')
assert(/^\d{4}-\d{2}$/.test(p.month))
assert(/^\d{4}-\d{2}-\d{2}$/.test(p.asOf))
assert.equal(p.mtd.total,p.mtd.meetings+p.mtd.ndas+p.mtd.rfqs)
assert.equal(p.atl.reduce((n,r)=>n+r.qbos,0)+p.mapping.unattributedAtlQbos,p.mtd.total,
 'Every QBO must have exactly one recorded ATL or remain unapportioned')
assert.equal(p.sdr.reduce((n,r)=>n+r.qbos,0)+p.mapping.unmappedSdrQbos,p.mtd.total,
 'Every QBO must map to one verified SDR or remain unmapped')
for(const forbidden of ['"email"','"id"','"client"','"recordId"','"recordIds"','"call_summary"','"company_name"','"prospect_name"','"phone"','"account"'])assert(!raw.includes(forbidden),'Leaked private field: '+forbidden)
assert(p.atl.every(x=>typeof x.name==='string'&&x.name.length>0))
assert(p.sdr.every(x=>typeof x.name==='string'&&x.name.length>0))
if(!p.pace.forecastReady)assert.equal(p.pace.projectedMonthEnd,null)
const blocked=await fetch(base+'/api/chuck-leaderboard?email=anything')
assert.equal(blocked.status,404)
const privateRoute=await fetch(base+'/api/chuck-insights/session')
assert.equal(privateRoute.status,404,'Private management must remain OFF')
const browser=await chromium.launch({headless:true,args:['--no-sandbox']})
try{
 const page=await browser.newPage()
 await page.goto(base+'/Insights',{waitUntil:'domcontentloaded'})
 await page.getByRole('heading',{name:'Our QBO scoreboard'}).waitFor({timeout:25000})
 await page.getByText('SDR leaderboard',{exact:true}).waitFor({timeout:25000})
 await page.getByText('ATL cluster leaderboard',{exact:true}).waitFor({timeout:25000})
 await page.getByText('QBOs this month',{exact:true}).waitFor({timeout:25000})
 assert.equal(await page.getByLabel('Workspace password').count(),0,'General Insights must not require a password')
 await page.getByRole('link',{name:/Management Insights/i}).first().click()
 await page.getByLabel('Workspace password').waitFor({timeout:20000})
 await page.goto(base+'/Insights?sample=1',{waitUntil:'domcontentloaded'})
 await page.getByText('Fictional QBO demo').first().waitFor({timeout:20000})
}finally{await browser.close()}
console.log('Verified public live QBO aggregates and both leaderboards, no-login browser route, private-data isolation and unchanged fictional preview. No employee or client values printed.')
