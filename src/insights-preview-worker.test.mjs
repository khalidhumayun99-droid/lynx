import assert from 'node:assert/strict'
import test from 'node:test'
import worker from './insights-preview-worker.ts'
const origin='https://lynx-insights-preview.example'
function harness(){
 const calls=[]
 return {calls,env:{ASSETS:{fetch:async req=>{calls.push({path:new URL(req.url).pathname,method:req.method});return new Response('Sample LYNX page',{headers:{'Content-Type':'text/html'}})}}}}
}
test('SDR demo preview serves workspaces, Insights, profiles, clusters, meetings and a safe chat route',async()=>{
 const {calls,env}=harness()
 const paths=['/','/SDR','/Insights','/Insights/sdrs','/Insights/sdr/demo-ava','/Insights/clusters','/Insights/meetings','/Insights/compare','/Insights/pace','/Insights/clients','/Insights/client/Example%20Precision%20Systems','/SDRChat','/ATLClusters']
 for(const path of paths){
  const response=await worker.fetch(new Request(origin+path),env)
  assert.equal(response.status,200,path)
 }
 assert.deepEqual(calls.map(x=>x.path),paths)
})
test('SDR preview never serves unrelated COE, SIR or private API routes',async()=>{
 const {calls,env}=harness()
 for(const path of ['/COEOps','/operations','/MarketIntelligence','/api/operations/accounts','/api/chuck/qbo','/api/cqi/ask']){
  const res=await worker.fetch(new Request(origin+path),env)
  assert.equal(res.status,404,path)
 }
 assert.equal(calls.length,0)
})
test('SDR preview rejects all dashboard write methods before static assets',async()=>{
 const {calls,env}=harness()
 for(const method of ['POST','PATCH','PUT','DELETE']){
  const response=await worker.fetch(new Request(origin+'/Insights/sdr/demo-ava',{method}),env)
  assert.equal(response.status,405,method)
 }
 assert.equal(calls.length,0)
})
test('SDR preview allows compiled assets only with GET / HEAD',async()=>{
 const {calls,env}=harness()
 assert.equal((await worker.fetch(new Request(origin+'/assets/index-aabb.js'),env)).status,200)
 assert.equal((await worker.fetch(new Request(origin+'/assets/index-aabb.js',{method:'HEAD'}),env)).status,200)
 assert.equal((await worker.fetch(new Request(origin+'/sensitive/data.json'),env)).status,404)
 assert.equal(calls.length,2)
})

test('SDR workspace hub is read-only, fictional and cannot be used to access COE',async()=>{
 const {calls,env}=harness()
 const home=await worker.fetch(new Request(origin+'/SDR'),env)
 assert.equal(home.status,200)
 assert.equal(home.headers.get('X-Preview-Data'),'fictional-only')
 assert.deepEqual(calls.map(x=>x.path),['/SDR'])
})
