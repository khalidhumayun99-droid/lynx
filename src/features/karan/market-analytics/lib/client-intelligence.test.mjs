import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {buildClientPilot} from '../client-pilot/clientIntelligence.js'

const root=new URL('../client-pilot/',import.meta.url)
const source=readFileSync(new URL('clientIntelligence.js',root))
const fixture=readFileSync(new URL('bremer-public-pilot.v1.json',root))
const input=()=>JSON.parse(fixture.toString('utf8'))
function gitBlobHash(content) {
  return createHash('sha1').update('blob '+content.length+'\0').update(content).digest('hex')
}

test('CHUCK source and public-only Bremer snapshot have exact accepted Git blob parity',()=>{
  assert.equal(gitBlobHash(source),'6e47d1a3d3e4b95d14f287e116069309fdecb8cd')
  assert.equal(gitBlobHash(fixture),'34e8adf5d9560224acbd7f91da98ed0bea3d75c9')
})

test('Bremer pilot uses public records only and refuses a QBO claim',()=>{
  const report=buildClientPilot(input())
  assert.equal(report.mode,'offline_public_source_manual_analysis')
  assert.equal(report.generatedFor,'2026-10-19')
  assert.equal(report.prospects.length,3)
  assert.equal(report.boundaries.confidentialDocuments,0)
  assert.equal(report.boundaries.confirmedQbos,0)
  assert.equal(report.boundaries.externalRequests,0)
  assert.equal(report.boundaries.aiCalls,0)
  assert.equal(report.boundaries.databaseWrites,0)
  assert.equal(report.boundaries.productionDeployments,0)
  assert.ok(report.prospects.every(p=>p.qualifiedBusinessOpportunity===false))
})

test('campaign data absent means no campaign winner can be displayed',()=>{
  const report=buildClientPilot(input())
  assert.equal(report.campaignStatus,'not_evaluable_without_authorized_campaign_records')
  assert.ok(report.prospects.every(p=>p.matchingCampaigns.length===0))
})

test('same-industry campaign cannot override a material-process mismatch',()=>{
  const report=input()
  report.campaigns=[{id:'test-aluminum',name:'Test aluminum program',
    targetIndustries:['food_processing_equipment'],targetProcesses:['aluminum_sand_casting']}]
  report.signals[0].buyerRequirement={material:'cast_iron',
    process:'cast_iron_sand_casting',directlyConfirmed:true}
  const output=buildClientPilot(report)
  const signal=output.prospects.find(p=>p.id==='gea-janesville-2026')
  assert.equal(signal.technicalFit,'technical_mismatch')
  assert.equal(signal.researchPriority,'hold')
  assert.equal(signal.matchingCampaigns.length,0)
})

test('public source leads retain dates, citations, and unknown buyer demand',()=>{
  const report=buildClientPilot(input())
  const leadIds=report.prospects.map(p=>p.id)
  assert.deepEqual(leadIds,[
    'gea-janesville-2026','vermeer-bondurant-2026','rehlko-kenosha-2026'
  ])
  for(const lead of report.prospects){
    assert.match(lead.sourceUrl,/^https:\/\//)
    assert.ok(lead.publishedAt<='2026-10-19')
    assert.equal(lead.buyerRequirement.directlyConfirmed,false)
    assert.equal(lead.evidenceStatus,'public_publisher_statement_not_buyer_demand')
    assert.ok(lead.discoveryQuestions.length>0)
    assert.ok(lead.sdrConversationQuestion.length>0)
  }
})

test('LYNX integration remains feature-scoped and uses safe existing route',()=>{
  const workspace=readFileSync(new URL('../workspace.tsx',import.meta.url),'utf8')
  const panel=readFileSync(new URL('../components/client-intelligence.tsx',import.meta.url),'utf8')
  assert.match(workspace,/id:'client',label:'Client intelligence'/)
  assert.match(workspace,/view==='client'\?<ClientIntelligencePanel\/>/)
  assert.match(panel,/data-lynx-client-intelligence="bremer-public-only"/)
  assert.match(panel,/rel="noopener noreferrer"/)
  assert.doesNotMatch(panel,/fetch\s*\(|axios|localStorage|sessionStorage|MI_API_TOKEN|CLOUDFLARE_API_TOKEN|innerHTML|dangerouslySetInnerHTML/)
})
