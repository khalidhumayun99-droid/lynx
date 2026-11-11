import test from 'node:test'
import assert from 'node:assert/strict'
import {getSdrInsightsDestinations,insightsDestinationHref} from './sdr-workspace-navigation.ts'

const PREVIEW='https://lynx-sdr-insights-preview.injindiaops.workers.dev'

test('SDR Insights arrow lists the four agreed pages in the correct order',()=>{
 const destinations=getSdrInsightsDestinations({liveInsights:false})
 assert.deepEqual(destinations.map(x=>[x.id,x.label,x.href]),[
  ['executive','Executive Command Center',PREVIEW+'/Insights'],
  ['comparison','Compare & Forecast',PREVIEW+'/Insights/compare'],
  ['clients','Client Intelligence',PREVIEW+'/Insights/clients'],
  ['people','People & Clusters',PREVIEW+'/Insights/sdrs'],
 ])
 assert.equal(new Set(destinations.map(x=>x.href)).size,4)
})

test('production LYNX cannot accidentally navigate to unintegrated private Insights routes',()=>{
 const urls=getSdrInsightsDestinations({liveInsights:false}).map(x=>x.href)
 assert.ok(urls.every(url=>url.startsWith(PREVIEW+'/Insights')))
 assert.equal(insightsDestinationHref('executive',{liveInsights:false}),PREVIEW+'/Insights')
 assert.equal(insightsDestinationHref('people',{liveInsights:false}),PREVIEW+'/Insights/sdrs')
})

test('when real LYNX Insights is explicitly integrated, the same links remain internal',()=>{
 assert.deepEqual(getSdrInsightsDestinations({liveInsights:true}).map(x=>x.href),[
  '/Insights','/Insights/compare','/Insights/clients','/Insights/sdrs',
 ])
 assert.equal(insightsDestinationHref('comparison',{liveInsights:true}),'/Insights/compare')
 assert.equal(insightsDestinationHref('unknown',{liveInsights:true}),null)
})
