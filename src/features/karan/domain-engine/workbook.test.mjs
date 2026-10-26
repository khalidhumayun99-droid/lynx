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
  parseDomainMappingFile,
} from './workbook.ts'

function makeSeamlessBuffer({
  extraEmailValue = '',
  campaign = 'Campaign A',
  secondCampaign = campaign,
} = {}) {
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
      campaign,
      '40',
      'October',
      '2026',
      '',
      'Client A',
      'tag-a',
      'Product A',
      'Machining',
    ],
    [
      '2026-10-01',
      'Second Seamless Co',
      'Industrial',
      'Alex',
      'Caller',
      'alex@second.example',
      'Sourcing Manager',
      '333',
      '',
      '444',
      'https://linkedin.com/in/alex',
      'second.example',
      'MI',
      'US',
      'ET',
      secondCampaign,
      '40',
      'October',
      '2026',
      '',
      'Client A',
      'tag-a',
      'Different Product',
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
      campaign,
      'Product A',
      extraEmailValue,
      '',
    ],
  ])

  XLSX.utils.book_append_sheet(workbook, callSheet, 'CALL_DATA')
  XLSX.utils.book_append_sheet(workbook, emailSheet, 'EMAIL_DATA')

  return XLSX.write(workbook, { type: 'array', bookType: 'xlsx' })
}

function makeMappingXlsx(rows) {
  const workbook = XLSX.utils.book_new()
  const sheet = XLSX.utils.aoa_to_sheet([
    ['DOMAIN', 'INDUSTRY', 'PRODUCT', 'CAMPAIGN'],
    ...rows,
  ])
  XLSX.utils.book_append_sheet(workbook, sheet, 'Mapping')
  return XLSX.write(workbook, { type: 'array', bookType: 'xlsx' })
}

function makeMappingCsv(rows) {
  const lines = [
    'DOMAIN,INDUSTRY,PRODUCT,CAMPAIGN',
    ...rows.map((row) => row.map((value) => '"' + String(value).replaceAll('"', '""') + '"').join(',')),
  ]
  return new TextEncoder().encode(lines.join('\n')).buffer
}

const coeRow = {
  date: '2026-10-22',
  company_name: 'Domain Engine Co',
  first_name: 'Dana',
  last_name: 'Buyer',
  email_id: 'dana@domain.example',
  job_title: 'Purchasing Manager',
  contact_phone: '555-1000',
  extension: '44',
  company_phone: '555-2000',
  linkedin_url: 'https://linkedin.com/in/dana',
  company_domain_name: 'www.domain.example',
  state: 'TX',
  country: 'US',
  time_zone: 'CT',
}

const defaults = {
  campaign: '',
  weekNumber: '40',
  month: 'October',
  year: '2026',
  client: 'Client A',
  tags: 'tag-a',
  manufacturingProcess: 'Machining',
}

const mapping = new Map([
  ['domain.example', { industry: 'Precision Manufacturing', product: 'Components', campaign: 'Campaign X' }],
  ['extra.example', { industry: 'Unused Industry', product: 'Unused Product', campaign: 'Campaign Unused' }],
])

test('Seamless inspection extracts only consistent campaign-level defaults', () => {
  const summary = inspectSeamlessWorkbook(makeSeamlessBuffer())

  assert.equal(summary.callRows, 2)
  assert.equal(summary.emailRows, 1)
  assert.deepEqual(summary.defaults, defaults)
})

test('Seamless inspection allows multiple existing campaigns because COE campaign is mapped separately', () => {
  const summary = inspectSeamlessWorkbook(makeSeamlessBuffer({ secondCampaign: 'Campaign B' }))
  assert.equal(summary.callRows, 2)
  assert.equal(summary.defaults.campaign, '')
})

test('domain mapping accepts XLSX, normalizes domains, and keeps extra domains available but unused', () => {
  const summary = parseDomainMappingFile(
    makeMappingXlsx([
      ['https://www.domain.example/path', 'Precision Manufacturing', 'Components', 'Campaign X'],
      ['extra.example', 'Unused Industry', 'Unused Product', 'Campaign Unused'],
    ]),
    'mapping.xlsx',
  )

  assert.equal(summary.rows, 2)
  assert.equal(summary.uniqueDomains, 2)
  assert.deepEqual(summary.mapping.get('domain.example'), {
    industry: 'Precision Manufacturing',
    product: 'Components',
    campaign: 'Campaign X',
  })
  assert.deepEqual(summary.mapping.get('extra.example'), {
    industry: 'Unused Industry',
    product: 'Unused Product',
    campaign: 'Campaign Unused',
  })
})

