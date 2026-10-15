import test from 'node:test'
import assert from 'node:assert/strict'
import {SDR_CHAT_TTL_MS,startEphemeralChat} from './ephemeral-chat.ts'
import {askPublicClientQuestion,publicPilotStatus} from './public-chat.ts'

function fakeClock(){
  let current=1_000_000,seq=0
  const timers=new Map()
  return {
    clock:{
      now:()=>current,
      schedule:(callback,delay)=>{const id=++seq;timers.set(id,{callback,at:current+delay});return id},
      cancel:id=>timers.delete(id)
    },
    setNow:t=>{current=t},
    runNext(){
      const next=[...timers.entries()].sort((a,b)=>a[1].at-b[1].at)[0]
      assert.ok(next,'Timer must exist')
      const [id,task]=next
      timers.delete(id)
      current=Math.max(current,task.at)
      task.callback()
    },
    get timers(){return timers.size}
  }
}

test('15-minute session resets chat exactly at deadline and each subsequent period',()=>{
  const fake=fakeClock()
  let clears=0
  const manager=startEphemeralChat(()=>{clears++},fake.clock)
  assert.equal(SDR_CHAT_TTL_MS,900_000)
  fake.setNow(1_000_000+SDR_CHAT_TTL_MS-1)
  assert.equal(manager.ensureFresh(),true)
  assert.equal(clears,0)
  fake.runNext()
  assert.equal(clears,1)
  fake.runNext()
  assert.equal(clears,2)
  manager.destroy()
  assert.equal(fake.timers,0)
})

test('background wake after 15 minutes clears chat and late timer does not double-clear',()=>{
  const fake=fakeClock()
  let clears=0
  const controller=startEphemeralChat(()=>{clears++},fake.clock)
  fake.setNow(1_000_000+SDR_CHAT_TTL_MS+150_000)
  assert.equal(controller.ensureFresh(),false)
  assert.equal(clears,1)
  assert.equal(fake.timers,1,'One next deadline only')
  controller.destroy()
  assert.equal(fake.timers,0)
  assert.equal(controller.ensureFresh(),false)
})

test('New Chat renews expiry clock; destroying tab controller cancels scheduled callbacks',()=>{
  const fake=fakeClock()
  let clears=0
  const controller=startEphemeralChat(()=>{clears++},fake.clock)
  fake.setNow(1_000_000+300_000)
  controller.renew()
  assert.equal(fake.timers,1)
  fake.setNow(1_000_000+900_000)
  assert.equal(controller.ensureFresh(),true)
  assert.equal(clears,0)
  fake.runNext()
  assert.equal(clears,1)
  controller.destroy()
  assert.equal(fake.timers,0)
})

test('public status probe has no cookies, login token, stored session or redirects',async()=>{
  let request
  const fake=async(path,options)=>{
    request={path,options}
    return Response.json({status:'ACTIVE',clients:['DPI']})
  }
  const status=await publicPilotStatus(fake)
  assert.deepEqual(status,{enabled:true,clients:['DPI']})
  assert.equal(request.path,'/api/cqi/public/status')
  assert.equal(request.options.credentials,'omit')
  assert.equal(request.options.redirect,'error')
  assert.equal(request.options.cache,'no-store')
})

test('disabled or malformed pilot status never allows live answering',async()=>{
  for(const response of [
    Response.json({status:'DISABLED'},{status:404}),
    Response.json({status:'ACTIVE',clients:['DPI','../OTHER']}),
    Response.json({status:'ACTIVE',clients:['DPI','DPI']}),
    Response.json({status:'ACTIVE',clients:[]}),
    Response.json({status:'LOGIN_REQUIRED'}),
  ]){
    const result=await publicPilotStatus(async()=>response.clone())
    assert.deepEqual(result,{enabled:false,clients:[]})
  }
})

