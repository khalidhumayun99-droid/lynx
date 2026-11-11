import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'

const generator=fileURLToPath(new URL('../../../scripts/generate-chuck-insights-config.mjs',import.meta.url))
function invoke(management,atls){
 return spawnSync(process.execPath,[generator],{
  encoding:'utf8',timeout:20000,
  env:{...process.env,CHUCK_INSIGHTS_MANAGEMENT_PASSWORD:management,
   CHUCK_INSIGHTS_ATL_PASSWORDS_JSON:JSON.stringify(atls)}
 })
}
test('short workspace codes generate salted hashes and private service tokens without printing raw passwords',()=>{
 const password='Admin@123'
 const atls={'ATL Alpha':'Alpha@12','ATL Beta':'Beta@123','ATL Gamma':'Gamma@12'}
 const result=invoke(password,atls)
 assert.equal(result.status,0,result.stderr.slice(0,300))
 const payload=result.stdout
 assert(!payload.includes(password))
 for(const candidate of Object.values(atls))assert(!payload.includes(candidate))
 const match=payload.match(/CHUCK_INSIGHTS_WORKSPACE_CONFIG_JSON \(set as encrypted LYNX Worker secret\):\n([^\n]+)/)
 assert(match,'missing password configuration')
 const config=JSON.parse(match[1])
 assert.equal(config.atls.length,3)
 assert.deepEqual(config.atls.map(x=>x.atl),Object.keys(atls))
 for(const x of [config.management,...config.atls]){
  assert.match(x.salt,/^[a-f0-9]{32}$/)
  assert.match(x.hash,/^[a-f0-9]{64}$/)
 }
 const session=payload.match(/CHUCK_INSIGHTS_SESSION_KEY \(LYNX secret\):\n([a-f0-9]+)/)
 const shared=payload.match(/CHUCK_INSIGHTS_INTERNAL_TOKEN \(same secret in LYNX and CHUCK under CHUCK_QBO_INSIGHTS_TOKEN\):\n([a-f0-9]+)/)
 assert.equal(session?.[1].length,96)
 assert.equal(shared?.[1].length,96)
})
test('rejects codes under eight characters or duplicate passwords',()=>{
 const short=invoke('short7!',{'ATL Alpha':'Alpha@12'})
 assert.notEqual(short.status,0)
 assert.match(short.stderr,/at least 8 characters/)
 const atlShort=invoke('Admin@123',{'ATL Alpha':'short7!'})
 assert.notEqual(atlShort.status,0)
 const same=invoke('Admin@123',{'ATL Alpha':'Admin@123'})
 assert.notEqual(same.status,0)
 assert.match(same.stderr,/unique/)
})
