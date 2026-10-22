import test from 'node:test'
import assert from 'node:assert/strict'
import { INTELLIGENCE_VIEWS, getIntelligenceView } from './intelligence-navigation.ts'

const expected = [
  ['overview', 'Overview', '/MarketIntelligence'],
  ['internal', 'Internal Intelligence', '/MarketIntelligence/internal'],
  ['external', 'External Intelligence', '/MarketIntelligence/external'],
  ['implications', 'What It Means to Us', '/MarketIntelligence/implications'],
  ['evidence', 'Evidence & Review', '/MarketIntelligence/evidence'],
]

test('MI-04 has exactly the five permanent, shareable intelligence areas', () => {
  assert.deepEqual(INTELLIGENCE_VIEWS.map(v=>[v.id,v.label,v.path]), expected)
  assert.equal(new Set(INTELLIGENCE_VIEWS.map(v=>v.path)).size,5)
  assert(INTELLIGENCE_VIEWS.every(v=>v.summary.length>20))
})

test('MI-04 resolves deep links case-insensitively without swallowing legacy routes', () => {
  for(const [id, , path] of expected){
    assert.equal(getIntelligenceView(path),id)
    assert.equal(getIntelligenceView(path.toLowerCase()+'/'),id)
  }
  assert.equal(getIntelligenceView('/market-analytics'),null)
  assert.equal(getIntelligenceView('/MarketIntelligence/unknown'),null)
  assert.equal(getIntelligenceView('/MarketIntelligence/internal/export'),null)
  assert.equal(getIntelligenceView('/'),null)
})