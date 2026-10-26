import test from 'node:test'
import assert from 'node:assert/strict'
import * as XLSX from 'xlsx'
import {
  activityReportCsv,
  buildDailyReportWorkbook,
  currentFocus,
  dailyStats,
  dispatchesFor,
  parseCleanerExport,
  pendingVerifications,
  samplePreview,
  verificationLabel,
} from './model.ts'

function workbookBuffer(rows) {
  const book = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([['Example cover']]), 'Intro')
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([
    ['Generated report'],
    [],
    ['workbook_id', 'workbook_name', 'workbook_owner', 'campaign', 'lead_count'],
    ...rows,
  ]), 'coe_workbooks')
  return XLSX.write(book, { type: 'array', bookType: 'xlsx' })
}

test('COE cleaner metadata import finds coe_workbooks behind introductory sheet and title rows', () => {
  const records = parseCleanerExport(workbookBuffer([
    ['wk-001', 'Sheet 1.csv', 'owner-1', 'Campaign A', 100],
    ['wk-002', 'Sheet 2.csv', 'owner-2', '', 25],
  ]), 'cleaner.xlsx')
  assert.equal(records.length, 2)
  assert.deepEqual(records[0], {
    id: 'wk-001',
    name: 'Sheet 1.csv',
    owner: 'owner-1',
    importedAt: undefined,
    client: undefined,
    campaign: 'Campaign A',
    focus: undefined,
    contacts: 100,
    fileUrl: undefined,
  })
  assert.equal(records[1].campaign, undefined)
})

test('CSV works and identical workbook IDs are deduplicated without inventing missing fields', () => {
  const csv = 'workbook_id,workbook_name,workbook_owner\nwk-001,Sheet.csv,COE-A\nwk-001,Sheet.csv,COE-A\n'
  const input = new TextEncoder().encode(csv).buffer
  const records = parseCleanerExport(input, 'workbooks.csv')
  assert.equal(records.length, 1)
  assert.equal(records[0].client, undefined)
  assert.equal(records[0].contacts, undefined)
})

test('reject malformed metadata and conflicting duplicate workbook names', () => {
  const csv = 'workbook_id,workbook_name,workbook_owner\nwk-001,Sheet A.csv,A\nwk-001,Sheet B.csv,A'
  assert.throws(() => parseCleanerExport(new TextEncoder().encode(csv).buffer, 'data.csv'), /Conflicting workbook names/)
  assert.throws(() => parseCleanerExport(new TextEncoder().encode('name,owner\nx,y').buffer, 'bad.csv'), /workbook_id/)
})

test('SDR handoffs and client verification stay independent, even after a client reply', () => {
  const day = '2026-10-26'
  const demo = samplePreview(day)
  const events = demo.activities
  assert.equal(dispatchesFor('DEMO-101', events).length, 1)
  assert.equal(verificationLabel('DEMO-101', events), 'Awaiting reply (1)')
  assert.equal(dispatchesFor('DEMO-102', events).length, 0)
  assert.equal(verificationLabel('DEMO-102', events), 'Replied · Changes requested')
  assert.equal(pendingVerifications(events).length, 1)

  const stats = dailyStats(demo.workbooks, events, day)
  assert.equal(stats.registered, 4)
  assert.equal(stats.sharedSheets, 1)
  assert.equal(stats.dispatchEvents, 1)
  assert.equal(stats.awaitingReply, 1)
  assert.equal(stats.replies, 1)
})

test('multiple handoffs of one workbook count as one unique sheet shared', () => {
  const day = '2026-10-26'
  const demo = samplePreview(day)
  demo.activities.push({
    id: 'extra-sdr', workbookId: 'DEMO-101', kind: 'sdr_share',
    occurredOn: day, recordedAt: day + 'T12:00:00Z', recipient: 'SDR Charlie',
  })
  const stats = dailyStats(demo.workbooks, demo.activities, day)
  assert.equal(stats.dispatchEvents, 2)
  assert.equal(stats.sharedSheets, 1)
})

test('priority focus changes are visible without overwriting cleaner-supplied campaign', () => {
  const day = '2026-10-26'
  const demo = samplePreview(day)
  demo.activities.push({
    id: 'strategy', workbookId: 'DEMO-101', kind: 'focus_change',
    occurredOn: day, recordedAt: day + 'T15:00:00Z',
    focus: 'Focus on German plant managers', priority: 'high',
  })
  assert.equal(currentFocus(demo.workbooks[0], demo.activities), 'Focus on German plant managers')
  assert.equal(demo.workbooks[0].campaign, 'HVAC Outreach')
  assert.equal(dailyStats(demo.workbooks, demo.activities, day).priorityUpdates, 1)
})

test('CSV report exports activity evidence and protects formulas in imported filenames', () => {
  const day = '2026-10-26'
  const demo = samplePreview(day)
  demo.workbooks[0].name = '=SUM(1,2)'
  const report = activityReportCsv(demo.workbooks, demo.activities, day, day)
  assert.ok(report.includes('"\'=SUM(1,2)"'))
  assert.ok(report.includes('WORKBOOK_ID'))
  assert.ok(report.includes('SDR Alpha, SDR Beta'))
  assert.ok(!report.includes('Sample_Aerospace_Suppliers.csv'))
})

test('simple daily Excel report has a summary and independent movement log', () => {
  const day = '2026-10-26'
  const sample = samplePreview(day)
  const workbook = buildDailyReportWorkbook(sample.workbooks, sample.activities, day)
  assert.deepEqual(workbook.SheetNames, ['Daily Summary', 'Sheet Movements'])
  const summary = XLSX.utils.sheet_to_json(workbook.Sheets['Daily Summary'], {header: 1})
  assert.ok(summary.some((row) => row[0] === 'Sheets shared with SDRs (unique)' && row[1] === 1))
  const log = XLSX.utils.sheet_to_json(workbook.Sheets['Sheet Movements'], {header: 1})
  assert.equal(log.length, 5)
  assert.ok(log.some((row) => row[1] === 'Client replied'))
})

test('neutral client reply is distinct from client approval', () => {
  const day = '2026-10-26'
  const sample = samplePreview(day)
  sample.activities.push({
    id: 'neutral-1', workbookId: 'DEMO-101', kind: 'client_reply',
    occurredOn: day, recordedAt: day + 'T12:00:00Z',
    requestId: 'demo-verify', outcome: 'received',
  })
  assert.equal(verificationLabel('DEMO-101', sample.activities), 'Replied · Reply received (not reviewed)')
  assert.equal(pendingVerifications(sample.activities).length, 0)
})
