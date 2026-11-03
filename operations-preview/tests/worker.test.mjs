import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import worker from '../src/worker.ts'

const secret = 'sample-secret-longer-than-32-characters-for-tests-only'
let assetCount = 0
let backendCount = 0
const env = {
  OPS_PILOT_ENABLED: 'true',
  OPS_PILOT_ALLOWED_IPS: '203.0.113.50',
  OPS_PILOT_SHARED_SECRET: secret,
  ASSETS: { fetch: async request => {
    assetCount++
    return new Response('<!doctype html><title>Preview</title>', {
      headers: { 'Content-Type': 'text/html' },
    })
  } },
  OPERATIONS_API: { fetch: async request => {
    backendCount++
    assert.equal(request.headers.get('X-Lynx-Ops-Internal'), secret)
    assert.equal(request.headers.get('Cookie'), null)
    return Response.json({ ok: true, accounts: [] })
  } },
}
const request = (path, ip = '203.0.113.50') => new Request('https://preview.example' + path, {
  headers: { 'CF-Connecting-IP': ip, 'Cookie': 'does-not-get-forwarded' },
})

test('standalone Wrangler target, private service, fail-closed asset routing', () => {
  const pathname = fileURLToPath(new URL('../wrangler.jsonc', import.meta.url))
  const config = JSON.parse(fs.readFileSync(pathname, 'utf8'))
  assert.equal(config.name, 'lynx-operations-preview')
  assert.equal(config.workers_dev, true)
  assert.equal(config.assets.run_worker_first, true)
  assert.equal(config.services.length, 1)
  assert.equal(config.services[0].service, 'lynx-operations-api')
  assert.equal(config.d1_databases, undefined)
  assert.equal(config.vars, undefined)
})

test('unconfigured or unapproved network cannot load even static HTML', async () => {
  assetCount = 0
  const disabled = await worker.fetch(request('/operations'), {
    ...env, OPS_PILOT_ENABLED: undefined,
  })
  assert.equal(disabled.status, 403)
  assert.equal(disabled.headers.get('X-Ops-Preview-Denial'), 'pilot-flag-not-true')
  assert.equal(disabled.headers.get('X-Ops-Preview-Your-IP'), '203.0.113.50')
  const mismatched = await worker.fetch(request('/operations', '198.51.100.10'), env)
  assert.equal(mismatched.status, 403)
  assert.equal(mismatched.headers.get('X-Ops-Preview-Denial'), 'ip-not-in-allowlist')
  assert.equal(mismatched.headers.get('X-Ops-Preview-Your-IP'), '198.51.100.10')
  const noIp = await worker.fetch(new Request('https://preview.example/operations'), env)
  assert.equal(noIp.headers.get('X-Ops-Preview-Denial'), 'connecting-ip-missing')
  const noAllowlist = await worker.fetch(request('/operations'), {
    ...env, OPS_PILOT_ALLOWED_IPS: '',
  })
  assert.equal(noAllowlist.headers.get('X-Ops-Preview-Denial'), 'allowlist-empty')
  assert.equal(assetCount, 0)
})

test('only preview page/assets and exact operations API can be accessed', async () => {
  assert.equal((await worker.fetch(request('/'), env)).status, 302)
  assert.equal((await worker.fetch(request('/operations'), env)).status, 200)
  assert.equal((await worker.fetch(request('/assets/index-abc.css'), env)).status, 200)
  assert.equal((await worker.fetch(request('/MarketIntelligence'), env)).status, 404)
  assert.equal((await worker.fetch(request('/api/domain-intel'), env)).status, 404)
  backendCount = 0
  const response = await worker.fetch(request('/api/operations/accounts'), env)
  assert.equal(response.status, 200)
  assert.equal(backendCount, 1)
  assert.equal((await response.json()).ok, true)
})

test('backend read does not work without secret', async () => {
  assert.equal((await worker.fetch(request('/api/operations/accounts'), {
    ...env, OPS_PILOT_SHARED_SECRET: undefined,
  })).status, 503)
})
