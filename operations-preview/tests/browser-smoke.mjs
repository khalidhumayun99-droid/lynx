import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const browser = await chromium.launch({ headless: true })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
const failures = []
page.on('pageerror', error => failures.push(error.message))
const base = 'http://127.0.0.1:4174'
const account = {
  account_id: 'acct_example', client_name: 'Sample Client', sir_name: 'Sample SIR',
  atl_name: 'Sample ATL', next_delivery_due_date: null,
  delivery_schedule_note: null, record_version: 1,
}
let sheet = {
  workbook_id: '8f5b2486-ea85-46e8-8d33-64a876c87118',
  workbook_name: 'Sample_Client_2026_November_1_Industrial Parts.csv',
  processed_at: '2026-11-02T16:00:00Z',
  total_leads: 398, account_id: 'acct_example',
  client_name: 'Sample Client', sir_name: 'Sample SIR', atl_name: 'Sample ATL',
  campaign: 'Industrial Parts', year: 2026, month: 'November', week: 1,
  mapping_status: 'MATCHED', sdr_sharing_status: null, sdr_shared_date: null,
  shared_to_atl_name: null, client_verification_status: null,
  client_shared_date: null, client_response_date: null,
  client_followup_due_date: null, campaign_focus: null,
  priority_notes: null, manager_notes: null, record_version: 0,
}
await page.route('**/api/operations/**', async route => {
  const request = route.request(), url = new URL(request.url())
  const respond = payload => route.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify(payload),
  })
  if (request.method() === 'PATCH' && url.pathname.includes('/sheets/')) {
    const body = JSON.parse(request.postData() || '{}')
    assert.equal(body.expectedVersion, sheet.record_version)
    sheet = { ...sheet, ...body, record_version: sheet.record_version + 1 }
    return respond({ ok: true, record_version: sheet.record_version })
  }
  if (request.method() === 'PATCH' && url.pathname.includes('/accounts/')) {
    const body = JSON.parse(request.postData() || '{}')
    assert.equal(body.expectedVersion, account.record_version)
    Object.assign(account, body, { record_version: account.record_version + 1 })
    return respond({ ok: true, record_version: account.record_version })
  }
  if (url.pathname === '/api/operations/accounts')
    return respond({ ok: true, accounts: [account] })
  if (url.pathname === '/api/operations/summary')
    return respond({
      ok: true, today: '2026-11-03', cleaned_today: 1, total_leads_today: 398,
      shared: sheet.sdr_sharing_status === 'SHARED' ? 1 : 0,
      not_shared: sheet.sdr_sharing_status === 'NOT_SHARED' ? 1 : 0,
      unrecorded: sheet.sdr_sharing_status === null ? 1 : 0,
      awaiting_reply: sheet.client_verification_status === 'AWAITING_REPLY' ? 1 : 0,
      scan_truncated: false,
    })
  if (url.pathname === '/api/operations/sheets')
    return respond({ ok: true, total: 1, sheets: [sheet], scan_truncated: false })
  return route.fulfill({ status: 404, body: 'Not found' })
})
try {
  await page.goto(base + '/', { waitUntil: 'domcontentloaded' })
  await page.getByRole('heading', { name: 'Operations Hub' }).waitFor()
  const text = await page.locator('body').innerText()
  assert.ok(!text.includes('DOMAIN ENGINE'), 'Preview must not show the LYNX workspace selector')
  await page.getByRole('button', { name: 'All sheets' }).click()
  await page.getByText('Sample Client', { exact: true }).first().waitFor()
  await page.getByRole('button', { name: /Update Sample_Client_2026/i }).click()
  await page.getByRole('dialog', { name: 'Sample Client' }).waitFor()
  await page.getByRole('combobox', { name: 'Shared with ATL' }).selectOption('SHARED')
  await page.getByRole('combobox', { name: 'Verification status' }).selectOption('AWAITING_REPLY')
  await page.getByRole('button', { name: 'Save changes' }).click()
  await page.getByRole('dialog', { name: 'Sample Client' }).waitFor({ state: 'hidden' })
  assert.equal(sheet.sdr_sharing_status, 'SHARED')
  assert.equal(sheet.client_verification_status, 'AWAITING_REPLY')
  await page.getByRole('button', { name: 'Accounts & due dates' }).click()
  await page.getByRole('button', { name: 'Set date' }).click()
  await page.getByRole('dialog', { name: /Sample Client · Next delivery/ }).waitFor()
  await page.getByRole('textbox', { name: 'Delivery notes' }).fill('Delivery reminder')
  await page.getByRole('button', { name: 'Save changes' }).click()
  await page.getByRole('dialog', { name: /Sample Client · Next delivery/ }).waitFor({ state: 'hidden' })
  assert.equal(account.delivery_schedule_note, 'Delivery reminder')
  await page.screenshot({ path: 'operations-preview/tests/preview.png', fullPage: true })
  assert.deepEqual(failures, [])
} finally {
  await browser.close()
}