test('domain mapping accepts CSV and rejects conflicting duplicate domains', () => {
  const ok = parseDomainMappingFile(
    makeMappingCsv([
      ['DOMAIN.EXAMPLE', 'Precision Manufacturing', 'Components', 'Campaign X'],
      ['www.domain.example', 'Precision Manufacturing', 'Components', 'Campaign X'],
    ]),
    'mapping.csv',
  )

  assert.equal(ok.rows, 2)
  assert.equal(ok.uniqueDomains, 1)

  assert.throws(
    () =>
      parseDomainMappingFile(
        makeMappingCsv([
          ['domain.example', 'Industry A', 'Product A', 'Campaign A'],
          ['www.domain.example', 'Industry B', 'Product B', 'Campaign B'],
        ]),
        'mapping.csv',
      ),
    /conflicting INDUSTRY\/PRODUCT values/,
  )
})

test('Domain Engine CALL_DATA uses mapping plus Seamless defaults and keeps Special Lead Set blank', () => {
  const row = mapDomainEngineCallRow(coeRow, defaults, mapping)

  assert.equal(row.length, 24)
  assert.equal(row[0], '2026-10-22')
  assert.equal(row[1], 'Domain Engine Co')
  assert.equal(row[2], 'Precision Manufacturing')
  assert.equal(row[5], 'dana@domain.example')
  assert.equal(row[15], 'Campaign X')
  assert.equal(row[16], '40')
  assert.equal(row[17], 'October')
  assert.equal(row[18], '2026')
  assert.equal(row[19], '')
  assert.equal(row[20], 'Client A')
  assert.equal(row[21], 'tag-a')
  assert.equal(row[22], 'Components')
  assert.equal(row[23], 'Machining')
})

test('EMAIL_DATA only includes valid emails and uses Campaign plus mapped Product', () => {
  assert.equal(isValidEmailAddress('dana@domain.example'), true)
  assert.equal(isValidEmailAddress(''), false)
  assert.equal(isValidEmailAddress('not-an-email'), false)

  const valid = mapDomainEngineEmailRow(coeRow, defaults, mapping)
  assert.deepEqual(valid, [
    'Domain Engine Co',
    'Dana',
    'Buyer',
    'dana@domain.example',
    'Purchasing Manager',
    'www.domain.example',
    'Campaign X',
    'Components',
  ])

  assert.equal(mapDomainEngineEmailRow({ ...coeRow, email_id: '' }, defaults, mapping), null)
  assert.equal(mapDomainEngineEmailRow({ ...coeRow, email_id: 'invalid' }, defaults, mapping), null)
})

test('cleaned Seamless workbook accepts trailing blank EMAIL_DATA columns but rejects real extra data', () => {
  const summary = inspectSeamlessWorkbook(makeSeamlessBuffer())
  assert.equal(summary.emailRows, 1)

  assert.throws(
    () => inspectSeamlessWorkbook(makeSeamlessBuffer({ extraEmailValue: 'do-not-drop-me' })),
    /contains data after the expected final column/,
  )
})

test('final workbook preserves Seamless rows and appends enriched Domain Engine rows', () => {
  const domainMapping = parseDomainMappingFile(
    makeMappingXlsx([
      ['domain.example', 'Precision Manufacturing', 'Components', 'Campaign X'],
      ['unrelated.example', 'Ignore Me', 'Ignore Me', 'Campaign Ignore'],
    ]),
    'mapping.xlsx',
  ).mapping

  const result = buildDefaultWorkbook(
    [
      coeRow,
      {
        ...coeRow,
        company_name: 'Missing Mapping Co',
        company_domain_name: 'missing.example',
        first_name: 'No',
        last_name: 'Mapping',
        email_id: 'not-valid',
      },
    ],
    makeSeamlessBuffer(),
    domainMapping,
  )

  assert.deepEqual(result.summary, {
    domainEngineCallRows: 2,
    domainEngineEmailRows: 1,
    seamlessCallRows: 2,
    seamlessEmailRows: 1,
    mappedDomainEngineRows: 1,
    missingMappingDomains: ['missing.example'],
  })

  const callRows = XLSX.utils.sheet_to_json(
    result.workbook.Sheets.CALL_DATA,
    { header: 1, defval: '', raw: true },
  )
  const emailRows = XLSX.utils.sheet_to_json(
    result.workbook.Sheets.EMAIL_DATA,
    { header: 1, defval: '', raw: true },
  )

  assert.equal(callRows.length, 5)
  assert.equal(callRows[1][1], 'Seamless Co')
  assert.equal(callRows[1][2], 'Machinery')
  assert.equal(callRows[1][15], 'Campaign A')
  assert.equal(callRows[3][1], 'Domain Engine Co')
  assert.equal(callRows[3][2], 'Precision Manufacturing')
  assert.equal(callRows[3][15], 'Campaign X')
  assert.equal(callRows[3][19], '')
  assert.equal(callRows[3][22], 'Components')
  assert.equal(callRows[4][1], 'Missing Mapping Co')
  assert.equal(callRows[4][2], '')
  assert.equal(callRows[4][22], '')

  assert.equal(emailRows.length, 3)
  assert.equal(emailRows[1][0], 'Seamless Co')
  assert.equal(emailRows[1][6], 'Campaign A')
  assert.equal(emailRows[2][0], 'Domain Engine Co')
  assert.equal(emailRows[2][6], 'Campaign X')
  assert.equal(emailRows[2][7], 'Components')

  const emailRange = XLSX.utils.decode_range(result.workbook.Sheets.EMAIL_DATA['!ref'])
  assert.equal(emailRange.e.c, 7)
})

