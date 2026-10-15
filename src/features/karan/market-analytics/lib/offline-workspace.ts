// Market Analytics is a presentation-only consumer of CHUCK BUILD_10N.
// Never treat local operator assertions as verified economic evidence.
export const MAX_LOCAL_REPORT_BYTES = 512 * 1024
export const WORKSPACE_MODE = 'chmi-integrated-offline-research-workspace-v1'
export const WORKSPACE_STATUS = 'OFFLINE_SYNTHETIC_OR_OPERATOR_RESEARCH_NOT_VERIFIED'

export type ResearchPriority = 'P0' | 'P1' | 'P2'
export type ReviewState = 'AWAITING_HUMAN_REVIEW' | 'OPERATOR_ACTIVITY_LOGGED_UNVERIFIED'
export type ResearchSignal = {
  signal: string
  submittedSourceCards: number
  operatorDeclaredOriginals: number
  suppressedOrMissingMeasurements: number
  staleOrUnknownPublisherDates: number
  researchTasksDisplayed: number
  operatorActivityLogged: number
  potentialOperatorTaggedOpposition: boolean
  independentPublishersVerified: 0
  verifiedContradictions: 0
  readyForMarketConclusion: false
  issueCodes: string[]
}
export type DeclaredSource = {
  sourceId: string
  publisherLabel: string
  reportedOriginal: string
  unverifiedSourceUrl?: string
  verified: false
}
export type ResearchTask = {
  taskId: string
  signal: string
  priority: ResearchPriority
  issueCode: string
  question: string
  requiredManualProof: string
  state: ReviewState
  activityOutcome: string | null
  activityReportedAt: string | null
  operatorNotes: string | null
  limitations?: string | null
  nextManualAction: string | null
  declaredSources: DeclaredSource[]
  operatorCitationPointers: {title: string; inspectedIndependently: false}[]
  factualVerificationEstablished: false
  rightsApproved: false
  readyForMarketConclusion: false
  requiresIndependentHumanFollowUp: true
}
export type WorkspaceSummary = {
  submittedSourceCards: number
  declaredOriginalRoots: number
  repeatedRootFamilies: number
  missingOrSuppressedValues: number
  staleOrUnknownPublication: number
  researchTasksProposed: number
  researchTasksDisplayed: number
  researchTasksNotDisplayed: number
  priorityP0: number
  priorityP1: number
  priorityP2: number
  manualActivityLogged: number
  untouchedResearchTasks: number
  verifiedClaims: 0
  sourceApprovals: 0
  publishableSignals: 0
}
export type OfflineWorkspace = {
  mode: typeof WORKSPACE_MODE
  status: typeof WORKSPACE_STATUS
  inputKind: 'ORIGINAL_10M_UNVERIFIED_REVIEW'
  origin: 'fictional_demo' | 'operator_supplied'
  asOf: string
  research: {market: string; region: string; question: string}
  summary: WorkspaceSummary
  signals: ResearchSignal[]
  tasks: ResearchTask[]
  blockers: string[]
  queueIncomplete: boolean
  independentlyVerifiedSources: 0
  publisherByteAuthentication: false
  sourceAccessApproved: false
  sourceCollectionEnabled: false
  marketDirectionEstablished: false
  decisionReady: false
  publicationEligible: false
  productionReady: false
  marketVerdict: 'NOT_ESTABLISHED'
}

const NEVER_TRUE = [
  'independentEvidenceEstablished', 'publisherByteAuthentication',
  'sourceAccessApproved', 'sourceCollectionEnabled',
  'marketDirectionEstablished', 'economicGrowthEstablished',
  'decisionReady', 'publicationEligible', 'productionReady',
  'analystAutoRunAllowed',
] as const
const MUST_BE_ZERO = [
  'independentlyVerifiedSources', 'publisherSearchesExecuted',
  'publisherDownloadsExecuted', 'paidModelCalls', 'd1ProductionWrites',
  'cloudflareProductionWrites', 'scheduledChecksCreated',
] as const
const RESEARCH_SIGNALS = new Set([
  'demand','capacity','supply','cost','policy','technology','risk','confidence_context',
])
const OUTCOMES = new Set([
  'manual_document_checked','manual_conflict_noted',
  'manual_evidence_not_located','manual_deferred',
])
function fail(message: string): never {
  throw new TypeError('CHUCK offline report rejected: ' + message)
}
function object(value: unknown, name: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail('invalid ' + name)
  return value as Record<string, unknown>
}
function text(value: unknown, max = 800): value is string {
  return typeof value === 'string' && value.length <= max &&
    !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value)
}
function count(value: unknown, max = 1000): value is number {
  return Number.isSafeInteger(value) && (value as number) >= 0 && (value as number) <= max
}
function safeText(value: unknown, max: number, name: string): void {
  if (!text(value,max)) fail('invalid ' + name)
}
function safeCount(value: unknown, max: number, name: string): void {
  if (!count(value,max)) fail('invalid ' + name)
}

/**
 * Display hygiene for a locally selected BUILD_10N result, NOT a source
 * signature or cryptographic authentication of the report's contents.
 */
