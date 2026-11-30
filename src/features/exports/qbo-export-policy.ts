/** Direct-link QBO export contract. UI role matching is not authorization. */
export const QBO_EXPORT_PATH = '/exports'
export const QBO_EXPORT_ALLOWED_ROLES = ['tl'] as const
export const QBO_LEGACY_BEFORE = '2026-07-01'

export function isQboExportRole(role:unknown):role is 'tl' {
 return role === 'tl'
}

function validBusinessDate(value:unknown):value is string {
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false
 const date=new Date(value+'T00:00:00Z')
 return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value
}

/** Label gaps in an ALREADY AUTHORIZED record, never grant access or drop a row.
 * The achievement date is used only for the legacy label, not ownership or
 * whether the selected report date filter matches. July 1 is a provisional
 * quality boundary, not a retention or access cutoff.
 * The caller supplies missing expected evidence from the normalized DTO;
 * inapplicable meeting fields on NDA/RFQ must not be counted as gaps.
 */
export function qboLegacyDataQuality(achievementDate:unknown,hasMissingExpectedEvidence:boolean):string {
 if(!validBusinessDate(achievementDate))return hasMissingExpectedEvidence?'Incomplete; achievement date unrecorded':'Achievement date unrecorded'
 if(!hasMissingExpectedEvidence)return 'No flagged gaps'
 return achievementDate<QBO_LEGACY_BEFORE?'Legacy incomplete':'Incomplete'
}
