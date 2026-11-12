import test from 'node:test'
import assert from 'node:assert/strict'
import {SAGI_CALLING_ROUTE,isSagiCallingRoute,isPeopleClusterRoute} from './route.ts'

test('Calling Insights route matches the requested public SAGI URL',()=>{
 assert.equal(SAGI_CALLING_ROUTE,'/Insights/sdr/CallInsights/SAGI')
 assert.equal(isSagiCallingRoute(SAGI_CALLING_ROUTE),true)
 assert.equal(isSagiCallingRoute('/insights/sdr/callinsights/sagi/'),true)
 assert.equal(isSagiCallingRoute('/Insights/sdrs'),false)
})
test('SAGI does not activate People & clusters QBO navigation',()=>{
 assert.equal(isPeopleClusterRoute(SAGI_CALLING_ROUTE),false)
 assert.equal(isPeopleClusterRoute('/Insights/sdrs'),true)
 assert.equal(isPeopleClusterRoute('/Insights/sdr/person123'),true)
 assert.equal(isPeopleClusterRoute('/Insights/clusters'),true)
 assert.equal(isPeopleClusterRoute('/Insights/meetings'),true)
})