test('public browser answer uses only client and question; never sends or receives private metadata',async()=>{
  let observed
  const fake=async(path,options)=>{
    observed={path,options}
    return Response.json({
      status:'ANSWERED',client_id:'DPI',client_name:'DPI Inc.',
      answer_payload:{text:'Synthetic, ATL-approved PUBLIC statement.'},
      approval_version:3,verified_at:'2026-10-15T00:00:00Z',
      sensitivity:'PUBLIC',provenance_refs:['INTERNAL'],
      confirmation_token:'secret-do-not-render',actor:{user_id:'private'}
    })
  }
  const answer=await askPublicClientQuestion({
    clientId:'DPI',question:'What does DPI produce?'
  },fake)
  assert.equal(answer.status,'ANSWERED')
  assert.equal(answer.text,'Synthetic, ATL-approved PUBLIC statement.')
  assert.ok(!JSON.stringify(answer).includes('INTERNAL'))
  assert.ok(!JSON.stringify(answer).includes('secret-do-not-render'))
  assert.equal(observed.path,'/api/cqi/public/answer')
  assert.deepEqual(JSON.parse(observed.options.body),{
    client_id:'DPI',question:'What does DPI produce?'
  })
  assert.equal(observed.options.credentials,'omit')
  assert.equal(observed.options.cache,'no-store')
  assert.equal(observed.options.referrerPolicy,'no-referrer')
  assert.equal(observed.options.redirect,'error')
})

test('public browser refuses INTERNAL, wrong-client, incomplete answers and denied status',async()=>{
  const invalid=[
    {status:'ANSWERED',client_id:'DPI',answer_payload:{text:'SECRET'},
      sensitivity:'INTERNAL',approval_version:2,verified_at:'2026-10-15T00:00:00Z'},
    {status:'ANSWERED',client_id:'OTHER',answer_payload:{text:'SECRET'},
      sensitivity:'PUBLIC',approval_version:2,verified_at:'2026-10-15T00:00:00Z'},
    {status:'ANSWERED',client_id:'DPI',answer_payload:{text:'SECRET'},
      sensitivity:'PUBLIC',approval_version:0,verified_at:'2026-10-15T00:00:00Z'},
    {status:'ANSWERED',client_id:'DPI',answer_payload:{text:'SECRET'},
      sensitivity:'PUBLIC',approval_version:2,verified_at:undefined}
  ]
  for(const data of invalid){
    const result=await askPublicClientQuestion({
      clientId:'DPI',question:'A test question'
    },async()=>Response.json(data))
    assert.equal(result.status,'UNAVAILABLE')
    assert.ok(!JSON.stringify(result).includes('SECRET'))
  }
  const unknown=await askPublicClientQuestion({
    clientId:'DPI',question:'unknown'
  },async()=>Response.json({status:'NO_APPROVED_ANSWER',question_id:'private-ref'}))
  assert.deepEqual(unknown,{
    status:'NO_APPROVED_ANSWER',
    message:'No publicly approved answer is available for this question.'
  })
})

test('public browser shows rate limiting without leaking backend details',async()=>{
  const result=await askPublicClientQuestion({
    clientId:'DPI',question:'Test question'
  },async()=>Response.json({secret:'never leaked'},{status:429}))
  assert.equal(result.status,'UNAVAILABLE')
  assert.match(result.message,/try again in a minute/)
  assert.ok(!JSON.stringify(result).includes('never leaked'))
})

test('public browser never sends invalid questions or client IDs and fails closed on outage',async()=>{
  let count=0
  const fake=async()=>{count++;throw Error('should not run')}
  const attempts=[
    {clientId:'../VAULT',question:'test'},
    {clientId:'DPI',question:''},
    {clientId:'DPI',question:'X'.repeat(601)}
  ]
  for(const x of attempts){
    const result=await askPublicClientQuestion(x,fake)
    assert.equal(result.status,'UNAVAILABLE')
  }
  assert.equal(count,0)
  const outage=await askPublicClientQuestion({clientId:'DPI',question:'Question'},fake)
  assert.equal(outage.status,'UNAVAILABLE')
  assert.equal(count,1)
})
