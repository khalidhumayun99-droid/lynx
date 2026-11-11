import assert from 'node:assert/strict'
import test from 'node:test'
import worker from './atl-preview-worker.ts'
const origin = 'https://lynx-atl-preview.example'
const routed = []
const env = {ASSETS:{fetch:async req=>{routed.push(new URL(req.url).pathname);return new Response('HTML preview',{headers:{'content-type':'text/html'}})}}}

test('ATL preview returns synthetic mapped data with no private fields', async()=>{
 const a=await worker.fetch(new Request(origin+'/api/operations/accounts'),env)
 const b=await worker.fetch(new Request(origin+'/api/operations/sheets?limit=100&offset=0'),env)
 assert.equal(a.status,200);assert.equal(b.status,200)
 const aa=await a.json(),bb=await b.json()
 assert.equal(aa.ok,true);assert.equal(bb.ok,true);assert.equal(aa.preview,true);assert.equal(bb.preview,true)
 assert.ok(aa.accounts.length>=2);assert.ok(bb.sheets.length>=3)
 const groups=new Set(aa.accounts.map(x=>x.account_id))
 assert.ok(bb.sheets.every(x=>groups.has(x.account_id)))
 assert.ok(aa.accounts.every(x=>x.client_name.includes('Example')))
 assert.equal(a.headers.get('X-Preview-Data'),'synthetic')
 assert.equal(routed.length,0)
})
test('ATL preview accepts no dashboard writes', async()=>{
 for(const method of ['POST','PATCH','PUT','DELETE']) {
  const r=await worker.fetch(new Request(origin+'/api/operations/accounts',{method}),env)
  assert.equal(r.status,405);assert.match((await r.json()).error,/read-only/i)
 }
 assert.equal(routed.length,0)
})
test('ATL preview never exposes other API routes', async()=>{
 const r=await worker.fetch(new Request(origin+'/api/cqi/submit',{method:'POST'}),env)
 assert.equal(r.status,404); assert.equal(routed.length,0)
})
test('ATL route serves frontend and does not proxy external data', async()=>{
 const r=await worker.fetch(new Request(origin+'/ATLClusters'),env)
 assert.equal(r.status,200);assert.deepEqual(routed,['/ATLClusters'])
})