test('Default export has exactly the canonical CALL_DATA and EMAIL_DATA sheets even when input has other tabs', () => {
  const source = XLSX.read(makeSeamlessBuffer(), { type: 'array' })
  XLSX.utils.book_append_sheet(source, XLSX.utils.aoa_to_sheet([['Unrelated']]), 'NOTES')
  const input = XLSX.write(source, { type: 'array', bookType: 'xlsx' })
  const output = buildDefaultWorkbook([coeRow], input, mapping)
  assert.deepEqual(output.workbook.SheetNames, ['CALL_DATA', 'EMAIL_DATA'])
  const bytes = XLSX.write(output.workbook, { type: 'array', bookType: 'xlsx' })
  const reopened = XLSX.read(bytes, { type: 'array' })
  assert.deepEqual(reopened.SheetNames, ['CALL_DATA', 'EMAIL_DATA'])
  const callRows = XLSX.utils.sheet_to_json(reopened.Sheets.CALL_DATA, { header: 1 })
  const emailRows = XLSX.utils.sheet_to_json(reopened.Sheets.EMAIL_DATA, { header: 1 })
  assert.deepEqual(callRows[0], [...CALL_DATA_HEADERS])
  assert.deepEqual(emailRows[0], [...EMAIL_DATA_HEADERS])
  assert.equal(callRows[0].length, 24)
  assert.equal(emailRows[0].length, 8)
})

test('AI domain mapping accepts an introductory sheet and title rows before the fixed table', () => {
  const book = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([['Generated mapping — review before use']]), 'Instructions')
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([
    ['AI mapping results'],
    [],
    ['DOMAIN', 'INDUSTRY', 'PRODUCT', 'CAMPAIGN'],
    ['eaton.com', 'Electrical Equipment', 'Power Management', 'Campaign E'],
  ]), 'Mappings')
  const bytes = XLSX.write(book, { type: 'array', bookType: 'xlsx' })
  const result = parseDomainMappingFile(bytes, 'mapping.xlsx')
  assert.equal(result.uniqueDomains, 1)
  assert.deepEqual(result.mapping.get('eaton.com'), {
    industry: 'Electrical Equipment',
    product: 'Power Management',
    campaign: 'Campaign E',
  })
})

test('domain mapping rejects conflicting campaigns for the same normalized domain', () => {
  assert.throws(() => parseDomainMappingFile(makeMappingCsv([
    ['www.example.com', 'Industrial', 'Components', 'Campaign One'],
    ['example.com', 'Industrial', 'Components', 'Campaign Two'],
  ]), 'mapping.csv'), /conflicting INDUSTRY\\/PRODUCT\\/CAMPAIGN values/)
})

test('missing mapping keeps new COE Industry Product and Campaign blank rather than using Seamless campaign', () => {
  const row = mapDomainEngineCallRow({ ...coeRow, company_domain_name: 'not-mapped.example' }, defaults, mapping)
  assert.equal(row[2], '')
  assert.equal(row[15], '')
  assert.equal(row[22], '')
  assert.equal(mapDomainEngineEmailRow({ ...coeRow, company_domain_name: 'not-mapped.example' }, defaults, mapping)[6], '')
})