export function validateOfflineWorkspace(value: unknown): OfflineWorkspace {
  const p = object(value,'report')
  if (p.mode !== WORKSPACE_MODE || p.status !== WORKSPACE_STATUS ||
      p.inputKind !== 'ORIGINAL_10M_UNVERIFIED_REVIEW' ||
      (p.origin !== 'fictional_demo' && p.origin !== 'operator_supplied') ||
      p.marketVerdict !== 'NOT_ESTABLISHED') fail('unsupported report contract')
  if (NEVER_TRUE.some(key=>p[key]!==false) ||
      MUST_BE_ZERO.some(key=>p[key]!==0)) fail('unsupported verification, network or production permission')
  const research = object(p.research,'research context')
  safeText(research.market,180,'market')
  safeText(research.region,160,'region')
  safeText(research.question,700,'question')
  safeText(p.asOf,40,'as-of date')
  const summary=object(p.summary,'summary')
  for(const key of ['submittedSourceCards','declaredOriginalRoots','repeatedRootFamilies',
    'missingOrSuppressedValues','staleOrUnknownPublication','researchTasksProposed',
    'researchTasksDisplayed','researchTasksNotDisplayed','priorityP0','priorityP1',
    'priorityP2','manualActivityLogged','untouchedResearchTasks']){
    safeCount(summary[key],1000,key)
  }
  if(summary.verifiedClaims!==0 || summary.sourceApprovals!==0 ||
     summary.publishableSignals!==0) fail('verified claims or source approval reported')
  if(!Array.isArray(p.signals) || p.signals.length>8 ||
     !Array.isArray(p.tasks) || p.tasks.length>72 ||
     !Array.isArray(p.blockers) || p.blockers.length>32)
    fail('source, signal or research queue exceeds bounds')
  if(summary.researchTasksDisplayed!==p.tasks.length ||
     summary.researchTasksProposed!==(summary.researchTasksDisplayed as number)+(summary.researchTasksNotDisplayed as number) ||
     (summary.priorityP0 as number)+(summary.priorityP1 as number)+(summary.priorityP2 as number)!==p.tasks.length ||
     (summary.manualActivityLogged as number)+(summary.untouchedResearchTasks as number)!==p.tasks.length)
    fail('research queue accounting mismatch')
  const names=new Set<string>()
  for(const raw of p.signals){
    const item=object(raw,'research angle')
    if(!text(item.signal,60)||!RESEARCH_SIGNALS.has(item.signal)||
       names.has(item.signal)||item.readyForMarketConclusion!==false||
       item.independentPublishersVerified!==0||item.verifiedContradictions!==0)
      fail('unsupported signal confidence')
    for(const key of ['submittedSourceCards','operatorDeclaredOriginals',
      'suppressedOrMissingMeasurements','staleOrUnknownPublisherDates',
      'researchTasksDisplayed','operatorActivityLogged']) safeCount(item[key],1000,key)
    if(!Array.isArray(item.issueCodes)||item.issueCodes.length>40||
       item.issueCodes.some(x=>!text(x,110))) fail('unsupported research issue')
    names.add(item.signal)
  }
  const ids=new Set<string>(),tallies={P0:0,P1:0,P2:0}
  let reviewed=0
  for(const raw of p.tasks){
    const task=object(raw,'research task')
    if(!text(task.taskId,140)||ids.has(task.taskId)||
       !names.has(task.signal as string)||
       !['P0','P1','P2'].includes(task.priority as string)||
       !['AWAITING_HUMAN_REVIEW','OPERATOR_ACTIVITY_LOGGED_UNVERIFIED'].includes(task.state as string) ||
       !text(task.issueCode,110)||!text(task.question,800)||
       !text(task.requiredManualProof,1200)||
       task.factualVerificationEstablished!==false||task.rightsApproved!==false||
       task.readyForMarketConclusion!==false||task.requiresIndependentHumanFollowUp!==true)
      fail('invalid task or claimed resolution')
    if(!Array.isArray(task.declaredSources)||task.declaredSources.length>30 ||
       !Array.isArray(task.operatorCitationPointers)||task.operatorCitationPointers.length>3)
      fail('unbounded source references')
    for(const ref of task.declaredSources){
      const source=object(ref,'source pointer')
      if(!text(source.sourceId,130)||!text(source.publisherLabel,160)||
         !text(source.reportedOriginal,140)||source.verified!==false||
         (source.unverifiedSourceUrl!==undefined && !text(source.unverifiedSourceUrl,2048)))
        fail('unsafe or verified declared source')
    }
    for(const ptr of task.operatorCitationPointers){
      const cited=object(ptr,'citation pointer')
      if(!text(cited.title,170)||cited.inspectedIndependently!==false)
        fail('claimed independently authenticated citation')
    }
    if(task.nextManualAction!==null && !text(task.nextManualAction,750)) fail('invalid next action')
    if(task.operatorNotes!==null && !text(task.operatorNotes,750)) fail('invalid human note')
    if(task.state==='AWAITING_HUMAN_REVIEW'){
      if(task.activityOutcome!==null) fail('pending task claims human outcome')
    }else{
      if(!OUTCOMES.has(task.activityOutcome as string)) fail('unrecognized human activity')
      reviewed++
    }
    ids.add(task.taskId)
    tallies[task.priority as keyof typeof tallies]++
  }
  if(tallies.P0!==summary.priorityP0||tallies.P1!==summary.priorityP1||
     tallies.P2!==summary.priorityP2||reviewed!==summary.manualActivityLogged)
    fail('task priorities and human activity do not add up')
  if(p.blockers.some((x:unknown)=>!text(x,200))) fail('invalid unresolved blocker')
  return value as OfflineWorkspace
}
export function parseLocalWorkspace(filename: string, content: string): OfflineWorkspace {
  if (!/^[A-Za-z0-9][A-Za-z0-9_.-]{0,90}\.operator-workspace-report\.json$/.test(filename))
    fail('choose a local *.operator-workspace-report.json file')
  if (!content || new TextEncoder().encode(content).length>MAX_LOCAL_REPORT_BYTES)
    fail('JSON file must be nonempty and 512 KiB or smaller')
  let data: unknown
  try { data=JSON.parse(content) as unknown }
  catch { fail('invalid JSON syntax') }
  return validateOfflineWorkspace(data)
}
