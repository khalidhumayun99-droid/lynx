import assert from 'node:assert/strict'
import test from 'node:test'
import { buildAtlClusterOverview, calculateQboPace } from './model.ts'

const accounts = [
  { account_id: 'acct_1', client_name: 'Bremer', atl_name: 'Karan P', sir_name: 'SIR A' },
  { account_id: 'acct_2', client_name: 'Equimin', atl_name: 'Karan P', sir_name: 'SIR A' },
  { account_id: 'acct_3', client_name: 'Corey', atl_name: 'Karan H', sir_name: 'SIR B' },
  { account_id: 'acct_4', client_name: 'Unknown', atl_name: '', sir_name: '' },
]
const sheet = (id, account_id, processed_at, opts = {}) => ({
  workbook_id: id, account_id, client_name: 'unused', atl_name: account_id === 'acct_3' ? 'Karan H' : 'Karan P',
  processed_at, total_leads: 100, mapping_status: 'MATCHED',
  sdr_sharing_status: 'SHARED', client_verification_status: 'APPROVED',
  ...opts,
})
const NOW = new Date('2026-11-10T12:00:00Z')

test('groups accounts by current ATL and measures actual 7-day delivery throughput, not QBOs', () => {
  const rows = [
    sheet('recent-1','acct_1','2026-11-10T09:00:00Z'),
    sheet('recent-2','acct_2','2026-11-04T08:00:00Z',{sdr_sharing_status:'NOT_SHARED',client_verification_status:'AWAITING_REPLY',total_leads:25}),
    sheet('previous','acct_1','2026-11-03T08:00:00Z',{total_leads:80}),
    sheet('other','acct_3','2026-11-08T08:00:00Z',{total_leads:50}),
  ]
  const result = buildAtlClusterOverview(accounts, rows, NOW, 7)
  assert.equal(result.clusters.length,2)
  const karanP = result.clusters.find(x => x.atl === 'Karan P')
  assert.ok(karanP)
  assert.equal(karanP.accounts,2)
  assert.equal(karanP.workbooks,2)
  assert.equal(karanP.previousWorkbooks,1)
  assert.equal(karanP.leads,125)
  assert.equal(karanP.shared,1)
  assert.equal(karanP.awaitingReply,1)
  assert.equal(karanP.workbooksPerDay,2/7)
  assert.equal(result.clusters.find(x=>x.atl==='Karan H').workbooks,1)
})

test('marks missing, conflicting and unmatched sheet mappings as unattributed, never inventing ATL performance', () => {
  const rows = [
    sheet('conflict','acct_1','2026-11-09T09:00:00Z',{atl_name:'Other ATL'}),
    sheet('unmatched','acct_unknown','2026-11-09T09:00:00Z',{mapping_status:'UNMATCHED'}),
    sheet('empty','acct_4','2026-11-09T09:00:00Z',{atl_name:''}),
    sheet('good','acct_1','2026-11-09T09:00:00Z'),
    sheet('good','acct_1','2026-11-09T09:00:00Z'),
  ]
  const result=buildAtlClusterOverview(accounts,rows,NOW,7)
  assert.equal(result.unattributedWorkbooks,3)
  assert.equal(result.clusters.find(x=>x.atl==='Karan P').workbooks,1)
  assert.equal(result.clusters.find(x=>x.atl==='Karan P').leads,100)
})

test('uses India calendar dates at month/week boundaries, not UTC midnight', () => {
  const rows=[
    sheet('todayIST','acct_1','2026-11-03T19:10:00Z'),
    sheet('prevIST','acct_1','2026-11-03T18:10:00Z'),
  ]
  const result=buildAtlClusterOverview(accounts,rows,NOW,7)
  assert.equal(result.clusters.find(x=>x.atl==='Karan P').workbooks,1)
  assert.equal(result.clusters.find(x=>x.atl==='Karan P').previousWorkbooks,1)
})

test('preserves null targets instead of manufacturing a month-end forecast', () => {
  assert.deepEqual(calculateQboPace(12,null,10,30), {target:null,remaining:null,requiredPerDay:null,projected:null,onTrack:null})
})

test('calculates on-pace and recovery pace using day-aligned targets', () => {
  assert.deepEqual(calculateQboPace(12,30,10,30), {
    target:30,remaining:18,requiredPerDay:0.9,projected:36,onTrack:true,
  })
  assert.deepEqual(calculateQboPace(2,30,10,30), {
    target:30,remaining:28,requiredPerDay:1.4,projected:6,onTrack:false,
  })
})

test('does not manufacture required pace when all days have elapsed',()=>{
  assert.deepEqual(calculateQboPace(25,30,30,30),{
    target:30,remaining:5,requiredPerDay:null,projected:25,onTrack:false,
  })
})
