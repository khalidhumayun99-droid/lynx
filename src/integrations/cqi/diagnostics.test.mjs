import test from 'node:test'
import assert from 'node:assert/strict'
import worker from '../../worker.ts'

const TOKEN = 'sdr-chat-diagnostics-secret-for-tests-only-0123456789'

function request(path, token = TOKEN, method = 'GET') {
  const headers = token == null ? {} : { 'X-CQI-Diagnostics-Token': token }
  return new Request('https://lynx.example.test' + path, { method, headers })
}

function makeEnv({ echoStatus = 'UP', ready = true } = {}) {
  const called = {
    echo: [],
    domain: [],
    assets: [],
  }

  const env = {
    CQI_DIAGNOSTICS_TOKEN: TOKEN,
    CQI_ECHO: {
      async fetch(req) {
        called.echo.push({ url: req.url, method: req.method })
        if (!ready) return new Response('unavailable', { status: 503 })
        return Response.json({
          service: 'CQI-01-ECHO',
          status: echoStatus,
          connection: 'UP',
          database: 'UP',
          read_only: true,
          extraPrivateData: 'DO_NOT_FORWARD',
        })
      },
    },
    DOMAIN_ENGINE: {
      async fetch(req) {
        called.domain.push(new URL(req.url).pathname)
        return Response.json({ routedTo: 'DOMAIN_ENGINE' })
      },
    },
    ASSETS: {
      async fetch(req) {
        called.assets.push(new URL(req.url).pathname)
        return new Response('existing Lynx assets', { status: 200 })
      },
    },
  }
  return { env, called }
}

test('missing diagnostics secret keeps the endpoint disabled and never calls ECHO', async () => {
  const { env, called } = makeEnv()
  delete env.CQI_DIAGNOSTICS_TOKEN
  const response = await worker.fetch(request('/api/cqi/diagnostics/ready'), env)
  assert.equal(response.status, 404)
  assert.equal(called.echo.length, 0)
})

test('missing or incorrect operator token fails closed', async () => {
  const { env, called } = makeEnv()
  for (const candidate of [null, 'wrong-token', 'x'.repeat(300)]) {
    const response = await worker.fetch(request('/api/cqi/diagnostics/ready', candidate), env)
    assert.equal(response.status, 404)
    assert.equal(response.headers.get('cache-control'), 'no-store')
  }
  assert.equal(called.echo.length, 0)
})

test('authenticated read-only diagnostic calls ECHO /ready through binding', async () => {
  const { env, called } = makeEnv()
  const response = await worker.fetch(request('/api/cqi/diagnostics/ready'), env)
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { ok: true, status: 'CONNECTED' })
  assert.deepEqual(called.echo, [{ url: 'https://echo.internal/ready', method: 'GET' }])
  assert.equal(called.domain.length, 0)
})

test('rejected methods do not call ECHO', async () => {
  const { env, called } = makeEnv()
  const response = await worker.fetch(request('/api/cqi/diagnostics/ready', TOKEN, 'POST'), env)
  assert.equal(response.status, 404)
  assert.equal(called.echo.length, 0)
})

test('unhealthy or malformed readiness does not leak upstream data', async () => {
  for (const opts of [{ ready: false }, { echoStatus: 'DOWN' }]) {
    const { env } = makeEnv(opts)
    const response = await worker.fetch(request('/api/cqi/diagnostics/ready'), env)
    assert.equal(response.status, 503)
    const raw = await response.text()
    assert.deepEqual(JSON.parse(raw), { ok: false, status: 'UNAVAILABLE' })
    assert.ok(!raw.includes('DO_NOT_FORWARD'))
  }
})

test('other CQI requests remain disabled: no public ask / preview / submit', async () => {
  const { env, called } = makeEnv()
  for (const path of ['/api/cqi/ask', '/api/cqi/preview', '/api/cqi/submit']) {
    const response = await worker.fetch(request(path, TOKEN, 'POST'), env)
    assert.equal(response.status, 404)
  }
  assert.equal(called.echo.length, 0)
})

test('existing Domain Engine and app asset routes remain unchanged', async () => {
  const { env, called } = makeEnv()
  const domain = await worker.fetch(request('/api/domain-intel', null), env)
  assert.equal(domain.status, 200)
  assert.deepEqual(await domain.json(), { routedTo: 'DOMAIN_ENGINE' })

  const assets = await worker.fetch(request('/some-lynx-page', null), env)
  assert.equal(await assets.text(), 'existing Lynx assets')

  assert.deepEqual(called.domain, ['/api/domain-intel'])
  assert.deepEqual(called.assets, ['/some-lynx-page'])
  assert.equal(called.echo.length, 0)
})
