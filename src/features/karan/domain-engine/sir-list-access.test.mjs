import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const gateway = readFileSync(new URL('../../../worker.ts', import.meta.url), 'utf8')
const page = readFileSync(new URL('./page.tsx', import.meta.url), 'utf8')

test('SIR named lists are forwarded without the SDR employee session', () => {
  assert.ok(gateway.includes("'/api/domain-intel/lists'"))
  assert.ok(gateway.includes('DOMAIN_ENGINE_ROUTES.has(pathname)'))
  assert.ok(gateway.includes('[a-f0-9-]{36}'))
  assert.ok(gateway.includes('return env.DOMAIN_ENGINE.fetch(request)'))
  assert.ok(!gateway.includes('authorizeLynxDomainList'))
})

test('SIR named list controls display without an OTP prompt', () => {
  assert.ok(page.includes('Named Prospecting Lists'))
  assert.ok(page.includes('getSavedDomainLists()'))
  assert.ok(page.includes('Save List'))
  assert.ok(page.includes('Open saved list'))
  assert.ok(!page.includes('SlackOtpGate'))
  assert.ok(!page.includes('Sign in to manage lists'))
  assert.ok(!page.includes('listsAuthorized'))
})

test('the separate SDR login route is preserved', () => {
  assert.ok(gateway.includes("if(pathname.startsWith('/api/lynx-auth/'))return handleLynxOtp(request,env)"))
})
