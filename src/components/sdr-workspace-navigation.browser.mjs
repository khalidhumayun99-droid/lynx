import assert from 'node:assert/strict'
import {chromium} from 'playwright'

const origin='http://127.0.0.1:4173'
const preview='https://lynx-sdr-insights-preview.injindiaops.workers.dev'
const browser=await chromium.launch({headless:true,args:['--no-sandbox']})
const page=await browser.newPage({viewport:{width:1280,height:800}})
const privateRequests=[]
page.on('request',r=>{if(r.url().includes('/api/chuck-insights/'))privateRequests.push(r.url())})
try{
 await page.goto(origin+'/',{waitUntil:'domcontentloaded'})
 await page.getByRole('heading',{name:'WHO AM I?'}).waitFor({state:'visible',timeout:15000})
 await page.getByRole('button',{name:/SDR.*Open the SDR workspace/i}).click()
 await page.waitForURL(origin+'/SDR')
 await page.getByRole('heading',{name:'Where would you like to go?'}).waitFor({state:'visible',timeout:15000})
 const menu=page.getByRole('navigation',{name:'Insights pages'})
 assert.equal(await menu.isVisible(),false)
 const expand=page.getByRole('button',{name:'Show Insights pages'})
 assert.equal(await expand.getAttribute('aria-expanded'),'false')
 await expand.click()
 assert.equal(await page.getByRole('button',{name:'Hide Insights pages'}).getAttribute('aria-expanded'),'true')
 await menu.waitFor({state:'visible',timeout:10000})
 for(const [label,path] of [
  ['Executive Command Center','/Insights'],
  ['Compare & Forecast','/Insights/compare'],
  ['Client Intelligence','/Insights/clients'],
  ['People & Clusters','/Insights/sdrs'],
 ]){
  const link=menu.getByRole('link',{name:new RegExp(label,'i')})
  assert(await link.isVisible(),label+' missing')
  assert.equal(await link.getAttribute('href'),preview+path)
 }
 assert(await page.getByText('Fictional-data preview').isVisible())
 await page.getByRole('button',{name:'Hide Insights pages'}).click()
 await menu.waitFor({state:'hidden',timeout:10000})
 await page.reload({waitUntil:'domcontentloaded'})
 await page.getByRole('heading',{name:'Where would you like to go?'}).waitFor({state:'visible',timeout:15000})
 await page.getByRole('link',{name:/SDR Chat.*Open the existing conversation workspace/i}).click()
 await page.waitForURL(origin+'/SDRChat')
 assert((await page.locator('main').count())>0,'SDR Chat page failed to render')
 await page.goto(origin+'/SDR',{waitUntil:'domcontentloaded'})
 await page.getByRole('button',{name:'All workspaces'}).click()
 await page.waitForURL(origin+'/')
 await page.getByRole('heading',{name:'WHO AM I?'}).waitFor({state:'visible',timeout:15000})
 assert.equal(privateRequests.length,0)
 console.log('PASS: SDR opens workspace hub, four Insights arrow links lead only to fictional preview, Chat and Back remain accessible.')
}finally{await browser.close()}
