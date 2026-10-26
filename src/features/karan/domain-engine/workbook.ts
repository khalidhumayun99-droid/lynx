import * as XLSX from 'xlsx'
import type { CoeMasterExportRow } from '@/lib/api'

export const CALL_DATA_HEADERS = [
  'Date',
  'Company Name',
  'Industry',
  'First Name',
  'Last Name',
  'Email ID',
  'Job Title',
  'Contact Phone',
  'Extension',
  'Company Phone',
  'LinkedIn URL',
  'Company Domain Name',
  'State',
  'Country',
  'Time zone ',
  'Campaign',
  'Week Number',
  'Month',
  'Year',
  'Special Lead Set ',
  'Client',
  'Tags',
  'Product',
  'Manufacturing Process',
] as const

export const EMAIL_DATA_HEADERS = [
  'Company Name',
  'First Name',
  'Last Name',
  'Email ID',
  'Job Title',
  'Company Website',
  'Campaign',
  'Product',
] as const

export const DOMAIN_MAPPING_HEADERS = ['DOMAIN', 'INDUSTRY', 'PRODUCT', 'CAMPAIGN'] as const

export const DEFAULT_FORMAT_SOURCE_FIELDS = [
  'date',
  'company_name',
  'first_name',
  'last_name',
  'email_id',
  'job_title',
  'contact_phone',
  'extension',
  'company_phone',
  'linkedin_url',
  'company_domain_name',
  'state',
  'country',
  'time_zone',
] as const

type CellValue = string | number | boolean | Date | null | undefined
type WorksheetRows = CellValue[][]

export type OperationalDefaults = {
  campaign: CellValue
  weekNumber: CellValue
  month: CellValue
  year: CellValue
  client: CellValue
  tags: CellValue
  manufacturingProcess: CellValue
}

export type SeamlessWorkbookSummary = {
  callRows: number
  emailRows: number
  defaults: OperationalDefaults
}

export type DomainMappingValue = {
  industry: CellValue
  product: CellValue
  campaign: CellValue
}

export type DomainMapping = Map<string, DomainMappingValue>

export type DomainMappingSummary = {
  rows: number
  uniqueDomains: number
  mapping: DomainMapping
}

export type DefaultWorkbookSummary = {
  domainEngineCallRows: number
  domainEngineEmailRows: number
  seamlessCallRows: number
  seamlessEmailRows: number
  mappedDomainEngineRows: number
  missingMappingDomains: string[]
}

export type DefaultWorkbookResult = {
  workbook: XLSX.WorkBook
  summary: DefaultWorkbookSummary
}

const EMPTY = ''

const OPERATIONAL_DEFAULT_COLUMNS = [
  { header: 'Campaign', key: 'campaign' },
  { header: 'Week Number', key: 'weekNumber' },
  { header: 'Month', key: 'month' },
  { header: 'Year', key: 'year' },
  { header: 'Client', key: 'client' },
  { header: 'Tags', key: 'tags' },
  { header: 'Manufacturing Process', key: 'manufacturingProcess' },
] as const

function value(row: CoeMasterExportRow, key: string): CellValue {
  return row[key] ?? EMPTY
}

