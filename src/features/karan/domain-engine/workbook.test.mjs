import test from 'node:test'
import assert from 'node:assert/strict'
import * as XLSX from 'xlsx'
import {
  CALL_DATA_HEADERS,
  EMAIL_DATA_HEADERS,
  buildDefaultWorkbook,
  inspectSeamlessWorkbook,
  isValidEmailAddress,
  mapDomainEngineCallRow,
  mapDomainEngineEmailRow,
} from './workbook.ts'

function makeSeamlessBuffer({ extraEmailValue = '' } = {}) {
  const workbook = XLSX.utils.book_new()

  const callSheet = XLSX.utils.aoa_to_sheet([
    [...CALL_DATA_HEADERS],
    [
      '2026-10-01',
      'Seamless Co',
      'Machinery',
      'Sam',
      'Caller',
      'sam@seamless.example',
      'Buyer',
      '111',
      '',
      '222',
      'https://linkedin.com/in/sam',
      'seamless.example',
      'OH',
      'US',
      'CT',
      'Campaign A',
      '40',
      'October',
      '2026',
      '',
      'Client A',
      'tag',
      'Product A',
      'Machining',
    ],
  ])

  const emailSheet = XLSX.utils.aoa_to_sheet([
    [...EMAIL_DATA_HEADERS, '', ''],
    [
      'Seamless Co',
      'Sam',
      'Caller',
      'sam@seamless.example',
      'Buyer',
      'seamless.example',
      'Campaign A',
      'Product A',
      extraEmailValue,
      '',
    ],
  ])

  XLSX.utils.book_append_sheet(workbook, callSheet, 'CALL_DATA')
  XLSX.utils.book_append_sheet(workbook, emailSheet, 'EMAIL_DATA')

  return XLSX.write(workbook, { type: 'array', bookType: 'xlsx' })
}

const coeRow = {
  date: '2026-10-22',
  company_name: 'Domain Engine Co',
  first_name: 'Dana',
  last_name: 'Buyer',
  email_id: 'dana@domain.example',
  job_title: 'Purchasing Manager',
  contact_phone: '333',
  extension: '44',
  company_phone: '555',
  linkedin_url: 'https://linkedin.com/in/dana',
  company_domain_name: 'domain.example',
  state: 'TX',
  country: 'US',
  time_zone: 'CT',
}

test('default CALL_DATA mapping keeps required operational fields intentionally blank', () => {
  const row = mapDomainEngineCallRow(coeRow)

  assert.equal(row.length, 24)
  assert.equal(row[0], '2026-10-22')
  assert.equal(row[1], 'Domain Engine Co')
  assert.equal(row[2], '')
  assert.equal(row[5], 'dana@domain.example')
  assert.equal(row[15], '')
  assert.equal(row[16], '')
  assert.equal(row[17], '')
  assert.equal(row[18], '')
  assert.equal(row[19], '')
  assert.equal(row[20], '')
  assert.equal(row[21], '')
  assert.equal(row[22], '')
  assert.equal(row[23], '')
})

test('EMAIL_DATA mapping only includes rows with a valid non-empty email', () => {
  assert.equal(isValidEmailAddress('dana@domain.example'), true)
  assert.equal(isValidEmailAddress(''), false)
  assert.equal(isValidEmailAddress('not-an-email'), false)

  const valid = mapDomainEngineEmailRow(coeRow)
  assert.deepEqual(valid, [
    'Domain Engine Co',
    'Dana',
    'Buyer',
    'dana@domain.example',
    'Purchasing Manager',
    'domain.example',
    '',
    '',
  ])

  assert.equal(mapDomainEngineEmailRow({ ...coeRow, email_id: '' }), null)
  assert.equal(mapDomainEngineEmailRow({ ...coeRow, email_id: 'invalid' }), null)
})

test('cleaned Seamless workbook accepts two trailing blank EMAIL_DATA columns', () => {
  const summary = inspectSeamlessWorkbook(makeSeamlessBuffer())
  assert.deepEqual(summary, { callRows: 1, emailRows: 1 })
})

test('cleaned Seamless workbook rejects non-empty data outside the 8-column EMAIL_DATA format', () => {
  assert.throws(
    () => inspectSeamlessWorkbook(makeSeamlessBuffer({ extraEmailValue: 'do-not-drop-me' })),
    /contains data after the expected final column/,
  )
})

test('default workbook appends Domain Engine rows without changing Seamless row values', () => {
  const result = buildDefaultWorkbook([coeRow], makeSeamlessBuffer())

  assert.deepEqual(result.summary, {
    domainEngineCallRows: 1,
    domainEngineEmailRows: 1,
    seamlessCallRows: 1,
    seamlessEmailRows: 1,
  })

  const callRows = XLSX.utils.sheet_to_json(
    result.workbook.Sheets.CALL_DATA,
    { header: 1, defval: '', raw: true },
  )
  const emailRows = XLSX.utils.sheet_to_json(
    result.workbook.Sheets.EMAIL_DATA,
    { header: 1, defval: '', raw: true },
  )

  assert.equal(callRows.length, 3)
  assert.equal(callRows[1][1], 'Seamless Co')
  assert.equal(callRows[1][15], 'Campaign A')
  assert.equal(callRows[2][1], 'Domain Engine Co')
  assert.equal(callRows[2][2], '')
  assert.equal(callRows[2][15], '')

  assert.equal(emailRows.length, 3)
  assert.equal(emailRows[1][0], 'Seamless Co')
  assert.equal(emailRows[1][6], 'Campaign A')
  assert.equal(emailRows[2][0], 'Domain Engine Co')
  assert.equal(emailRows[2][6], '')

  const emailRange = XLSX.utils.decode_range(result.workbook.Sheets.EMAIL_DATA['!ref'])
  assert.equal(emailRange.e.c, 7)
})
