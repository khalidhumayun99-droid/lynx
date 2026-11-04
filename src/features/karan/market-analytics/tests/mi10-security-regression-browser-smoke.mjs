import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {BASE,overview,isolate} from './mi10-browser-fixtures.mjs'
const browser=await chromium.launch({headless:true,channel:process.env.MI_BROWSER_CHANNEL??'chrome'})
try{
 const page=await browser.newPage(),errors=await isolate(page)
 let response={json:overview()},requests=0,release=null
 await page.route('**/api/mi-private/overview',async route=>{
  requests++
  if(release!==null)await new Promise(resolve=>{release=resolve})
  try{await route.fulfill(response)}catch{/* An explicitly aborted private read has no recipient. */}
 })
 await page.goto(BASE+'/MarketIntelligence',{waitUntil:'networkidle'})
 const panel=page.getByRole('region',{name:'Authorized operating overview',exact:true})
 const load=()=>panel.getByRole('button',{name:'Load or refresh authorized summary',exact:true})
 for(const [status,message] of [[401,/Access denied/],[403,/Access denied/],[503,/unavailable/],[409,/source or assessment changed/]]){
  response={json:overview()};await load().click();await panel.locator('article').first().waitFor()
  response={status,json:{ok:false}};await load().click();await panel.getByText(message).waitFor()
  assert.equal(await panel.locator('article').count(),0,'denial must remove previously displayed metrics')
 }
 const hidden=overview();hidden.privateTitle='FICTIONAL_PRIVATE_SENTINEL'
 const forged=overview();forged.scopeDescriptor='company_internal'
 const promoted=overview();promoted.metrics.find(metric=>metric.id==='verified_outcomes').value=1
 for(const invalid of [hidden,forged,promoted]){
  response={json:invalid};await load().click();await panel.getByText(/unavailable/).waitFor()
  assert.equal(await panel.locator('article').count(),0)
  assert.doesNotMatch(await page.locator('body').innerText(),/FICTIONAL_PRIVATE_SENTINEL/)
 }
 response={contentType:'application/json',body:' '.repeat(512001)}
 await load().click();await panel.getByText(/unavailable/).waitFor()
 response={json:overview()};release=()=>{}
 const started=requests;await load().click()
 await page.waitForFunction(()=>document.querySelector('button')!==null)
 for(let attempts=0;requests===started&&attempts<100;attempts++)await page.waitForTimeout(10)
 assert.equal(requests,started+1)
 await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')))
 await panel.getByText(/Private source not loaded/).waitFor()
 const finish=release;release=null;finish();await page.waitForTimeout(100)
 assert.equal(await panel.locator('article').count(),0,'late response cannot restore cleared private state')
 assert.deepEqual(errors,[])
 console.log('MI10 security Chromium PASS: denial/expiry clears counts, stale/unavailable/malformed/oversized data fails closed, forged scope/verified outcome rejected, aborted late response stays cleared')
}finally{await browser.close()}
