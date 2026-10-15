// BUILD_10T: thin typed boundary around the pinned original CHUCK 10K-10R modules.
// The vendored source is byte-for-byte identical to CHUCK's accepted 10R feature.
// @ts-expect-error Original accepted CHUCK JS has no TypeScript declaration file
import {createGuidedEvidenceCase, addGuidedEvidenceNote, removeGuidedEvidenceNote, inspectGuidedEvidenceCase} from '../chuck-core/lynxGuidedEvidence.js'
// @ts-expect-error Original accepted CHUCK JS has no TypeScript declaration file
import {openLynxHumanReview, inspectLynxHumanReview, recordLynxHumanReview, removeLynxHumanReview} from '../chuck-core/lynxGuidedHumanReview.js'
// @ts-expect-error Original accepted CHUCK JS has no TypeScript declaration file
import {createOfflineHumanResearchDraft} from '../chuck-core/offlineHumanResearchReview.js'
import {validateOfflineWorkspace, type OfflineWorkspace} from './offline-workspace'

export const ENTRY_SIGNALS = ['demand','capacity','supply','cost','policy','technology','risk','confidence_context'] as const
export type EntrySignal = typeof ENTRY_SIGNALS[number]
export type EntryCase = {
  origin:'fictional_demo'|'operator_supplied'
  asOfDate:string; market:string; region:string; question:string
  lookbackDays:number; signalTypes:EntrySignal[]
}
export type EntryNote = {
  publisher:string; url:string; title:string; publishedOn:string
  signalType:EntrySignal; polarity:'supports'|'contradicts'|'mixed'|'context_only'
  note:string; rootGroup:string
  sourceRole:'primary_release'|'secondary_report'|'operator_note'
  indicatorId:string; unit:'qualitative'|'persons'|'establishments'|'usd'|'thousand_usd'|'index'|'percent'|'days'
  geography:string; referenceYear:string; naicsVintage:string; naicsCode:string
  methodologyId:string; valueStatus:'reported'|'suppressed'|'missing'|'not_applicable'; value:string
}
export type EntryCitation = {url:string;title:string;section:string;publisherLabel:string;publishedOn:string}
export type EntryReview = {
 taskId:string;outcome:'manual_document_checked'|'manual_conflict_noted'|'manual_evidence_not_located'|'manual_deferred'
 checkedOn:string;notes:string;limitations:string;nextAction:string;citations:EntryCitation[]
}
export type EntryDraft = {
  version:string
  brief:{origin:string;research:{signalTypes:string[]};cards:Array<{sourceId:string;title:string;publisher:string}>}
  annotations:unknown[]
}
export type ReviewDraft = {
  version:string;evidence:EntryDraft;reviews:Array<{taskId:string;outcome:string}>
}
export function newCase(input:EntryCase):EntryDraft {return createGuidedEvidenceCase(input) as EntryDraft}
export function addNote(draft:EntryDraft,input:EntryNote):EntryDraft {return addGuidedEvidenceNote(draft,input) as EntryDraft}
export function removeNote(draft:EntryDraft,id:string):EntryDraft {return removeGuidedEvidenceNote(draft,id) as EntryDraft}
export function viewDraft(draft:EntryDraft):OfflineWorkspace {
 return validateOfflineWorkspace(inspectGuidedEvidenceCase(draft))
}
export function startReview(draft:EntryDraft):ReviewDraft {
 return openLynxHumanReview(createOfflineHumanResearchDraft(draft)) as ReviewDraft
}
export function updateReview(input:ReviewDraft,form:EntryReview):ReviewDraft {
 return recordLynxHumanReview(input,form) as ReviewDraft
}
export function deleteReview(input:ReviewDraft,taskId:string):ReviewDraft {
 return removeLynxHumanReview(input,taskId) as ReviewDraft
}
export function viewReview(input:ReviewDraft):OfflineWorkspace {
 return validateOfflineWorkspace(inspectLynxHumanReview(input).workspace)
}
export function downloadLocalReview(input:ReviewDraft):string {
 viewReview(input)
 const contents=JSON.stringify(input,null,2)
 if(new TextEncoder().encode(contents).length>256*1024) throw new TypeError('Manual research input exceeds the 256 KiB export limit')
 return contents
}
