import {
  validateOfflineWorkspace,
  WORKSPACE_MODE,
  WORKSPACE_STATUS,
  type OfflineWorkspace,
  type ResearchTask,
} from './offline-workspace.ts'

const DEMO_NOTE =
  'Fictional operator activity is not publisher authentication, rights clearance or an economic conclusion.'

const council = {
  sourceId: 'source_test_council',
  publisherLabel: 'Fictional Industrial Council',
  reportedOriginal: 'root_example_order_index',
  verified: false as const,
}
const survey = {
  sourceId: 'source_test_survey',
  publisherLabel: 'Fictional Supplier Survey',
  reportedOriginal: 'root_example_survey',
  verified: false as const,
}
const historical = {
  sourceId: 'source_test_historical',
  publisherLabel: 'Fictional Historical Release',
  reportedOriginal: 'root_example_historical',
  verified: false as const,
}
function task(
  id: string,priority: 'P0'|'P1',signal: string,
  issueCode: string,question: string,requiredManualProof: string,
  declaredSources: ResearchTask['declaredSources'],
  activityOutcome: string|null=null,
): ResearchTask {
  return {
    taskId: id,priority,signal,issueCode,question,requiredManualProof,
    declaredSources,
    state: activityOutcome === null ? 'AWAITING_HUMAN_REVIEW' : 'OPERATOR_ACTIVITY_LOGGED_UNVERIFIED',
    activityOutcome,
    activityReportedAt: activityOutcome === null ? null : '2026-10-14T13:00:00Z',
    operatorNotes: activityOutcome === null ? null : DEMO_NOTE,
    limitations: DEMO_NOTE,
    nextManualAction: 'Locate the original release, inspect its exact table and reconcile methodology and reuse rights.',
    operatorCitationPointers: [],
    factualVerificationEstablished:false,rightsApproved:false,
    readyForMarketConclusion:false,requiresIndependentHumanFollowUp:true,
  }
}

/** Intentionally illustrative UI-only demo, never a real 10N source. */
export function fictionalWorkspace(): OfflineWorkspace {
  const tasks: ResearchTask[]=[
    task('gap_demand_opposing_claims','P0','demand',
      'scope_matched_opposing_operator_tags',
      'Do two fictional order-index reports actually measure the same market in opposing directions?',
      'Inspect original releases, reference windows, index definitions and document roots.',
      [council,survey]),
    task('gap_capacity_disclosure','P0','capacity',
      'missing_or_suppressed_must_not_be_zero',
      'Is an older fictional capacity measurement suppressed rather than zero?',
      'Identify suppression rules and leave unknown values unestimated.',
      [historical]),
    task('gap_demand_scope','P1','demand',
      'geography_methodology_not_verified',
      'Do the submitted demand signals refer to compatible regions and measurement methods?',
      'Compare geography, indicator definitions and study populations in the originals.',
      [council]),
    task('gap_risk_date','P1','risk',
      'stale_or_unknown_publisher_date',
      'What was the publication date of the fictional industry-risk note?',
      'Find a dated publisher record and document any later revision.',
      [],'manual_deferred'),
  ]
  const raw={
    mode:WORKSPACE_MODE,status:WORKSPACE_STATUS,
    inputKind:'ORIGINAL_10M_UNVERIFIED_REVIEW',
    origin:'fictional_demo',asOf:'2026-10-14T14:00:00Z',
    research:{
      market:'Fictional precision manufacturing',
      region:'United States',
      question:'Which demand, capacity and risk indicators need independent verification before a market decision?',
    },
    summary:{
      submittedSourceCards:3,declaredOriginalRoots:3,repeatedRootFamilies:0,
      missingOrSuppressedValues:1,staleOrUnknownPublication:1,
      researchTasksProposed:4,researchTasksDisplayed:4,researchTasksNotDisplayed:0,
      priorityP0:2,priorityP1:2,priorityP2:0,
      manualActivityLogged:1,untouchedResearchTasks:3,
      verifiedClaims:0,sourceApprovals:0,publishableSignals:0,
    },
    signals:[
      {
        signal:'demand',submittedSourceCards:2,operatorDeclaredOriginals:2,
        suppressedOrMissingMeasurements:0,staleOrUnknownPublisherDates:0,
        researchTasksDisplayed:2,operatorActivityLogged:0,
        potentialOperatorTaggedOpposition:true,independentPublishersVerified:0,
        verifiedContradictions:0,readyForMarketConclusion:false,
        issueCodes:['scope_matched_opposing_operator_tags','geography_methodology_not_verified'],
      },
      {
        signal:'capacity',submittedSourceCards:1,operatorDeclaredOriginals:1,
        suppressedOrMissingMeasurements:1,staleOrUnknownPublisherDates:0,
        researchTasksDisplayed:1,operatorActivityLogged:0,
        potentialOperatorTaggedOpposition:false,independentPublishersVerified:0,
        verifiedContradictions:0,readyForMarketConclusion:false,
        issueCodes:['missing_or_suppressed_must_not_be_zero'],
      },
      {
        signal:'risk',submittedSourceCards:0,operatorDeclaredOriginals:0,
        suppressedOrMissingMeasurements:0,staleOrUnknownPublisherDates:1,
        researchTasksDisplayed:1,operatorActivityLogged:1,
        potentialOperatorTaggedOpposition:false,independentPublishersVerified:0,
        verifiedContradictions:0,readyForMarketConclusion:false,
        issueCodes:['stale_or_unknown_publisher_date'],
      },
    ],
    tasks,queueIncomplete:false,
    blockers:[
      'original_documents_and_reported_values_not_independently_authenticated',
      'publisher_distribution_rights_and_automated_access_not_cleared',
      'reported_publisher_labels_and_original_roots_not_proof_of_independence',
      'human_review_activity_does_not_equal_factual_verification',
      'suppressed_or_missing_values_must_never_be_imputed_as_zero',
      'historical_cbp_2023_is_not_current_market_growth',
      'market_analysis_and_publication_not_authorized',
    ],
    independentlyVerifiedSources:0,
    independentEvidenceEstablished:false,publisherByteAuthentication:false,
    sourceAccessApproved:false,sourceCollectionEnabled:false,
    marketDirectionEstablished:false,economicGrowthEstablished:false,
    marketVerdict:'NOT_ESTABLISHED',decisionReady:false,
    publicationEligible:false,productionReady:false,analystAutoRunAllowed:false,
    publisherSearchesExecuted:0,publisherDownloadsExecuted:0,
    paidModelCalls:0,d1ProductionWrites:0,cloudflareProductionWrites:0,
    scheduledChecksCreated:0,
  }
  return validateOfflineWorkspace(raw)
}
