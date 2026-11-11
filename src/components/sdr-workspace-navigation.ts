/** Four stable CHUCK Insights landing destinations used by the SDR workspace chooser.
 * Real Insights has not been merged into production LYNX. Until it is,
 * link to the isolated synthetic preview rather than a missing /Insights route.
 */
const INSIGHTS_PREVIEW_ORIGIN = 'https://lynx-sdr-insights-preview.injindiaops.workers.dev'

const PAGES = [
  { id: 'executive', label: 'Executive Command Center', path: '/Insights',
    description: 'QBO performance, trends and management overview.' },
  { id: 'comparison', label: 'Compare & Forecast', path: '/Insights/compare',
    description: 'Compare clusters and people across custom periods.' },
  { id: 'clients', label: 'Client Intelligence', path: '/Insights/clients',
    description: 'Client QBO contributions, momentum and client profiles.' },
  { id: 'people', label: 'People & Clusters', path: '/Insights/sdrs',
    description: 'SDR performance, ATL clusters and meeting evidence.' },
] as const

export type SdrInsightsDestinationId = (typeof PAGES)[number]['id']
type TargetOptions = { liveInsights: boolean }

export function getSdrInsightsDestinations({liveInsights}:TargetOptions) {
  return PAGES.map(page => ({
    ...page,
    href: liveInsights ? page.path : INSIGHTS_PREVIEW_ORIGIN + page.path,
  }))
}

export function insightsDestinationHref(id:string, options:TargetOptions):string|null {
  return getSdrInsightsDestinations(options).find(page=>page.id===id)?.href ?? null
}
