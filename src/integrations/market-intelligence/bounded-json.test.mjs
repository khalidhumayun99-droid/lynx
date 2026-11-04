import test from 'node:test'
import assert from 'node:assert/strict'
import {readBoundedJson} from './bounded-json.ts'

test('bounded JSON reader cancels oversized streams using UTF-8 bytes',async()=>{
 let cancelled=false,reads=0
 const stream=new ReadableStream({
  pull(controller){reads++;controller.enqueue(new TextEncoder().encode('"'+('é'.repeat(2200))+'"'))},
  cancel(){cancelled=true}
 },{highWaterMark:0})
 await assert.rejects(readBoundedJson(new Request('https://example.invalid',{method:'POST',body:stream,duplex:'half'}),4096),/TOO_LARGE/)
 assert.equal(cancelled,true)
 assert.equal(reads,1)
})

test('bounded JSON reader cancels oversized upstream responses at the byte cap',async()=>{
 let cancelled=false,reads=0
 const response=new Response(new ReadableStream({
  pull(controller){reads++;controller.enqueue(new Uint8Array(6000).fill(32))},
  cancel(){cancelled=true}
 },{highWaterMark:0}))
 await assert.rejects(readBoundedJson(response,10240),/TOO_LARGE/)
 assert.equal(cancelled,true)
 assert.equal(reads,2)
})

test('bounded JSON reader parses only a complete valid UTF-8 JSON document',async()=>{
 assert.deepEqual(await readBoundedJson(Response.json({ok:true}),64),{ok:true})
 await assert.rejects(readBoundedJson(new Response(new Uint8Array([0xff])),64),/encoded data|JSON/)
})
