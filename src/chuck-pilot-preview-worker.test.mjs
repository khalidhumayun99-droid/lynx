import test from 'node:test'
import assert from 'node:assert/strict'
import worker from './chuck-pilot-preview-worker.ts'

const request=(path,method='GET')=>new Request('https://pilot.example.invalid'+path,{method})
test('all production API routes return 404 without making any subrequest',async()=>{
 let calls=0
 const env={ASSETS:{fetch:async()=>{calls++;throw Error('Unexpected ASSETS fetch')}}}
 for(const path of ['/api','/api/chuck-insights/session','/api/chuck-insights/login',
  '/api/chuck-insights/snapshot','/api/chuck-insights/record','/api/admin-control/session']){
  const r=await worker.fetch(request(path),env)
  assert.equal(r.status,404,path)
  const body=await r.json()
  assert.equal(body.ok,false)
 }
 assert.equal(calls,0)
})
test('normal workspace routes use only synthetic static assets',async()=>{
 let calls=0
 const env={ASSETS:{fetch:async req=>{calls++;return new Response('<html>fictional</html>',{status:200})}}}
 const r=await worker.fetch(request('/Insights'),env)
 assert.equal(r.status,200)
 assert.equal(calls,1)
 assert.match(await r.text(),/fictional/)
})
test('non-GET asset mutations are rejected',async()=>{
 let calls=0
 const env={ASSETS:{fetch:async()=>{calls++;return new Response('unexpected')}}}
 const r=await worker.fetch(request('/Insights','POST'),env)
 assert.equal(r.status,405)
 assert.equal(calls,0)
})
