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
 await page.getByRole('navigation',{name:'Insights navigation'}).waitFor({state:'visible'})
 await page.goto(origin+'/Insights',{waitUntil:'domcontentloaded'})
 await page.getByRole('heading',{name:'Our QBO scoreboard'}).waitFor({state:'visible'})
 assert.equal(await page.getByLabel('Workspace password').count(),0,'General leaderboard must be password-free')
 await page.goto(origin+'/Insights/management',{waitUntil:'domcontentloaded'})
 const sample=page.getByRole('link',{name:/Explore fictional sample dashboards/i})
 await sample.waitFor({state:'visible'})
 await sample.click()
 await page.waitForURL(/\/Insights\/management\?.*sample=1/)
 await page.getByText('Design preview:').waitFor({state:'visible'})
 await page.getByRole('navigation',{name:'Insights navigation'}).getByRole('link',{name:/Client intelligence/i}).click()
 await page.waitForURL(/\/Insights\/clients\?.*sample=1/)
 await page.getByText('Design preview:').waitFor({state:'visible'})
 await page.goto(origin+'/AdminControl',{waitUntil:'domcontentloaded'})
 await page.getByRole('heading',{name:'Admin Control',exact:true}).waitFor({state:'visible'})
 assert(await page.getByRole('alert').count()>0,'Disabled Admin Control must explain unavailable access')
 await page.goto(origin+'/SDRChat',{waitUntil:'domcontentloaded'})
 await page.locator('main').first().waitFor({state:'visible'})
 await page.goto(origin+'/COEOps',{waitUntil:'domcontentloaded'})
 await page.locator('main').first().waitFor({state:'visible'})
 await page.goto(origin+'/MarketIntelligence',{waitUntil:'domcontentloaded'})
 await page.locator('main').first().waitFor({state:'visible'})
 console.log('PASS integrated LYNX routes: SDR menu -> internal Insights; Admin Control; SDR Chat; Operations; Market Intelligence')
}finally{await browser.close()}
