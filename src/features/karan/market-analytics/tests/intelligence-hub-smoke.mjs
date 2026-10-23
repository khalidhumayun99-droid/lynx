#!/usr/bin/env node
// MI-04: local Vite/Chromium functional acceptance with fictional-only inputs.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {mkdir} from 'node:fs/promises'
import {chromium} from 'playwright'

const BASE='http://127.0.0.1:4173'
const SHOTS=new URL('./_browser-artifacts/',import.meta.url)
await mkdir(SHOTS,{recursive:true})
const browser=await chromium.launch({headless:true,...(process.env.MI_BROWSER_CHANNEL?{channel:process.env.MI_BROWSER_CHANNEL}:{})})
const routes=[
 ['Overview','/MarketIntelligence','overview'],
 ['Internal Intelligence','/MarketIntelligence/internal','internal'],
 ['External Intelligence','/MarketIntelligence/external','external'],
 ['What It Means to Us','/MarketIntelligence/implications','implications'],
 ['Evidence & Review','/MarketIntelligence/evidence','evidence']
]
const visitedPrivate=[]
async function prepare(page){
 page.setDefaultTimeout(15000)
 page.on('request',request=>{
  if(request.url().includes('/api/mi-private/'))visitedPrivate.push(request.url())
 })
}
function pathname(page){return new URL(page.url()).pathname}
async function noOverflow(page){
 const x=await page.evaluate(()=>({
  width:document.documentElement.clientWidth,
  doc:document.documentElement.scrollWidth,
  body:document.body.scrollWidth
 }))
 assert(x.doc<=x.width+2,JSON.stringify(x))
 assert(x.body<=x.width+2,JSON.stringify(x))
}
try{
 const desktop=await browser.newContext({viewport:{width:1440,height:900}})
 const page=await desktop.newPage()
 await prepare(page)
 await page.goto(BASE+'/MarketIntelligence',{waitUntil:'networkidle'})
 await page.getByRole('heading',{name:'Market Intelligence',exact:true}).waitFor()
 const nav=page.getByRole('navigation',{name:'Intelligence sections'})
 assert.equal(await nav.getByRole('link').count(),5)
 for(const [label,path,view] of routes){
  const link=nav.getByRole('link',{name:label,exact:true})
  await link.click()
  await page.locator('[data-intelligence-view="'+view+'"]').waitFor()
  assert.equal(pathname(page),path)
  assert.equal(await link.getAttribute('aria-current'),'page')
 }
 await page.screenshot({path:fileURLToPath(new URL('mi04-desktop-evidence.png',SHOTS)),fullPage:true})
 // Keyboard users must be able to activate every section without a mouse.
 const keyboardTarget=nav.getByRole('link',{name:'What It Means to Us'})
 await keyboardTarget.focus()
 await page.keyboard.press('Enter')
 await page.locator('[data-intelligence-view="implications"]').waitFor()
 assert.equal(pathname(page),'/MarketIntelligence/implications')
 await nav.getByRole('link',{name:'External Intelligence'}).click()
 await page.getByRole('tab',{name:'Build research'}).click()
 await page.getByLabel('Market',{exact:true}).fill('Fictional precision manufacturing')
 await page.getByLabel('Research question').fill('Which fictional signals need review?')
 await nav.getByRole('link',{name:'Internal Intelligence'}).click()
 await page.getByText('Private data not loaded',{exact:true}).waitFor()
 await nav.getByRole('link',{name:'External Intelligence'}).click()
 assert.equal(await page.getByLabel('Market',{exact:true}).inputValue(),'Fictional precision manufacturing')
 assert.equal(await page.getByLabel('Research question').inputValue(),'Which fictional signals need review?')
 await page.screenshot({path:fileURLToPath(new URL('mi04-desktop-draft.png',SHOTS)),fullPage:true})
 await noOverflow(page)
 await page.goto(BASE+'/MarketIntelligence/internal',{waitUntil:'networkidle'})
 await page.getByText('Private data not loaded',{exact:true}).waitFor()
 await page.goto(BASE+'/market-analytics',{waitUntil:'networkidle'})
 await page.getByRole('tab',{name:'Build research'}).click()
 assert.equal(pathname(page),'/market-analytics')
 await desktop.close()
 const mobile=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
 const m=await mobile.newPage()
 await prepare(m)
 await m.goto(BASE+'/MarketIntelligence',{waitUntil:'networkidle'})
 const mnav=m.getByRole('navigation',{name:'Intelligence sections'})
 await mnav.getByRole('link',{name:'Evidence & Review'}).click()
 await m.locator('[data-intelligence-view="evidence"]').waitFor()
 assert.equal(pathname(m),'/MarketIntelligence/evidence')
 await noOverflow(m)
 await m.screenshot({path:fileURLToPath(new URL('mi04-mobile-evidence.png',SHOTS)),fullPage:true})
 await mobile.close()
 assert.deepEqual(visitedPrivate,[],'Never preload restricted CHUCK data')
 console.log('MI-04 browser checks passed: navigation, retention, legacy, mobile, no private preload')
}finally{await browser.close()}
