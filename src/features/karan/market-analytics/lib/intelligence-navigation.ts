/** MI-04: one canonical set of permanent intelligence destinations. */
export type IntelligenceView = 'overview' | 'internal' | 'external' | 'implications' | 'evidence'

export const INTELLIGENCE_VIEWS = [
  {id:'overview',label:'Overview',path:'/MarketIntelligence',summary:'Intelligence workspace and source availability'},
  {id:'internal',label:'Internal Intelligence',path:'/MarketIntelligence/internal',summary:'Private company, meeting and operational evidence'},
  {id:'external',label:'External Intelligence',path:'/MarketIntelligence/external',summary:'Market-wide research and the existing local authoring tools'},
  {id:'implications',label:'What It Means to Us',path:'/MarketIntelligence/implications',summary:'Evidence-linked opportunities, risks and open questions'},
  {id:'evidence',label:'Evidence & Review',path:'/MarketIntelligence/evidence',summary:'Source verification, human review and follow-up traceability'},
] as const satisfies ReadonlyArray<{
  id:IntelligenceView;label:string;path:string;summary:string
}>

export function getIntelligenceView(pathname: string):IntelligenceView|null {
  const normalized=pathname.replace(/\/+$/,'').toLowerCase() || '/'
  const found=INTELLIGENCE_VIEWS.find(x=>x.path.toLowerCase()===normalized)
  return found?.id??null
}