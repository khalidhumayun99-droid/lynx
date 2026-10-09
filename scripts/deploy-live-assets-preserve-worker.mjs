import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

const accountId = process.env.CLOUDFLARE_ACCOUNT_ID || '9516a6377e8b5eee2c559fff3f69dd5c'
const apiToken = process.env.CLOUDFLARE_API_TOKEN
const workerName = process.env.CLOUDFLARE_WORKER_NAME || 'lynx'
const distDir = process.env.ASSETS_DIRECTORY || 'dist'

if (!apiToken) {
  throw new Error('Missing CLOUDFLARE_API_TOKEN')
}

const apiBase = 'https://api.cloudflare.com/client/v4'

async function cfJson(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${apiToken}`,
      ...(options.headers || {}),
    },
  })

  const text = await response.text()
  let json
  try {
    json = JSON.parse(text)
  } catch {
    throw new Error(`Cloudflare returned non-JSON (${response.status}): ${text.slice(0, 500)}`)
  }

  if (!response.ok || json.success === false) {
    throw new Error(
      `Cloudflare API failed (${response.status}): ${JSON.stringify(json.errors || json)}`,
    )
  }

  return json.result
}

function mimeType(filePath) {
  const ext = path.extname(filePath).toLowerCase()
  return {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.mjs': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.ico': 'image/x-icon',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2',
    '.txt': 'text/plain; charset=utf-8',
  }[ext] || 'application/octet-stream'
}

function walk(dir, base = '') {
  const files = []

  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name)
    const rel = path.join(base, entry.name)

    if (entry.isDirectory()) {
      files.push(...walk(abs, rel))
    } else if (entry.isFile()) {
      files.push({ abs, rel })
    }
  }

  return files
}

const builtFiles = walk(distDir)
if (!builtFiles.length) {
  throw new Error(`No built assets found in ${distDir}`)
}

const manifest = {}
const byHash = new Map()

for (const file of builtFiles) {
  const bytes = fs.readFileSync(file.abs)
  const extension = path.extname(file.rel).replace(/^\./, '')
  const hash = crypto
    .createHash('sha256')
    .update(bytes.toString('base64') + extension)
    .digest('hex')
    .slice(0, 32)

  const webPath = '/' + file.rel.split(path.sep).join('/')
  manifest[webPath] = { hash, size: bytes.length }
  byHash.set(hash, { ...file, bytes, type: mimeType(file.rel) })
}

console.log(`Prepared manifest for ${builtFiles.length} assets`)

// Read the exact live Worker code before touching anything.
const currentScriptResponse = await fetch(
  `${apiBase}/accounts/${accountId}/workers/scripts/${workerName}/content/v2`,
  {
    headers: { Authorization: `Bearer ${apiToken}` },
  },
)

if (!currentScriptResponse.ok) {
  throw new Error(
    `Could not read live Worker source (${currentScriptResponse.status}): ${await currentScriptResponse.text()}`,
  )
}

const currentScriptBytes = Buffer.from(await currentScriptResponse.arrayBuffer())
const currentScriptText = currentScriptBytes.toString('utf8')

// Safety check: do not replace production with the older GitHub backend.
for (const requiredMarker of ['/api/domain-intel', '/api/verification-queue', 'domain_engine_verification_queue']) {
  if (!currentScriptText.includes(requiredMarker)) {
    throw new Error(
      `Safety stop: current live Worker is missing expected marker ${requiredMarker}. No deployment performed.`,
    )
  }
}

console.log('Live Worker backend safety markers confirmed')

// Read current bindings/settings so all non-asset bindings can be inherited.
const settings = await cfJson(
  `${apiBase}/accounts/${accountId}/workers/scripts/${workerName}/settings`,
)

const currentBindings = Array.isArray(settings?.bindings) ? settings.bindings : []
const inheritedBindings = []

for (const binding of currentBindings) {
  if (!binding?.name) continue
  if (binding.name === 'ASSETS' || binding.type === 'assets') continue

  inheritedBindings.push({
    name: binding.name,
    type: 'inherit',
    version_id: 'latest',
  })
}

inheritedBindings.push({ name: 'ASSETS', type: 'assets' })

console.log(
  'Preserving bindings:',
  inheritedBindings.map((binding) => binding.name).join(', '),
)

// Register the new asset manifest.
const session = await cfJson(
  `${apiBase}/accounts/${accountId}/workers/scripts/${workerName}/assets-upload-session`,
  {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ manifest }),
  },
)

let completionJwt = session.jwt
const buckets = Array.isArray(session.buckets) ? session.buckets : []

for (let index = 0; index < buckets.length; index += 1) {
  const bucket = buckets[index]
  const form = new FormData()

  for (const hash of bucket) {
    const file = byHash.get(hash)
    if (!file) throw new Error(`Missing local file for requested asset hash ${hash}`)

    form.append(
      hash,
      new Blob([file.bytes.toString('base64')], { type: file.type }),
      path.basename(file.rel),
    )
  }

  const upload = await fetch(
    `${apiBase}/accounts/${accountId}/workers/assets/upload?base64=true`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${session.jwt}` },
      body: form,
    },
  )

  const uploadText = await upload.text()
  let uploadJson
  try {
    uploadJson = JSON.parse(uploadText)
  } catch {
    throw new Error(
      `Asset upload returned non-JSON (${upload.status}): ${uploadText.slice(0, 500)}`,
    )
  }

  if (!upload.ok || uploadJson.success === false) {
    throw new Error(
      `Asset upload failed (${upload.status}): ${JSON.stringify(uploadJson.errors || uploadJson)}`,
    )
  }

  if (uploadJson.result?.jwt) completionJwt = uploadJson.result.jwt
  console.log(`Uploaded asset batch ${index + 1}/${buckets.length}`)
}

if (!completionJwt) {
  throw new Error('No completion JWT was returned for the asset set')
}

const metadata = {
  main_module: 'worker.js',
  compatibility_date: settings?.compatibility_date || '2026-10-01',
  compatibility_flags: settings?.compatibility_flags || [],
  bindings: inheritedBindings,
  assets: {
    jwt: completionJwt,
    config: {
      not_found_handling: 'single-page-application',
      run_worker_first: ['/api/*'],
    },
  },
  annotations: {
    'workers/message': 'Update LYNX frontend assets while preserving live Worker backend',
  },
}

const deployForm = new FormData()
deployForm.append(
  'metadata',
  new Blob([JSON.stringify(metadata)], { type: 'application/json' }),
  'metadata.json',
)
deployForm.append(
  'worker.js',
  new Blob([currentScriptBytes], { type: 'application/javascript+module' }),
  'worker.js',
)

const deployResponse = await fetch(
  `${apiBase}/accounts/${accountId}/workers/scripts/${workerName}?bindings_inherit=strict`,
  {
    method: 'PUT',
    headers: { Authorization: `Bearer ${apiToken}` },
    body: deployForm,
  },
)

const deployText = await deployResponse.text()
let deployJson
try {
  deployJson = JSON.parse(deployText)
} catch {
  throw new Error(
    `Worker upload returned non-JSON (${deployResponse.status}): ${deployText.slice(0, 500)}`,
  )
}

if (!deployResponse.ok || deployJson.success === false) {
  throw new Error(
    `Worker upload failed (${deployResponse.status}): ${JSON.stringify(deployJson.errors || deployJson)}`,
  )
}

console.log('LYNX frontend assets deployed while preserving current live Worker code')