function normalizedHeader(input: CellValue): string {
  return String(input ?? '')
    .replace(/[\uFEFF\u200B-\u200D]/g, '')
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

function isBlank(input: CellValue): boolean {
  return input === null || input === undefined || String(input).trim() === ''
}

function comparableValue(input: CellValue): string {
  if (input instanceof Date) return input.toISOString()
  return String(input ?? '').trim()
}

function normalizeDomain(raw: unknown): string {
  let domain = String(raw ?? '').trim().toLowerCase()
  domain = domain.replace(/^[a-z][a-z0-9+.-]*:\/\//, '')
  domain = domain.replace(/^[^@/]*@/, '')
  domain = domain.split(/[/?#]/)[0]
  domain = domain.replace(/:\d+$/, '')
  domain = domain.replace(/^www\d*\./, '')
  domain = domain.replace(/\.+$/, '')
  return domain
}

function isValidDomain(domain: string): boolean {
  return /^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(domain)
}

function findSheetName(workbook: XLSX.WorkBook, expected: 'CALL_DATA' | 'EMAIL_DATA'): string | null {
  return workbook.SheetNames.find((name) => name.trim().toUpperCase() === expected) ?? null
}

function readRows(sheet: XLSX.WorkSheet): WorksheetRows {
  return XLSX.utils.sheet_to_json<CellValue[]>(sheet, {
    header: 1,
    defval: EMPTY,
    raw: true,
    blankrows: true,
  }) as WorksheetRows
}

function validateSheet(
  rows: WorksheetRows,
  expectedHeaders: readonly string[],
  sheetName: string,
): void {
  if (rows.length === 0) {
    throw new Error(sheetName + ' is empty.')
  }

  const header = rows[0] ?? []

  for (let index = 0; index < expectedHeaders.length; index += 1) {
    if (normalizedHeader(header[index]) !== normalizedHeader(expectedHeaders[index])) {
      throw new Error(
        sheetName +
          ' column ' +
          (index + 1) +
          ' must be "' +
          expectedHeaders[index].trim() +
          '".',
      )
    }
  }

  for (let column = expectedHeaders.length; column < header.length; column += 1) {
    const hasData = rows.some((row) => !isBlank(row[column]))
    if (hasData) {
      throw new Error(
        sheetName +
          ' contains data after the expected final column. The cleaned Seamless file must already match the final SDR schema.',
      )
    }
  }
}

function countDataRows(rows: WorksheetRows): number {
  return rows.slice(1).filter((row) => row.some((cell) => !isBlank(cell))).length
}

function columnIndex(rows: WorksheetRows, header: string): number {
  const headings = rows[0] ?? []
  return headings.findIndex((cell) => normalizedHeader(cell) === normalizedHeader(header))
}

function consistentNonBlankValue(
  rows: WorksheetRows,
  header: string,
): CellValue {
  const index = columnIndex(rows, header)
  if (index < 0) {
    throw new Error('CALL_DATA is missing the "' + header + '" column.')
  }

  const values = rows
    .slice(1)
    .map((row) => row[index])
    .filter((cell) => !isBlank(cell))

  if (values.length === 0) {
    throw new Error(
      'CALL_DATA must contain a populated "' +
        header +
        '" value so Domain Engine rows can use the same operational default.',
    )
  }

  const first = values[0]
  const unique = new Set(values.map(comparableValue))

  if (unique.size > 1) {
    throw new Error(
      'CALL_DATA contains multiple "' +
        header +
        '" values. Use a cleaned Seamless file with one consistent value for this field.',
    )
  }

  return first
}

function readOperationalDefaults(callRows: WorksheetRows): OperationalDefaults {
  const defaults = {} as OperationalDefaults

  for (const item of OPERATIONAL_DEFAULT_COLUMNS) {
    defaults[item.key] = consistentNonBlankValue(callRows, item.header)
  }

  return defaults
}

function readAndValidateSeamlessWorkbook(data: ArrayBuffer): {
  workbook: XLSX.WorkBook
  callSheetName: string
  emailSheetName: string
  callRows: WorksheetRows
  emailRows: WorksheetRows
  defaults: OperationalDefaults
} {
  const workbook = XLSX.read(data, {
    type: 'array',
    cellDates: true,
    cellStyles: true,
  })

  const callSheetName = findSheetName(workbook, 'CALL_DATA')
  const emailSheetName = findSheetName(workbook, 'EMAIL_DATA')

  if (!callSheetName || !emailSheetName) {
    throw new Error('The cleaned Seamless workbook must contain CALL_DATA and EMAIL_DATA sheets.')
  }

  const callSheet = workbook.Sheets[callSheetName]
  const emailSheet = workbook.Sheets[emailSheetName]
  const callRows = readRows(callSheet)
  const emailRows = readRows(emailSheet)

  validateSheet(callRows, CALL_DATA_HEADERS, 'CALL_DATA')
  validateSheet(emailRows, EMAIL_DATA_HEADERS, 'EMAIL_DATA')

  return {
    workbook,
    callSheetName,
    emailSheetName,
    callRows,
    emailRows,
    defaults: readOperationalDefaults(callRows),
  }
}

function mappingRowsFromFile(data: ArrayBuffer, fileName: string): WorksheetRows {
  const lowerName = fileName.trim().toLowerCase()
  let workbook: XLSX.WorkBook

  if (lowerName.endsWith('.csv')) {
    const csv = new TextDecoder().decode(new Uint8Array(data))
    workbook = XLSX.read(csv, { type: 'string', raw: true })
  } else if (lowerName.endsWith('.xlsx') || lowerName.endsWith('.xls')) {
    workbook = XLSX.read(data, { type: 'array', cellDates: true })
  } else {
    throw new Error('Domain mapping must be a CSV, XLSX, or XLS file.')
  }

  if (workbook.SheetNames.length === 0) {
    throw new Error('The domain mapping file is empty.')
  }

  // AI-generated workbooks sometimes contain a cover sheet or explanatory
  // title rows. Find the actual mapping table without relaxing its fixed
  // DOMAIN | INDUSTRY | PRODUCT | CAMPAIGN schema.
  for (const sheetName of workbook.SheetNames) {
    const rows = readRows(workbook.Sheets[sheetName])
    const headerIndex = rows.findIndex((row) =>
      DOMAIN_MAPPING_HEADERS.every(
        (header, index) => normalizedHeader(row[index]) === normalizedHeader(header),
      ),
    )
    if (headerIndex >= 0) return rows.slice(headerIndex)
  }

  throw new Error(
    'No DOMAIN | INDUSTRY | PRODUCT | CAMPAIGN header row found. The mapping must have these four columns in order, in a worksheet or CSV. Title rows and cover sheets are allowed.',
  )
}

export function inspectSeamlessWorkbook(data: ArrayBuffer): SeamlessWorkbookSummary {
  const parsed = readAndValidateSeamlessWorkbook(data)

  return {
    callRows: countDataRows(parsed.callRows),
    emailRows: countDataRows(parsed.emailRows),
    defaults: parsed.defaults,
  }
}

export function parseDomainMappingFile(
  data: ArrayBuffer,
  fileName: string,
): DomainMappingSummary {
  const rows = mappingRowsFromFile(data, fileName)

  if (rows.length === 0) {
    throw new Error('The domain mapping file is empty.')
  }

  const header = rows[0] ?? []

  for (let index = 0; index < DOMAIN_MAPPING_HEADERS.length; index += 1) {
    if (normalizedHeader(header[index]) !== normalizedHeader(DOMAIN_MAPPING_HEADERS[index])) {
      throw new Error(
        'Domain mapping column ' +
          (index + 1) +
          ' must be "' +
          DOMAIN_MAPPING_HEADERS[index] +
          '".',
      )
    }
  }

  for (let column = DOMAIN_MAPPING_HEADERS.length; column < header.length; column += 1) {
    const hasData = rows.some((row) => !isBlank(row[column]))
    if (hasData) {
      throw new Error('Domain mapping must contain only DOMAIN, INDUSTRY, PRODUCT, and CAMPAIGN columns.')
    }
  }

  const mapping: DomainMapping = new Map()
  let populatedRows = 0

  for (const row of rows.slice(1)) {
    if (row.every((cell) => isBlank(cell))) continue

    const domain = normalizeDomain(row[0])
    if (!isValidDomain(domain)) {
      throw new Error('Invalid DOMAIN value in mapping file: "' + String(row[0] ?? '') + '".')
    }

    const nextValue: DomainMappingValue = {
      industry: row[1] ?? EMPTY,
      product: row[2] ?? EMPTY,
      campaign: row[3] ?? EMPTY,
    }

    const existing = mapping.get(domain)
    if (existing) {
      const sameIndustry = comparableValue(existing.industry) === comparableValue(nextValue.industry)
      const sameProduct = comparableValue(existing.product) === comparableValue(nextValue.product)

      const sameCampaign = comparableValue(existing.campaign) === comparableValue(nextValue.campaign)
      if (!sameIndustry || !sameProduct || !sameCampaign) {
        throw new Error(
          'Domain mapping contains conflicting INDUSTRY/PRODUCT/CAMPAIGN values for "' + domain + '".',
        )
      }
    } else {
      mapping.set(domain, nextValue)
    }

    populatedRows += 1
  }

  return {
    rows: populatedRows,
    uniqueDomains: mapping.size,
    mapping,
  }
}

export function isValidEmailAddress(input: unknown): boolean {
  if (typeof input !== 'string') return false

  const email = input.trim()
  if (!email || email.length > 254) return false

  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

function enrichmentForRow(
  row: CoeMasterExportRow,
  defaults: OperationalDefaults,
  mapping: DomainMapping,
): {
  domain: string
  industry: CellValue
  product: CellValue
} & OperationalDefaults {
  const domain = normalizeDomain(value(row, 'company_domain_name'))
  const mapped = mapping.get(domain)

  return {
    domain,
    ...defaults,
    industry: mapped?.industry ?? EMPTY,
    product: mapped?.product ?? EMPTY,
    campaign: mapped?.campaign ?? EMPTY,
  }
}

export function mapDomainEngineCallRow(
  row: CoeMasterExportRow,
  defaults: OperationalDefaults,
  mapping: DomainMapping,
): CellValue[] {
  const enrichment = enrichmentForRow(row, defaults, mapping)

  return [
    value(row, 'date'),
    value(row, 'company_name'),
    enrichment.industry,
    value(row, 'first_name'),
    value(row, 'last_name'),
    value(row, 'email_id'),
    value(row, 'job_title'),
    value(row, 'contact_phone'),
    value(row, 'extension'),
    value(row, 'company_phone'),
    value(row, 'linkedin_url'),
    value(row, 'company_domain_name'),
    value(row, 'state'),
    value(row, 'country'),
    value(row, 'time_zone'),
    enrichment.campaign,
    enrichment.weekNumber,
    enrichment.month,
    enrichment.year,
    EMPTY,
    enrichment.client,
    enrichment.tags,
    enrichment.product,
    enrichment.manufacturingProcess,
  ]
}

export function mapDomainEngineEmailRow(
  row: CoeMasterExportRow,
  defaults: OperationalDefaults,
  mapping: DomainMapping,
): CellValue[] | null {
  if (!isValidEmailAddress(row.email_id)) return null

  const enrichment = enrichmentForRow(row, defaults, mapping)

  return [
    value(row, 'company_name'),
    value(row, 'first_name'),
    value(row, 'last_name'),
    value(row, 'email_id'),
    value(row, 'job_title'),
    value(row, 'company_domain_name'),
    enrichment.campaign,
    enrichment.product,
  ]
}

function trimWorksheetToColumns(sheet: XLSX.WorkSheet, columns: number): void {
  const range = sheet['!ref'] ? XLSX.utils.decode_range(sheet['!ref']) : null
  if (!range) return

  range.e.c = Math.max(0, columns - 1)
  sheet['!ref'] = XLSX.utils.encode_range(range)

  if (Array.isArray(sheet['!cols'])) {
    sheet['!cols'] = sheet['!cols'].slice(0, columns)
  }
}

export function buildDefaultWorkbook(
  domainEngineRows: CoeMasterExportRow[],
  seamlessData: ArrayBuffer,
  domainMapping: DomainMapping,
): DefaultWorkbookResult {
  const parsed = readAndValidateSeamlessWorkbook(seamlessData)
  const missingMappingDomains = new Set<string>()
  let mappedDomainEngineRows = 0

  for (const row of domainEngineRows) {
    const domain = normalizeDomain(value(row, 'company_domain_name'))
    if (domain && domainMapping.has(domain)) mappedDomainEngineRows += 1
    else if (domain) missingMappingDomains.add(domain)
  }

  const domainEngineCallRows = domainEngineRows.map((row) =>
    mapDomainEngineCallRow(row, parsed.defaults, domainMapping),
  )
  const domainEngineEmailRows = domainEngineRows
    .map((row) => mapDomainEngineEmailRow(row, parsed.defaults, domainMapping))
    .filter((row): row is CellValue[] => row !== null)

  const callSheet = parsed.workbook.Sheets[parsed.callSheetName]
  const emailSheet = parsed.workbook.Sheets[parsed.emailSheetName]

  XLSX.utils.sheet_add_aoa(callSheet, domainEngineCallRows, {
    origin: -1,
    cellDates: true,
  })
  XLSX.utils.sheet_add_aoa(emailSheet, domainEngineEmailRows, {
    origin: -1,
    cellDates: true,
  })

  trimWorksheetToColumns(callSheet, CALL_DATA_HEADERS.length)
  trimWorksheetToColumns(emailSheet, EMAIL_DATA_HEADERS.length)

  // The downloaded Default Format is always the two-sheet SDR deliverable.
  // Keep the original worksheet data, styles, and existing Seamless rows, but
  // do not carry across unrelated uploaded tabs or noncanonical tab casing.
  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, callSheet, 'CALL_DATA')
  XLSX.utils.book_append_sheet(workbook, emailSheet, 'EMAIL_DATA')

  return {
    workbook,
    summary: {
      domainEngineCallRows: domainEngineCallRows.length,
      domainEngineEmailRows: domainEngineEmailRows.length,
      seamlessCallRows: countDataRows(parsed.callRows),
      seamlessEmailRows: countDataRows(parsed.emailRows),
      mappedDomainEngineRows,
      missingMappingDomains: [...missingMappingDomains].sort(),
    },
  }
}

export function downloadDefaultWorkbook(
  result: DefaultWorkbookResult,
  fileName: string,
): void {
  XLSX.writeFile(result.workbook, fileName, {
    compression: true,
    cellDates: true,
  })
}
