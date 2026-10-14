import test from 'node:test'
import assert from 'node:assert/strict'
import {
  cqiBrowserEnabled,
  previewClientQuestion,
  submitClientQuestion,
} from './chat.ts'

const input = { clientId: 'DPI', question: 'Can DPI machine Inconel?' }

test('CQI browser remains disabled by default; no token in application code', () => {
  assert.equal(cqiBrowserEnabled(), false)
})

test('preview sends only client ID and question, not actor identity or ingress token', async () => {
  const requests = []
  const fakeFetch = async (url, init) => {
    requests.push({ url, init })
    return Response.json({
      status:'PREVIEW_REQUIRED',
      client_name:'DPI Inc.',
      question:input.question,
      confirmation_token:'hmac-signed-preview-token',
      confirmation_expires_at:'2026-10-14T16:00:00Z',
      question_id:null,
    })
  }
  const preview = await previewClientQuestion(input, fakeFetch)
  assert.equal(preview.status, 'PREVIEW_REQUIRED')
  assert.equal(preview.clientName, 'DPI Inc.')
  assert.equal(preview.confirmationToken, 'hmac-signed-preview-token')
  assert.equal(requests.length, 1)
  assert.equal(requests[0].url, '/api/cqi/preview')
  assert.deepEqual(JSON.parse(requests[0].init.body), {
    client_id:'DPI', question:input.question
  })
  assert.equal(requests[0].init.credentials, 'same-origin')
  assert.equal(requests[0].init.cache, 'no-store')
  assert.equal(requests[0].init.headers['X-CQI-Ingress-Token'], undefined)
})

test('submit includes signed confirmation but no privileged backend actor', async () => {
  let payload
  const fakeFetch = async (_url, init) => {
    payload = JSON.parse(init.body)
    return Response.json({
      status:'HANDOFF',client_name:'DPI Inc.',
      question_id:'question-id',handoff_status:'SAVED_AWAITING_REVIEW_ROUTING',
    })
  }
  const response = await submitClientQuestion({
    ...input,confirmationToken:'signed-token',eventKey:'unique-event-key',
  }, fakeFetch)
  assert.equal(response.status, 'HANDOFF')
  assert.equal(response.questionId, 'question-id')
  assert.equal(response.handoffStatus, 'SAVED_AWAITING_REVIEW_ROUTING')
  assert.deepEqual(payload, {
    client_id:'DPI',question:input.question,
    confirmation_token:'signed-token',event_key:'unique-event-key',
  })
})

test('unapproved or structurally incomplete ANSWERED is never shown as trusted', async () => {
  const fakeFetch = async () => Response.json({
    status:'ANSWERED',answer_payload:{text:'Unapproved or incomplete text'},
  })
  const result=await previewClientQuestion(input,fakeFetch)
  assert.equal(result.status, 'UNAVAILABLE')
  assert.equal(result.answer, undefined)
})

test('approved answer requires verification metadata and displays source refs', async () => {
  const fakeFetch=async()=>Response.json({
    status:'ANSWERED',
    answer_payload:{text:'Verified synthetic example only.'},
    verified_at:'2026-10-14T00:00:00Z',
    approval_version:2,sensitivity:'PUBLIC',
    provenance_refs:['source-1']
  })
  const response=await previewClientQuestion(input,fakeFetch)
  assert.equal(response.status,'ANSWERED')
  assert.equal(response.answer?.text,'Verified synthetic example only.')
  assert.deepEqual(response.answer?.sourceRefs,['source-1'])
})

test('missing auth backend route, server failure and invalid client fail closed', async () => {
  const notFound=async()=>new Response('',{status:404})
  assert.equal((await previewClientQuestion(input,notFound)).status,'UNAVAILABLE')
  assert.equal((await submitClientQuestion({...input,confirmationToken:'one',eventKey:'two'},notFound)).status,'UNAVAILABLE')
  let called=false
  const trap=async()=>{called=true;return Response.json({status:'PREVIEW_REQUIRED'})}
  const invalid=await previewClientQuestion({...input,clientId:'DPI other'},trap)
  assert.equal(invalid.status,'UNAVAILABLE')
  assert.equal(called,false)
})

test('no signed preview means no submission request',async()=>{
  let called=false
  const fakeFetch=async()=>{called=true;return Response.json({status:'HANDOFF'})}
  const result=await submitClientQuestion({...input,confirmationToken:'',eventKey:'event'},fakeFetch)
  assert.equal(result.status,'UNAVAILABLE')
  assert.equal(called,false)
})
