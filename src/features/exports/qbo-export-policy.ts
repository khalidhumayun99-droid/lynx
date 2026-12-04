/** Direct-link QBO export contract. UI role matching is not authorization. */
export const QBO_EXPORT_PATH = '/exports'
export const QBO_EXPORT_ALLOWED_ROLES = ['tl','atl'] as const
export const QBO_LEGACY_BEFORE = '2026-07-01'

export function isQboExportRole(role:unknown):role is 'tl'|'atl' {
 return role === 'tl'||role === 'atl'
}

function validBusinessDate(value:unknown):value is string {
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false
 const date=new Date(value+'T00:00:00Z')
 return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value
}

/** Label gaps in an ALREADY AUTHORIZED record, never grant access or drop a row.
 * July 1 is a quality boundary only, not a retention or access cutoff.
 * Prefer recorded achievement date; otherwise use the recorded booking date,
 * then recorded scheduled/actual date, ONLY to classify historical gaps.
 * Never backfill achievement date or infer ownership from a fallback date.
 * A missing/invalid achievement date is itself a gap when a fallback is used.
 * Inapplicable meeting fields on NDA/RFQ are not missing expected evidence.
 */
export function qboLegacyDataQuality(achievementDate:unknown,hasMissingExpectedEvidence:boolean,bookedDate?:unknown,scheduledDate?:unknown):string {
 if(validBusinessDate(achievementDate)){
  if(!hasMissingExpectedEvidence)return 'No flagged gaps'
  return achievementDate<QBO_LEGACY_BEFORE?'Legacy incomplete':'Incomplete'
 }
 const fallback=validBusinessDate(bookedDate)?{date:bookedDate,basis:'booking date'}:
  validBusinessDate(scheduledDate)?{date:scheduledDate,basis:'scheduled date'}:null
 if(!fallback)return hasMissingExpectedEvidence?'Incomplete; achievement date unrecorded':'Achievement date unrecorded'
 const quality=fallback.date<QBO_LEGACY_BEFORE?'Legacy incomplete':'Incomplete'
 return quality+'; achievement date unrecorded ('+fallback.basis+' used)'
}
