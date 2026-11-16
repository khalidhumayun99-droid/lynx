import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const gateway = readFileSync(new URL('../../../worker.ts', import.meta.url), 'utf8')
const page = readFileSync(new URL('./page.tsx', import.meta.url), 'utf8')

test('SIR named lists are reachable without the SDR employee session', () => {
  assert.match(gateway, /'\\/api\\/domain-intel\\/lists'/)
  assert.match(gateway, /DOMAIN_ENGINE_ROUTES\\.has\\(pathname\\)/)
  assert.match(gateway, /domain-intel.*lists.*36/)
  assert.doesNotMatch(gateway, /authorizeLynxDomainList/)
  assert.match(gateway, /return env\\.DOMAIN_ENGINE\\.fetch\\(request\\)/)
})

test('SIR named lists present save and open controls without an OTP prompt', () => {
  assert.match(page, /Named Prospecting Lists/)
  assert.match(page, /getSavedDomainLists\\(\\)/)
  assert.match(page, /Save List/)
  assert.match(page, /Open saved list/)
  assert.doesNotMatch(page, /SlackOtpGate|Sign in to manage lists|listsAuthorized/)
})

test('the separate SDR login route is still available', () => {
  assert.match(gateway, /if\\(pathname\\.startsWith\\('\\/api\\/lynx-auth\\/'\\)\\)return handleLynxOtp\\(request,env\\)/)
})
