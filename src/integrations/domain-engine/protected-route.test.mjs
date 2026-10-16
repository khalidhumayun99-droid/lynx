import test from 'node:test'
import assert from 'node:assert/strict'
import { handleDomainEngineRoute } from './protected-route.ts'

function makeEnv() {
  const forwarded = []

  return {
    forwarded,
    env: {
      DOMAIN_ENGINE: {
        async fetch(request) {
          forwarded.push(new URL(request.url).pathname)
          return Response.json({ ok: true, forwarded: true })
        },
      },
    },
  }
}

test('domain-intel fails closed when Access verification fails', async () => {
  const { env, forwarded } = makeEnv()
  const response = await handleDomainEngineRoute(
    new Request('https://lynx.test/api/domain-intel?website=example.com'),
    env,
    async () => null,
  )
  const body = await response.json()

  assert.equal(response.status, 403)
  assert.equal(body.ok, false)
  assert.equal(body.error, 'Verified LYNX access is required.')
  assert.deepEqual(forwarded, [])
})

test('verification queue also requires verified LYNX access', async () => {
  const { env, forwarded } = makeEnv()
  const response = await handleDomainEngineRoute(
    new Request('https://lynx.test/api/verification-queue', { method: 'POST' }),
    env,
    async () => null,
  )

  assert.equal(response.status, 403)
  assert.deepEqual(forwarded, [])
})

test('verified domain-intel request forwards through the service binding', async () => {
  const { env, forwarded } = makeEnv()
  const response = await handleDomainEngineRoute(
    new Request('https://lynx.test/api/domain-intel?website=example.com'),
    env,
    async () => ({
      userId: 'U_test',
      teamId: 'T_LYNX',
      channelId: 'C_SDR_CHAT',
      threadId: 'thread_test',
      policyKey: 'T_LYNX:U_test',
    }),
  )
  const body = await response.json()

  assert.equal(response.status, 200)
  assert.equal(body.forwarded, true)
  assert.deepEqual(forwarded, ['/api/domain-intel'])
})

test('health remains non-sensitive and forwards without Access verification', async () => {
  const { env, forwarded } = makeEnv()
  let verificationCalls = 0

  const response = await handleDomainEngineRoute(
    new Request('https://lynx.test/api/health'),
    env,
    async () => {
      verificationCalls += 1
      return null
    },
  )

  assert.equal(response.status, 200)
  assert.equal(verificationCalls, 0)
  assert.deepEqual(forwarded, ['/api/health'])
})

test('unrelated routes are ignored by the Domain Engine bridge', async () => {
  const { env, forwarded } = makeEnv()
  const response = await handleDomainEngineRoute(
    new Request('https://lynx.test/api/not-domain-engine'),
    env,
    async () => null,
  )

  assert.equal(response, null)
  assert.deepEqual(forwarded, [])
})
