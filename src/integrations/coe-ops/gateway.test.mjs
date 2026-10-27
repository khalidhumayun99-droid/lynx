import assert from 'node:assert/strict'
import { test } from 'node:test'
import { webcrypto } from 'node:crypto'
import { handleCoeOpsRequest } from './gateway.ts'

if (!globalThis.crypto) globalThis.crypto = webcrypto

const ORIGIN = 'https://lynx.example.com'
const ISSUER = 'https://example-team.cloudflareaccess.com'
const AUD = '0123456789abcdef0123456789abcdef'
const SERVER_KEY = 'X'.repeat(48)
const ENV = {
  COE_OPS_ACCESS_TEAM_DOMAIN: ISSUER,
  COE_OPS_ACCESS_AUD: AUD,
  COE_OPS_API_KEY: SERVER_KEY,
  COE_OPS_API: {
    async fetch(req) {
      upstreamCalls.push({ url: req.url, method: req.method, headers: req.headers })
      assert.equal(req.headers.get('Authorization'), 'Bearer ' + SERVER_KEY)
      assert.equal(req.headers.get('Cf-Access-Jwt-Assertion'), null)
      return Response.json(req.method === 'GET'
        ? { records: [{ client: 'acro', leads: 300 }] }
        : { record: { id: '1', sdr: 'SHARED' } })
    },
  },
}
const pair = await crypto.subtle.generateKey(
  { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048,
    publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
  true, ['sign', 'verify'],
)
const publicJwk = await crypto.subtle.exportKey('jwk', pair.publicKey)
const keyHeader = { alg: 'RS256', kid: 'insidejobsales-test-key' }
const b64url = x => Buffer.from(x).toString('base64url')
async function token(email, overrides = {}) {
  const now = Math.floor(Date.now() / 1000)
  const claims = {
    iss: ISSUER, aud: AUD, email, iat: now - 5, exp: now + 600, ...overrides,
  }
  const signed = b64url(JSON.stringify(keyHeader)) + '.' + b64url(JSON.stringify(claims))
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', pair.privateKey, new TextEncoder().encode(signed))
  return signed + '.' + b64url(signature)
}
function request(path, jwt, opts = {}) {
  return new Request(ORIGIN + path, {
    method: opts.method || 'GET',
    headers: {
      ...(jwt ? { 'Cf-Access-Jwt-Assertion': jwt } : {}),
      ...(opts.origin ? { Origin: opts.origin } : {}),
      ...(opts.method && opts.method !== 'GET' ? { 'Content-Type': 'application/json' } : {}),
      ...(opts.headers || {}),
    },
    ...(opts.body ? { body: JSON.stringify(opts.body) } : {}),
  })
}
let upstreamCalls = []
const savedFetch = globalThis.fetch
globalThis.fetch = async (requestOrUrl, init) => {
  const url = String(requestOrUrl)
  if (url === ISSUER + '/cdn-cgi/access/certs')
    return Response.json({ keys: [{ ...publicJwk, kid: keyHeader.kid, alg: 'RS256', use: 'sig' }] })
  throw Error('Unexpected network request: ' + url)
}
const clear = () => { upstreamCalls = [] }

try {
  await test('valid signed company email reads the sheet with no browser key', async () => {
    clear()
    const res = await handleCoeOpsRequest(request('/api/coe-ops/sheets', await token('User@INSIDEJOBSALES.COM')), ENV)
    assert.equal(res.status, 200)
    assert.equal((await res.json()).records[0].client, 'acro')
    assert.equal(upstreamCalls.length, 1)
    assert.equal(upstreamCalls[0].url, 'https://coe-ops-api.internal/api/sheets')
  })
  await test('no Access JWT fails closed without contacting the database', async () => {
    clear()
    const res = await handleCoeOpsRequest(request('/api/coe-ops/sheets'), ENV)
    assert.equal(res.status, 403)
    assert.equal(upstreamCalls.length, 0)
  })
  await test('valid external and suffix-spoof domains are rejected', async () => {
    for (const email of ['other@gmail.com', 'other@insidejobsales.com.evil.org', 'insidejobsales.com@evil.org']) {
      clear()
      const res = await handleCoeOpsRequest(request('/api/coe-ops/sheets', await token(email)), ENV)
      assert.equal(res.status, 403, email)
      assert.equal(upstreamCalls.length, 0)
    }
  })
  await test('wrong Access audience, issuer and expired tokens fail closed', async () => {
    const bad = [
      { aud: 'outside-app-audience-2026' },
      { iss: 'https://outside-team.cloudflareaccess.com' },
      { exp: Math.floor(Date.now()/1000)-1 },
    ]
    for (const claim of bad) {
      clear()
      const res = await handleCoeOpsRequest(request('/api/coe-ops/sheets', await token('ops@insidejobsales.com', claim)), ENV)
      assert.equal(res.status, 403)
      assert.equal(upstreamCalls.length, 0)
    }
  })
  await test('missing Worker secret fails closed for authorized employee', async () => {
    clear()
    const env = { ...ENV, COE_OPS_API_KEY: undefined }
    const res = await handleCoeOpsRequest(request('/api/coe-ops/sheets', await token('ops@insidejobsales.com')), env)
    assert.equal(res.status, 503)
    assert.equal(upstreamCalls.length, 0)
  })
  await test('missing Worker service binding fails closed for authorized employee', async () => {
    clear()
    const env = { ...ENV, COE_OPS_API: undefined }
    const res = await handleCoeOpsRequest(request('/api/coe-ops/sheets', await token('ops@insidejobsales.com')), env)
    assert.equal(res.status, 503)
    assert.equal(upstreamCalls.length, 0)
  })
  await test('legitimate same-origin edits work; cross-site edits denied', async () => {
    clear()
    const jwt = await token('ops@insidejobsales.com')
    const payload = { version: 1, sdr: 'SHARED' }
    const allowed = await handleCoeOpsRequest(request('/api/coe-ops/sheets/1', jwt, { method: 'PUT', origin: ORIGIN, body: payload }), ENV)
    assert.equal(allowed.status, 200)
    assert.equal(upstreamCalls.length, 1)
    const denied = await handleCoeOpsRequest(request('/api/coe-ops/sheets/1', jwt, { method: 'PUT', origin: 'https://untrusted.example', body: payload }), ENV)
    assert.equal(denied.status, 403)
    assert.equal(upstreamCalls.length, 1)
  })
  await test('unknown API paths and query strings are denied', async () => {
    clear()
    const jwt = await token('ops@insidejobsales.com')
    assert.equal((await handleCoeOpsRequest(request('/api/coe-ops/sheets?secret=1', jwt), ENV)).status, 404)
    assert.equal((await handleCoeOpsRequest(request('/api/coe-ops/secret', jwt), ENV)).status, 405)
    assert.equal(upstreamCalls.length, 0)
  })
} finally {
  globalThis.fetch = savedFetch
}
