import test from 'node:test'
import assert from 'node:assert/strict'
import {pbkdf2Sync} from 'node:crypto'
import {pilotConfiguration} from '../../../scripts/provision-chuck-insights-live.mjs'
const expected={management:'ADMIN@CHUCK',atls:[
 ['Karan P','KP@CHUCK'],['Karan H','KH@CHUCK'],['Bedavyas Goswami','BED@CHUCK']
]}
test('server hash configuration exactly matches the approved four pilot codes and current canonical ATL labels',()=>{
 const {config,sessionKey,internalToken}=pilotConfiguration()
 assert.equal(config.version,'v1')
 assert.equal(config.atls.length,3)
 assert.deepEqual(config.atls.map(x=>x.atl),expected.atls.map(x=>x[0]))
 function validate(entry,password){
  assert.match(entry.salt,/^[a-f0-9]{32}$/)
  assert.match(entry.hash,/^[a-f0-9]{64}$/)
  const hash=pbkdf2Sync(password,Buffer.from(entry.salt,'hex'),140000,32,'sha256').toString('hex')
  assert.equal(hash,entry.hash)
 }
 validate(config.management,expected.management)
 for(let i=0;i<3;i++)validate(config.atls[i],expected.atls[i][1])
 assert.match(sessionKey,/^[a-f0-9]{96}$/)
 assert.match(internalToken,/^[a-f0-9]{96}$/)
 assert.notEqual(sessionKey,internalToken)
 assert(!JSON.stringify(config).includes(expected.management))
 for(const [,code] of expected.atls)assert(!JSON.stringify(config).includes(code))
})
test('reprovisioning yields new salts and service tokens; no static hash or internal key',()=>{
 const a=pilotConfiguration(),b=pilotConfiguration()
 assert.notEqual(a.config.management.salt,b.config.management.salt)
 assert.notEqual(a.config.management.hash,b.config.management.hash)
 assert.notEqual(a.sessionKey,b.sessionKey)
 assert.notEqual(a.internalToken,b.internalToken)
})
