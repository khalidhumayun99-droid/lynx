#!/usr/bin/env node
// BUILD_10V: real Chromium smoke test of LOCAL, built LYNX assets only.
// Never navigates to Cloudflare, publishers, remote apps, API routes, or any paid model.
// Inputs and saved screenshots are deliberately FICTIONAL and contain no client data.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import { mkdir, readFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const BASE = process.env.MI_BROWSER_BASE_URL??'http://127.0.0.1:4173'
const SHOTS = new URL('./_browser-artifacts/', import.meta.url)
const timeLimit = 20_000
await mkdir(SHOTS, { recursive: true })

const browser = await chromium.launch({ headless: true, ...(process.env.MI_BROWSER_CHANNEL?{channel:process.env.MI_BROWSER_CHANNEL}:{}) })
let activePage = null
const observations = []
const issues = []
const screenshot = async (page, name) => {
  await page.screenshot({ path: fileURLToPath(new URL(name, SHOTS)), fullPage: true, animations: 'disabled' })
  observations.push(name)
}
async function isolate(page) {
  const violations = []
  page.on('pageerror', error => violations.push('Browser exception: ' + error.message))
  page.on('request', request => {
    const url = request.url()
    // SDR Chat's disabled-by-default public-read status probe is expected.
    // Mock it locally; prohibit every other API request.
    if (url.startsWith(BASE + '/api/') && url !== BASE + '/api/cqi/public/status')
      violations.push('API request attempted: ' + url)
    if (/^https?:/i.test(url) && !url.startsWith(BASE + '/')) {
      violations.push('External request attempted: ' + url)
    }
  })
  await page.route('**/*', route => {
    const url = route.request().url()
    if (url === BASE + '/api/cqi/public/status') {
      return route.fulfill({
        status: 404, contentType: 'application/json',
        body: JSON.stringify({ status: 'DISABLED' }),
      })
    }
    return url.startsWith(BASE + '/') && !url.startsWith(BASE + '/api/')
      ? route.continue() : route.abort('blockedbyclient')
  })
  return violations
}
async function getStarted(page, role = 'sir') {
  // Both modules must work from direct URLs without the workspace selector.
  const target = role === 'sir' ? '/MarketIntelligence' : '/SDRChat'
  await page.goto(BASE + target, { waitUntil: 'networkidle' })
  if (role === 'sir') {
    await page.getByRole('heading', { name: 'Market Intelligence', exact: true }).waitFor()
    assert.equal(new URL(page.url()).pathname, '/MarketIntelligence')
    // Preserve the original alias for existing LYNX users and bookmarks.
    await page.goto(BASE + '/market-analytics', { waitUntil: 'networkidle' })
    await page.getByRole('heading', { name: 'Market Intelligence', exact: true }).waitFor()
    assert.equal(new URL(page.url()).pathname, '/market-analytics')
  } else {
    await page.getByText('SDR Assistant', { exact: true }).waitFor()
    await page.getByText('Local drafts only', { exact: true }).waitFor()
    assert.equal(new URL(page.url()).pathname, '/SDRChat')
  }
}

