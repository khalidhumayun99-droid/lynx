import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const source = path => readFileSync(new URL(path, import.meta.url), 'utf8')

test('SDR workspace has three independent destinations without changing the chat URL', () => {
  const app = source('../../src/App.tsx')
  const workspace = source('../../src/features/sdr/workspace.tsx')
  assert.match(app, /nextRole === 'sdr' \? '\/SDR' : '\/'/)
  for (const route of ['SDR', 'SDR/Insights', 'SDR/MindMap', 'SDRChat']) {
    assert.ok(app.includes('path="' + route + '"'), route)
  }
  assert.ok(app.includes('<SdrChat onBack={switchWorkspace} />'))
  for (const href of ['/SDRChat', '/SDR/Insights', '/SDR/MindMap']) {
    assert.ok(workspace.includes("href: '" + href + "'"), href)
  }
})

test('Insights and Mind Map are UI-only placeholders with no operational data access', () => {
  const insights = source('../page.tsx')
  const catalog = source('./catalog.ts')
  const workspace = source('../../src/features/sdr/workspace.tsx')
  assert.match(catalog, /SDR_DASHBOARDS: readonly SdrDashboard\[\] = \[\]/)
  assert.match(insights, /Your dashboards will appear here/)
  assert.match(workspace, /Blank mind map canvas/)
  for (const code of [insights, workspace, catalog]) {
    assert.doesNotMatch(code, /fetch\(|\.AI\.run|CHUCK_DATA_DB|R2_BUCKET|wrangler/i)
  }
})
