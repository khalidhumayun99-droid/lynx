import test from 'node:test'
import assert from 'node:assert/strict'
import { readPrivateIntelligence } from './private-api.ts'

const called=[]
function fake(response,status=200){
  return async(url,init)=>{
    called.push({url,init})
    return new Response(JSON.stringify(response),{
      status,headers:{'content-type':'application/json'}
    })
  }
}

test('MI-04 disabled private API performs zero fetches',async()=>{
  called.length=0
  const result=await readPrivateIntelligence('meetings',{}, {fetchImpl:fake({ok:true,status:'archived'})})
  assert.deepEqual(result,{state:'disabled'})
  assert.equal(called.length,0)
})

test('MI-04 private API uses only exact same-origin POST with no cache or client roles',async()=>{
  called.length=0
  const data={ok:true,status:'archived',clientId:'bremer',meetings:[{id:'synthetic'}]}
  const result=await readPrivateIntelligence('meetings',{offset:0},{enabled:true,fetchImpl:fake(data)})
  assert.equal(result.state,'current')
  assert.deepEqual(result.data,data)
  assert.equal(called.length,1)
  assert.equal(called[0].url,'/api/mi-private/meetings')
  assert.equal(called[0].init.method,'POST')
  assert.equal(called[0].init.cache,'no-store')
  assert.equal(called[0].init.credentials,'same-origin')
  assert.equal(called[0].init.headers['content-type'],'application/json')
  assert.deepEqual(JSON.parse(called[0].init.body),{offset:0})
  assert(!JSON.stringify(called[0].init).includes('CHUCK_LYNX_READ_TOKEN'))
})

test('MI-04 unsupported operations and injected request fields never reach network',async()=>{
  called.length=0
  for(const [name,body] of [
    ['ingest',{}],['meetings',{clientId:'other'}],
    ['meeting',{meetingId:'../etc'}],
    ['assessments',{write:true}],['connected',[]],
    ['meeting',{meetingId:'cb_'+'1'.repeat(40),page:-1}],
  ]){
    const r=await readPrivateIntelligence(name,body,{enabled:true,fetchImpl:fake({ok:true,status:'current'})})
    assert.equal(r.state,'error')
  }
  assert.equal(called.length,0)
})

test('MI-04 differentiates unauthorized, disabled, empty, stale and unavailable',async()=>{
  const cases=[
    [403,{ok:false,error:'forbidden'},'unauthorized'],
    [404,{ok:false,error:'not configured'},'disabled'],
    [503,{ok:false,error:'private upstream detail'},'error'],
    [409,{ok:false,error:'changed'},'stale'],
    [200,{ok:true,status:'missing'},'empty'],
    [200,{ok:true,status:'stale'},'stale'],
    [200,{ok:true,status:'current',assessmentCount:0,offset:0,pageSize:20,hasMore:false,items:[]},'empty'],
    [200,{ok:true,status:'archived',meetings:[]},'empty','meetings'],
  ]
  for(const [status,data,state,route='assessments'] of cases){
    const result=await readPrivateIntelligence(route,{}, {enabled:true,fetchImpl:fake(data,status)})
    assert.equal(result.state,state,JSON.stringify({status,data,result}))
    assert(!JSON.stringify(result).includes('private upstream detail'))
  }
})

test('MI-04 malformed and oversized responses fail closed',async()=>{
  const broken=async()=>new Response('not JSON',{status:200})
  assert.equal((await readPrivateIntelligence('connected',{}, {enabled:true,fetchImpl:broken})).state,'error')
  const oversized=async()=>new Response('x'.repeat(512001),{status:200})
  assert.equal((await readPrivateIntelligence('connected',{}, {enabled:true,fetchImpl:oversized})).state,'error')
  const wrong=async()=>new Response(JSON.stringify({ok:true,status:'current',secret:'not a verified contract'}),{status:200})
  assert.equal((await readPrivateIntelligence('connected',{}, {enabled:true,fetchImpl:wrong})).state,'error')
})
test('MI-05 explicit source page read stays pinned, bounded and private',async()=>{
 called.length=0;
 const meetingId='cb_'+'a'.repeat(40),sourceHash='b'.repeat(64);
 const params={meetingId,sourceHash,sourceVersion:1,unitId:'1792080555.790929',cursor:0};
 const data={ok:true,status:'current',...params,unitVersion:1,contentHash:sourceHash,
  chunk:'summary',startOffset:0,endOffset:7,totalChars:7,hasMore:false,nextCursor:null,
  sourceUrl:'https://slack.com/archives/CFAKE/p123'};
 const result=await readPrivateIntelligence('evidence-page',params,{enabled:true,fetchImpl:fake(data)});
 assert.equal(result.state,'current');
 assert.equal(called[0].url,'/api/mi-private/evidence-page');
 assert.deepEqual(JSON.parse(called[0].init.body),params);
 assert.equal(called[0].init.cache,'no-store');
 called.length=0;
 for(const body of [{...params,sourceHash:'invalid'},{...params,cursor:1},
  {...params,clientId:'other'}]){
  const r=await readPrivateIntelligence('evidence-page',body,{enabled:true,fetchImpl:fake(data)});
  assert.equal(r.state,'error');
 }
 assert.equal(called.length,0);
});
test('MI-05 unpublished extracted intelligence is never shown as empty evidence',async()=>{
 const meetingId='cb_'+'a'.repeat(40),sourceHash='b'.repeat(64);
 const body={meetingId,sourceHash,sourceVersion:1,kind:'observations',offset:0};
 const response={ok:true,status:'not_processed'};
 const result=await readPrivateIntelligence('intelligence-page',body,{enabled:true,fetchImpl:fake(response)});
 assert.equal(result.state,'unprocessed');
 assert.equal((await readPrivateIntelligence('intelligence-page',{...body,offset:1},
  {enabled:true,fetchImpl:fake(response)})).state,'error');
 assert.equal((await readPrivateIntelligence('assessments',{offset:20},
  {enabled:true,fetchImpl:fake({ok:true,status:'current',graphHash:sourceHash,
   reportHash:sourceHash,rulebookVersion:'1.1.0',assessmentCount:21,
   offset:20,pageSize:20,hasMore:false,nextOffset:null,truncated:false,items:[{id:'asm_'+'1'.repeat(40)}]})})).state,'current');
});