function noGlobalOverflow(page) {
  return page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    width: document.documentElement.clientWidth,
    body: document.body.scrollWidth,
  }))
}
async function reviewNonProduction(page, name) {
  const size = await noGlobalOverflow(page)
  assert.ok(size.scroll <= size.width + 2,
    name + ': horizontal document scroll ' + JSON.stringify(size))
  assert.ok(size.body <= size.width + 2,
    name + ': horizontal body scroll ' + JSON.stringify(size))
}
try {
  const desktop = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1, acceptDownloads: true, reducedMotion: 'reduce',
  })
  const page = await desktop.newPage()
  activePage = page
  page.setDefaultTimeout(timeLimit)
  const desktopViolations = await isolate(page)

  await getStarted(page)
  await page.getByRole('button', { name: 'Fictional sample', exact: true }).click()
  await page.getByText('Fictional UI sample').waitFor()
  await page.getByRole('tab', { name: 'Research queue' }).click()
  await page.getByLabel('Search research tasks').waitFor()
  await page.getByRole('tab', { name: 'Overview' }).click()
  await reviewNonProduction(page, 'Desktop overview')
  await screenshot(page, 'desktop-fictional-overview.png')

  // Source-only client intelligence is a native tab, not an external site.
  await page.getByRole('tab', { name: 'Client intelligence' }).click()
  await page.getByRole('heading', { name: 'Bremer Manufacturing', exact: true }).waitFor()
  await page.getByRole('button', { name: /Vermeer Corporation/ }).click()
  await page.getByRole('heading', { name: 'Vermeer Corporation', exact: true }).waitFor()
  await page.getByText('Not enough information — no campaign recommendation').waitFor()
  await page.getByText('Requirements unknown — no positive fit verdict').waitFor()
  await page.getByText('What not to assume', { exact: true }).waitFor()
  // The accepted OG shell intentionally owns the atmosphere and replaces
  // nested Market neumorphism. Verify the active design contract rather than
  // requiring obsolete gradients inside the current shared workspace.
  const depth = await page.evaluate(() => {
    const style = selector => {
      const element = document.querySelector(selector)
      if (!element) throw new Error('Missing visual surface: ' + selector)
      const css = getComputedStyle(element)
      return { shadow: css.boxShadow, image: css.backgroundImage,
        radius: css.borderTopLeftRadius, background: css.backgroundColor, width: element.getBoundingClientRect().width }
    }
    return {
      og: !!document.querySelector('.og-shell .lynx-mi-canvas'),
      canvas: style('.lynx-mi-canvas'),
      hero: style('.lynx-mi-header'),
      metric: style('.lynx-mi-client-metric'),
      gutter: style('.lynx-mi-tabs-shell'),
      inset: style('.lynx-mi-fit-gate'),
      selected: style('[data-client-lead][aria-pressed="true"]'),
    }
  })
  if(depth.og){
    assert.equal(depth.canvas.image,'none','OG canvas inherits the shared atmosphere')
    assert.match(depth.hero.shadow,/px.*px/,'OG header retains a defined elevation')
    assert.ok(parseFloat(depth.hero.radius)>=10,'OG header retains rounded visual hierarchy')
    assert.ok(parseFloat(depth.metric.radius)>=8,'OG metric surfaces retain rounded structure')
    for(const surface of ['hero','metric','gutter','inset','selected'])assert.ok(depth[surface].width>0,surface+' must remain visible')
    assert.ok(depth.metric.background!=='rgba(0, 0, 0, 0)','OG metric uses a visible theme surface')
  }else{
    assert.match(depth.canvas.image, /radial-gradient/, 'Page must have its own modern material canvas')
    assert.match(depth.hero.shadow, /px.*px/, 'Header must appear physically raised')
    assert.match(depth.metric.image, /linear-gradient/, 'KPIs need a raised gradient rather than flat white')
    assert.match(depth.metric.shadow, /px.*px/, 'KPIs need a visible dual-source shadow')
    assert.match(depth.gutter.shadow, /inset/, 'Tab groove must be physically recessed')
    assert.match(depth.inset.shadow, /inset/, 'Evidence comparison must be recessed')
    assert.match(depth.selected.shadow, /inset/, 'Active research lead must press into its surface')
  }
  // Full-page screenshots should show the sticky app header at document top.
  await page.evaluate(() => window.scrollTo(0, 0))
  await screenshot(page, 'desktop-bremer-client-intelligence.png')
  if(depth.og){
    const toggle=page.getByRole('button',{name:'Toggle light and deep darkness'})
    if(!await page.locator('.og-shell').evaluate(el=>el.classList.contains('dark')))await toggle.click()
    await page.locator('.og-shell.dark').waitFor()
    await screenshot(page,'desktop-bremer-client-intelligence-dark.png')
    await toggle.click()
    await page.locator('.og-shell:not(.dark)').waitFor()
  }else{
    await page.getByRole('button', { name: 'Switch to dark mode' }).click()
    await screenshot(page, 'desktop-bremer-client-intelligence-dark.png')
    await page.getByRole('button', { name: 'Switch to light mode' }).click()
  }
  await page.getByRole('tab', { name: 'Overview' }).click()

  await page.getByRole('tab', { name: 'Build research' }).click()
  await page.getByLabel('Market', { exact: true }).fill('Fictional industrial precision equipment')
  await page.getByLabel('Region', { exact: true }).fill('Fictional United States test region')
  await page.getByLabel('Research question').fill(
    'Which fictional demand signals and risks require independent source checks?'
  )
  await page.getByLabel('Source origin').selectOption('fictional_demo')
  await page.getByRole('button', { name: 'Start new local case' }).click()
  await page.getByText('Local research case created', { exact: false }).waitFor()

  await page.getByLabel('publisher', { exact: true }).fill('Fictional Industry Association')
  await page.getByLabel('title', { exact: true }).fill('Illustrative industrial order notes')
  await page.getByLabel('url', { exact: true })
    .fill('https://fictional.example.org/original/industrial-orders')
  await page.getByLabel('Observation (20–700 characters)').fill(
    'This synthetic operator note does not demonstrate any genuine market claim or verified source.'
  )
  await page.getByRole('button', { name: 'Add source note' }).click()
  await page.getByText('Unverified source note added', { exact: false }).waitFor()
  await page.getByRole('button', { name: 'Prepare human review queue' }).click()
  await page.getByLabel('Research task').selectOption({ index: 1 })
  await page.getByLabel('notes', { exact: true }).fill(
    'A fictional operator deferred review pending the original source and methodology checks.'
  )
  await page.getByLabel('limitations', { exact: true }).fill(
    'Nothing about publisher identity, re-use rights or industry growth was independently confirmed.'
  )
  await page.getByLabel('nextAction', { exact: true }).fill(
    'Locate original fictional publication documents and compare the reported measurement units.'
  )
  await page.getByRole('button', { name: 'Save unverified activity' }).click()
  await page.getByText('Unverified human activity saved', { exact: false }).waitFor()
  const selected = await page.getByLabel('Research task').inputValue()
  assert.ok(selected.length > 10, 'A concrete, displayed task must remain selected after save')
  await page.getByLabel('Research task').selectOption('')
  // Wait for React's controlled select to finish clearing the editor before
  // selecting the original task; otherwise a rapid test can select a stale DOM option.
  await page.getByLabel('notes', { exact: true }).waitFor({ state: 'hidden' })
  await page.getByLabel('Research task').selectOption(selected)
  await page.getByLabel('notes', { exact: true }).waitFor({ state: 'visible' })
  assert.match(await page.getByLabel('notes', { exact: true }).inputValue(), /fictional operator deferred/i)
  await reviewNonProduction(page, 'Desktop editor')
  await screenshot(page, 'desktop-research-editor.png')

  // Browser download and a real file-picker upload, never an HTTP POST.
  const downloadWait = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download original 10M JSON' }).click()
  const downloaded = await downloadWait
  assert.equal(downloaded.suggestedFilename(), 'market.operator-human-review.json')
  const bytes = await readFile(await downloaded.path())
  const saved = JSON.parse(bytes.toString('utf8'))
  assert.equal(saved.version, 'chmi-offline-human-research-review-input-v1')
  assert.equal(saved.reviews.length, 1)
  assert.equal(saved.evidence.brief.origin, 'fictional_demo')
  assert.equal(saved.evidence.brief.cards.length, 1)
  assert.equal(saved.reviews[0].outcome, 'manual_deferred')
  assert.equal(Object.hasOwn(saved, 'sourceApproved'), false)

  page.once('dialog', dialog => dialog.accept())
  await page.getByRole('button', { name: 'Discard case and start another' }).click()
  await page.getByText('Local case cleared', { exact: false }).waitFor()
  await page.getByLabel('Select original CHUCK 10K or 10M JSON')
    .setInputFiles({ name: 'market.operator-human-review.json',
      mimeType: 'application/json', buffer: bytes })
  await page.getByText('Original 10K/10M research resumed', { exact: false }).waitFor()
  await page.getByLabel('Research task').selectOption(selected)
  assert.match(await page.getByLabel('notes', { exact: true }).inputValue(), /fictional operator deferred/i)

  // A forged saved file must be rejected without overwriting the valid in-memory case.
  // Accept the replacement confirmation so the *file validator* is actually exercised.
  page.once('dialog', dialog => dialog.accept())
  await page.getByLabel('Select original CHUCK 10K or 10M JSON')
    .setInputFiles({ name: 'market.operator-human-review.json',
      mimeType: 'application/json', buffer: Buffer.from('{"version":"forged","sourceApproved":true}') })
  await page.getByRole('alert').waitFor()
  assert.match(await page.getByText('Fictional industrial precision equipment').first().textContent(),
    /Fictional industrial precision equipment/)
  await page.getByRole('tab', { name: 'Human activity' }).click()
  await page.getByRole('tabpanel', { name: 'Human activity' })
    .getByText('A fictional operator deferred review', { exact: false }).waitFor()
  await page.getByRole('tab', { name: 'Blockers' }).click()
  await page.getByText('Unresolved evidence and publication gates').waitFor()
  await reviewNonProduction(page, 'Desktop blockers')
  await screenshot(page, 'desktop-offline-blockers.png')
  assert.deepEqual(desktopViolations, [], 'Desktop browser must not request external sources or APIs')
  await desktop.close()

  // Narrow mobile UX and dock remain navigable.
  const mobile = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 1,
    isMobile: true, hasTouch: true, acceptDownloads: true, reducedMotion: 'reduce',
  })
  const mobilePage = await mobile.newPage()
  activePage = mobilePage
  mobilePage.setDefaultTimeout(timeLimit)
  const mobileViolations = await isolate(mobilePage)
  await getStarted(mobilePage)
  await mobilePage.getByRole('button', { name: 'Fictional sample', exact: true }).click()
  await screenshot(mobilePage, 'mobile-fictional-overview.png')
  await mobilePage.getByRole('tab', { name: 'Client intelligence' }).click()
  await mobilePage.getByRole('heading', { name: 'Bremer Manufacturing', exact: true }).waitFor()
  await mobilePage.getByText('Requirements unknown — no positive fit verdict').waitFor()
  await reviewNonProduction(mobilePage, 'Mobile client intelligence')
  await mobilePage.evaluate(() => window.scrollTo(0, 0))
  await screenshot(mobilePage, 'mobile-bremer-client-intelligence.png')
  await mobilePage.getByRole('tab', { name: 'Overview' }).click()
  await reviewNonProduction(mobilePage, 'Mobile overview')
  // Shared mobile navigation must scroll internally and permit a normal tap.
  if(await mobilePage.locator('.og-shell').count()){
    await mobilePage.getByRole('button',{name:/Navigate LYNX/}).click()
    await mobilePage.getByRole('searchbox',{name:'Search workspace shortcuts'}).fill('Market Analytics')
    const marketLink=mobilePage.getByRole('dialog').getByRole('link',{name:/Market Analytics/})
    assert.equal(await marketLink.count(),1)
    await marketLink.click()
  }else{
    await mobilePage.getByRole('button', { name: 'Open navigation' }).click()
    const marketLink = mobilePage.getByRole('navigation', { name: 'Primary navigation' }).getByRole('link', { name: 'Market Analytics' })
    assert.equal(await marketLink.count(), 1)
    await marketLink.click()
  }
  assert.equal(new URL(mobilePage.url()).pathname, '/market-analytics')
  await screenshot(mobilePage, 'mobile-responsive-market-link.png')
  await mobilePage.getByRole('heading', { name: 'Market Intelligence' }).waitFor()
  await mobilePage.getByRole('tab', { name: 'Build research' }).click()
  await mobilePage.getByRole('button', { name: 'Start new local case' }).waitFor()
  await screenshot(mobilePage, 'mobile-build-research.png')
  await reviewNonProduction(mobilePage, 'Mobile editor')
  assert.deepEqual(mobileViolations, [], 'Mobile browser must not request external sources or APIs')
  await mobile.close()

  // Existing shared SDR interface is smoke-checked WITHOUT network submission.
  const sdrContext = await browser.newContext({ viewport: { width: 1280, height: 800 } })
  const sdr = await sdrContext.newPage()
  activePage = sdr
  sdr.setDefaultTimeout(timeLimit)
  const sdrViolations = await isolate(sdr)
  await getStarted(sdr, 'sdr')
  await screenshot(sdr, 'sdr-local-drafts-unchanged.png')
  assert.deepEqual(sdrViolations, [], 'SDR smoke must stay local / default-off')
  await sdrContext.close()

  console.log(JSON.stringify({
    mode:'CHUCK_LYNX_10V_LOCAL_CHROMIUM_ONLY',
    result:'PASS',
    screenshots:observations,
    checks:[
      'desktop SIR route and fictional task panels',
      'native offline case and evidence form',
      'task-linked human activity save and edit',
      'real 10M browser export/reimport',
      'forged import rejected without losing valid case',
      'blocked market verdict and publisher verification',
      '390px native research form and visible/tappable responsive shared dock',
      'direct /SDRChat public pilot OFF local-only smoke',
      'no external URL, /api, production, publisher, or AI requests',
    ],
  },null,2))
} catch (error) {
  console.error('BUILD_10V BROWSER REVIEW FAILED',error)
  issues.push(String(error))
  if (activePage && !activePage.isClosed()) {
    try {
      console.error('VISIBLE RESEARCH TEST TEXT:', (await activePage.locator('body').innerText()).slice(0,5000))
      await screenshot(activePage, 'failed-local-browser-state.png')
    } catch (captureError) {
      console.error('Could not capture local browser failure state:', captureError)
    }
  }
  process.exitCode=1
} finally {
  await browser.close()
}
