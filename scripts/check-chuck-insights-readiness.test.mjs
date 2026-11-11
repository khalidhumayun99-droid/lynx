import test from 'node:test'
import assert from 'node:assert/strict'
import {evaluateSettings} from './check-chuck-insights-readiness.mjs'

const secret=name=>({name,type:'secret_text',text:'SECRET_NOT_FOR_OUTPUT'})
const plain=(name,text)=>({name,type:'plain_text',text})
const binding=(name,type)=>({name,type})
const lynx={
 bindings:[
  binding('CHUCK_DATA_ENGINE','service'),
  binding('CHUCK_INSIGHTS_LOGIN_RATE_LIMITER','ratelimit'),
  secret('CHUCK_INSIGHTS_WORKSPACE_CONFIG_JSON'),
  secret('CHUCK_INSIGHTS_SESSION_KEY'),
  secret('CHUCK_INSIGHTS_INTERNAL_TOKEN'),
  plain('CHUCK_INSIGHTS_ENABLED','false')
 ]
}
const chuck={
 bindings:[binding('CHUCK_DATA_DB','d1'),secret('CHUCK_QBO_INSIGHTS_TOKEN'),
  plain('CHUCK_QBO_INSIGHTS_ENABLED','false')]
}
test('reports configured private integration as ready but disabled until owner activates flags',()=>{
 const result=evaluateSettings(lynx,chuck)
 assert.equal(result.credentialsReady,true)
 assert.equal(result.activated,false)
 assert.deepEqual(result.missing,[])
 assert.equal(result.flags.lynx,false)
 assert.equal(result.flags.chuck,false)
 assert.ok(!JSON.stringify(result).includes('SECRET_NOT_FOR_OUTPUT'))
})
test('detects every missing protected binding without guessing credential values',()=>{
 const result=evaluateSettings({bindings:[]},{bindings:[]})
 assert.equal(result.credentialsReady,false)
 assert.equal(result.activated,false)
 assert.ok(result.missing.includes('LYNX:CHUCK_INSIGHTS_SESSION_KEY'))
 assert.ok(result.missing.includes('CHUCK:CHUCK_DATA_DB'))
 assert.ok(result.missing.includes('LYNX:CHUCK_INSIGHTS_LOGIN_RATE_LIMITER'))
})
test('does not call flags activated if only one worker has been enabled',()=>{
 const enabledLynx={bindings:lynx.bindings.map(x=>x.name==='CHUCK_INSIGHTS_ENABLED'?plain(x.name,'true'):x)}
 const result=evaluateSettings(enabledLynx,chuck)
 assert.equal(result.credentialsReady,true)
 assert.equal(result.flags.lynx,true)
 assert.equal(result.flags.chuck,false)
 assert.equal(result.activated,false)
})
