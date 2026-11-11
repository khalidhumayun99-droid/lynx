import test from 'node:test'
import assert from 'node:assert/strict'
import {handlePublicLeaderboard} from './public-gateway.ts'
const payload={
 ok:true,schema:'CHUCK_QBO_PUBLIC_LEADERBOARD/v1',asOf:'2026-11-12',month:'2026-11',
 mtd:{total:4,meetings:2,ndas:1,rfqs:1,client:'TOP SECRET'},
 previousMonth:{month:'2026-10',total:2,meetings:2,ndas:0,rfqs:0},
 last7:{total:4,meetings:2,ndas:1,rfqs:1},preceding7:{total:0,meetings:0,ndas:0,rfqs:0},
 mapping:{unattributedAtlQbos:1,unmappedSdrQbos:2,email:'not-published@private.invalid'},
 pace:{workingDaysElapsed:9,workingDaysInMonth:21,perWorkingDay:0.44,forecastReady:true,projectedMonthEnd:9},
 refresh:{forecastReady:true,lastSuccessfulRefreshAt:'2026-11-12T05:20:00Z',latestRefreshStatus:'Success',reason:null,rawRows:[{client:'SECRET'}]},
 atl:[{rank:1,name:'Karan P',qbos:2,meetings:2,ndas:0,rfqs:0,activeSdrs:2,perActiveSdr:1,client:'Secret Client'}],
 sdr:[{rank:1,name:'Ava Example',qbos:1,meetings:1,ndas:0,rfqs:0,sourceAtl:'Karan P',email:'ava@private.invalid'}],
 daily:[{date:'2026-11-10',qbos:2,recordIds:['private-id']}],
 client:'SECRET CLIENT'
}
function setup(data=payload){
 let calls=0
 const env={
  CHUCK_DATA_ENGINE:{fetch:async req=>{
   calls++
   assert.equal(new URL(req.url).pathname,'/v1/public/qbo-leaderboard')
   assert.equal(req.method,'GET')
   return Response.json(data)
  }},
  CHUCK_PUBLIC_QBO_RATE_LIMITER:{limit:async()=>({success:true})}
 }
 return {env,calls:()=>calls}
}
const req=(method='GET',path='/api/chuck-leaderboard')=>new Request('https://lynx.example.invalid'+path,{method})
test('public GET needs no session and forwards only listed counts + verified names',async()=>{
 const h=setup()
 const r=await handlePublicLeaderboard(req(),h.env)
 assert.equal(r.status,200)
 const text=await r.text()
 for(const bad of ['SECRET CLIENT','private.invalid','private-id','"email"','"recordIds"','"client"','"rawRows"'])assert(!text.includes(bad),bad)
 const p=JSON.parse(text)
 assert.equal(p.mtd.total,4)
 assert.equal(p.atl[0].name,'Karan P')
 assert.equal(p.sdr[0].name,'Ava Example')
 assert.equal(h.calls(),1)
})
test('denies query parameters and POST without ever calling CHUCK',async()=>{
 const h=setup()
 for(const request of [req('GET','/api/chuck-leaderboard?email=private'),req('POST'),req('GET','/api/chuck-leaderboard/record')]){
  const r=await handlePublicLeaderboard(request,h.env)
  assert([404,405].includes(r.status))
 }
 assert.equal(h.calls(),0)
})
test('rate limit and missing binding fail closed without CHUCK calls',async()=>{
 const h=setup()
 assert.equal((await handlePublicLeaderboard(req(),{...h.env,CHUCK_PUBLIC_QBO_RATE_LIMITER:{limit:async()=>({success:false})}})).status,429)
 assert.equal((await handlePublicLeaderboard(req(),{...h.env,CHUCK_PUBLIC_QBO_RATE_LIMITER:undefined})).status,503)
 assert.equal(h.calls(),0)
})
test('rejects malformed upstream data and never leaks raw fields',async()=>{
 for(const data of [
  {...payload,atl:[{...payload.atl[0],name:'person@private.invalid'}]},
  {...payload,sdr:[{...payload.sdr[0],qbos:-1}]},
  {...payload,mtd:{...payload.mtd,total:'4'}},
  {...payload,schema:'PRIVATE/full'}
 ]){
  const h=setup(data)
  const res=await handlePublicLeaderboard(req(),h.env)
  assert.equal(res.status,503)
  assert(!JSON.stringify(await res.json()).includes('SECRET CLIENT'))
 }
})
test('stale QFR flags suppress month-end forecast even if upstream sends one',async()=>{
 const h=setup({...payload,refresh:{forecastReady:false,reason:'stale_refresh'},pace:{...payload.pace,projectedMonthEnd:200}})
 const p=await (await handlePublicLeaderboard(req(),h.env)).json()
 assert.equal(p.pace.forecastReady,false)
 assert.equal(p.pace.projectedMonthEnd,null)
})
