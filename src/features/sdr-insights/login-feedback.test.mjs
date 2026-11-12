import test from 'node:test'
import assert from 'node:assert/strict'
import {loginFailureMessage,acceptedButSessionMissingMessage} from './login-feedback.ts'
test('login UX does not conflate invalid codes, cross-origin denial, rate limits, disabled route and server outage',()=>{
 const statuses=[400,401,403,404,429,503]
 const messages=statuses.map(loginFailureMessage)
 assert.equal(new Set(messages).size,statuses.length)
 assert.match(loginFailureMessage(401),/rejected.*code/i)
 assert.match(loginFailureMessage(403),/origin security/i)
 assert.match(loginFailureMessage(429),/one minute/i)
 assert.match(loginFailureMessage(503),/temporarily unavailable/i)
 assert.match(loginFailureMessage(404),/not have live CHUCK/i)
})
test('accepted login but failed session is explained without displaying credentials',()=>{
 assert.match(acceptedButSessionMissingMessage(401),/code was accepted/)
 assert.match(acceptedButSessionMissingMessage(401),/browser/)
 for(const message of [loginFailureMessage(401),acceptedButSessionMissingMessage(401)]){
  assert(!message.includes('CHUCK_INSIGHTS_INTERNAL_TOKEN'))
  assert(!message.includes('__Host-chuck-insights='))
 }
})
