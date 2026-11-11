/** Browser acceptance: pilot codes navigate real rendered UI, but not CHUCK APIs. */
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
const base=process.env.CHUCK_PILOT_URL||'https://lynx-chuck-pilot-preview.injindiaops.workers.dev'
const browser=await chromium.launch({headless:true,args:['--no-sandbox']})
try{
 const page=await browser.newPage()
 async function signIn(code,expected){
  await page.goto(base+'/Insights',{waitUntil:'domcontentloaded'})
  const input=page.getByLabel('Workspace password')
  await input.waitFor({timeout:25000})
  await input.fill(code)
  await page.getByRole('button',{name:'Unlock Insights'}).click()
  await page.waitForURL(/sample=1/,{timeout:20000})
  await page.getByText(expected,{exact:true}).waitFor({timeout:20000})
  assert.equal(new URL(page.url()).searchParams.get('sample'),'1')
  console.log('Fictional pilot workspace opened; no private API binding used.')
 }
 await signIn('KP@CHUCK','ATL Karan P sample')
 await page.getByText('Ava Morgan',{exact:true}).first().waitFor()
 assert.equal(await page.getByText('Liam Patel',{exact:true}).count(),0)
 await page.getByRole('button',{name:'Switch pilot workspace'}).click()
 await page.waitForURL(url=>!new URL(url).searchParams.has('sample'),{timeout:15000})

 await signIn('KH@CHUCK','ATL Karan H sample')
 await page.getByText('Liam Patel',{exact:true}).first().waitFor()
 assert.equal(await page.getByText('Ava Morgan',{exact:true}).count(),0)
 await page.getByRole('button',{name:'Switch pilot workspace'}).click()
 await page.waitForURL(url=>!new URL(url).searchParams.has('sample'),{timeout:15000})

 await signIn('BED@CHUCK','ATL Bedavyas sample')
 await page.getByText('Ella Reed',{exact:true}).first().waitFor()
 await page.getByRole('button',{name:'Switch pilot workspace'}).click()
 await page.waitForURL(url=>!new URL(url).searchParams.has('sample'),{timeout:15000})

 await signIn('ADMIN@CHUCK','Admin/TL sample')
 await page.getByText('Ava Morgan',{exact:true}).first().waitFor()
 await page.getByText('Liam Patel',{exact:true}).first().waitFor()
 await page.getByText('Ella Reed',{exact:true}).first().waitFor()

 await page.goto(base+'/Insights?sample=1',{waitUntil:'domcontentloaded'})
 await page.getByText('Ava Morgan',{exact:true}).first().waitFor()
 console.log('All four coded fictional workspaces and public sample route work.')
}finally{await browser.close()}
