import type { Campaign, Client, DomainStatus } from './types'

export const CLIENTS: Client[] = [
  { id: 'apex', name: 'Apex Industrial Partners', code: 'APX' },
  { id: 'northfield', name: 'Northfield Components', code: 'NFC' },
  { id: 'meridian', name: 'Meridian Fabrication Group', code: 'MFG' },
  { id: 'keystone', name: 'Keystone Automation', code: 'KSA' },
]

export const CAMPAIGNS: Campaign[] = [
  { id: 'apx-cnc-q3', clientId: 'apex', name: 'CNC Retrofit — Q3 Midwest', product: 'Spindle Monitoring' },
  { id: 'apx-mro', clientId: 'apex', name: 'MRO Consolidation', product: 'MRO Supply Program' },
  { id: 'nfc-ev', clientId: 'northfield', name: 'EV Tier-2 Suppliers', product: 'Precision Fasteners' },
  { id: 'nfc-aero', clientId: 'northfield', name: 'Aerospace Machining', product: 'Titanium Fasteners' },
  { id: 'mfg-weld', clientId: 'meridian', name: 'Robotic Welding Cells', product: 'Weld Cell Integration' },
  { id: 'mfg-sheet', clientId: 'meridian', name: 'Sheet Metal OEMs', product: 'Laser Cutting Capacity' },
  { id: 'ksa-plc', clientId: 'keystone', name: 'PLC Migration 2026', product: 'Controls Upgrade' },
  { id: 'ksa-vision', clientId: 'keystone', name: 'Inline Vision QA', product: 'Machine Vision' },
]

type KnownRecord = {
  status: Exclude<DomainStatus, 'new'>
  previousClient: string | null
  lastTouched: string | null
  industry: string
  product: string | null
  note: string | null
}

export const KNOWN_DOMAINS: Record<string, KnownRecord> = {
  'hartwellmachining.com': { status: 'existing', previousClient: 'Northfield Components', lastTouched: '2026-08-14', industry: 'CNC Machining', product: 'Precision Fasteners', note: 'Opp open — 2nd meeting booked' },
  'brightoncastings.com': { status: 'existing', previousClient: 'Meridian Fabrication Group', lastTouched: '2026-07-02', industry: 'Foundry & Casting', product: 'Laser Cutting Capacity', note: null },
  'vortexplastics.com': { status: 'qbo', previousClient: 'Keystone Automation', lastTouched: '2026-09-21', industry: 'Plastics & Molding', product: 'Machine Vision', note: 'Active invoice cycle' },
  'lakeshoretool.com': { status: 'dnp', previousClient: 'Apex Industrial Partners', lastTouched: '2025-11-30', industry: 'Tool & Die', product: null, note: 'Requested removal' },
  'summitgearworks.com': { status: 'existing', previousClient: 'Apex Industrial Partners', lastTouched: '2026-05-19', industry: 'Power Transmission', product: 'Spindle Monitoring', note: null },
  'ironridgefab.com': { status: 'qbo', previousClient: 'Meridian Fabrication Group', lastTouched: '2026-09-03', industry: 'Metal Fabrication', product: 'Weld Cell Integration', note: 'Net-30 customer' },
  'precisionforge.net': { status: 'dnp', previousClient: null, lastTouched: '2026-01-12', industry: 'Forging', product: null, note: 'Competitor — global suppression' },
  'calloway-electric.com': { status: 'existing', previousClient: 'Keystone Automation', lastTouched: '2026-03-08', industry: 'Electrical Components', product: 'Controls Upgrade', note: null },
  'tristatepolymers.com': { status: 'existing', previousClient: 'Northfield Components', lastTouched: '2026-06-27', industry: 'Plastics & Molding', product: 'Precision Fasteners', note: null },
  'granitepackaging.com': { status: 'qbo', previousClient: 'Apex Industrial Partners', lastTouched: '2026-08-30', industry: 'Packaging', product: 'MRO Supply Program', note: null },
  'redwoodhydraulics.com': { status: 'dnp', previousClient: 'Northfield Components', lastTouched: '2025-09-04', industry: 'Hydraulics', product: null, note: 'Legal hold' },
  'atlasstamping.com': { status: 'existing', previousClient: 'Meridian Fabrication Group', lastTouched: '2026-04-11', industry: 'Metal Stamping', product: 'Laser Cutting Capacity', note: null },
  'clearwatercoatings.com': { status: 'existing', previousClient: 'Keystone Automation', lastTouched: '2026-02-17', industry: 'Surface Finishing', product: 'Machine Vision', note: null },
  'pinnacleaero.com': { status: 'qbo', previousClient: 'Northfield Components', lastTouched: '2026-09-15', industry: 'Aerospace', product: 'Titanium Fasteners', note: null },
  'oakmontbearings.com': { status: 'dnp', previousClient: 'Keystone Automation', lastTouched: '2026-06-01', industry: 'Bearings', product: null, note: 'Bounced — invalid MX' },
}

const INDUSTRY_HINTS: [RegExp, string][] = [
  [/machin|cnc|mill/, 'CNC Machining'],
  [/cast|foundry/, 'Foundry & Casting'],
  [/forg/, 'Forging'],
  [/plast|polymer|mold/, 'Plastics & Molding'],
  [/fab|weld/, 'Metal Fabrication'],
  [/stamp|press/, 'Metal Stamping'],
  [/tool|die/, 'Tool & Die'],
  [/gear|drive/, 'Power Transmission'],
  [/hydraul|pneumat|fluid/, 'Hydraulics'],
  [/electr|wire|cable/, 'Electrical Components'],
  [/pack/, 'Packaging'],
  [/aero|avia/, 'Aerospace'],
  [/auto|motor/, 'Automotive'],
  [/coat|finish|plat/, 'Surface Finishing'],
  [/steel|metal|alloy/, 'Primary Metals'],
]

export function inferIndustry(domain: string): string {
  const base = domain.split('.')[0]
  for (const [pattern, industry] of INDUSTRY_HINTS) {
    if (pattern.test(base)) return industry
  }
  return 'Unclassified'
}

export const SAMPLE_INPUT = `hartwellmachining.com
https://www.brightoncastings.com/about
vortexplastics.com
lakeshoretool.com
apexmetalworks.com
summitgearworks.com
ironridgefab.com, precisionforge.net
sales@calloway-electric.com
WWW.TriStatePolymers.com
northstarstamping.com
granitepackaging.com
hartwellmachining.com
redwoodhydraulics.com
bluelinecnc.com
not a domain
cascadeweldingsupply.com
atlasstamping.com
http://meridianaerospace.io/
pinnacleaero.com
oakmontbearings.com
evergreenmolding.com
keystone-hydraulics
summitgearworks.com`
