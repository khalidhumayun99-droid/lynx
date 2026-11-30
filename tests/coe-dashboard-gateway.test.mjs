import test from 'node:test'
import assert from 'node:assert/strict'
import {handleCoeDashboard} from '../src/integrations/coe-dashboard/gateway.ts'
test('dashboard rejects non-POST and missing/foreign origin and absent OTP',async()=>{
 const url='https://lynx.example/api/coe-dashboard'
 assert.equal((await handleCoeDashboard(new Request(url),{})).status,405)
 assert.equal((await handleCoeDashboard(new Request(url,{method:'POST'}),{})).status,403)
 assert.equal((await handleCoeDashboard(new Request(url,{method:'POST',headers:{Origin:'https://lynx.example'}}),{})).status,403)
})
