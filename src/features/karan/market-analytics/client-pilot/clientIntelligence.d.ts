/** Type-only adapter for the exact CHUCK source copied into clientIntelligence.js. */
export type ClientResearchPriority='investigate_first'|'investigate_later'|'watch_only'|'hold'
export type ClientPilotLead={
  id:string
  company:string
  industry:string
  publishedAt:string
  publisher:string
  sourceUrl:string
  announcement:string
  hypothesis:string
  evidenceStatus:'public_publisher_statement_not_buyer_demand'
  analystAlignment:'direct'|'adjacent'|'weak'|'unknown'
  buyerRequirement:{material:string;process:string;directlyConfirmed:boolean}
  technicalFit:'technical_mismatch'|'technical_candidate_unqualified'|'public_signal_unqualified'
  blocks:string[]
  freshness:'recent'|'developing'|'older'
  daysOld:number
  researchPriority:ClientResearchPriority
  discoveryQuestions:string[]
  sdrConversationQuestion:string
  campaignAssessment:string
  matchingCampaigns:Array<{id:string;name:string;assessment:string;caution:string}>
  caveats:string[]
  qualifiedBusinessOpportunity:false
}
export type ClientPilotReport={
  version:'chuck-client-intelligence-pilot-v1'
  generatedFor:string
  mode:'offline_public_source_manual_analysis'
  boundaries:{
    externalRequests:0;aiCalls:0;databaseWrites:0;productionDeployments:0;
    confidentialDocuments:0;confirmedQbos:0;statement:string
  }
  client:{
    name:string
    manufacturingCountry:string
    manufacturingRegion:string
    capabilities:string[]
    materials:string[]
    unsupportedServices:string[]
    publicSources:string[]
  }
  prospects:ClientPilotLead[]
  campaignStatus:string
  gtmDirection:{
    status:'research_hypothesis_only'|'insufficient_evidence'
    buyerSegment:string|null
    rationale:string
    nextAction:string
  }
}
export const PILOT_SCHEMA:'chuck-client-intelligence-pilot-v1'
export function buildClientPilot(input:unknown):ClientPilotReport
export function validateClientPilot(input:unknown):unknown
