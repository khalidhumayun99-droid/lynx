import test from 'node:test'
import assert from 'node:assert/strict'
import {createHmac} from 'node:crypto'
import {fastPilotConfiguration} from '../../../scripts/rekey-chuck-management-hmac-v2.mjs'
const mapping=[
 ['Karan P','KP@CHUCK'],
 ['Karan H','KH@CHUCK'],
 ['Bedavyas Goswami','BED@CHUCK']
]
test('new CHUCK role config has only HMAC tags, not plaintext pilot codes',()=>{
 const {sessionKey,config}=fastPilotConfiguration()
 assert.equal(config.version,'v2')
 assert.match(sessionKey,/^[0-9a-f]{96}$/)
 assert.deepEqual(config.atls.map(x=>x.atl),mapping.map(x=>x[0]))
 const tag=p=>createHmac('sha256',sessionKey).update(p).digest('hex')
 assert.equal(config.management.tag,tag('ADMIN@CHUCK'))
 mapping.forEach(([name,code],i)=>{
  assert.equal(config.atls[i].atl,name)
  assert.equal(config.atls[i].tag,tag(code))
 })
 const serialized=JSON.stringify(config)
 for(const code of ['ADMIN@CHUCK',...mapping.map(x=>x[1])])assert(!serialized.includes(code))
 assert(!serialized.includes(sessionKey))
})
test('rekey invalidates previous login sessions and tags',()=>{
 const old=fastPilotConfiguration(),next=fastPilotConfiguration()
 assert.notEqual(old.sessionKey,next.sessionKey)
 assert.notEqual(old.config.management.tag,next.config.management.tag)
 assert.notEqual(old.config.atls[0].tag,next.config.atls[0].tag)
})
