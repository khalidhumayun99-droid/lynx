import test from 'node:test'
import assert from 'node:assert/strict'
import {isForecastSourceFresh,shouldReuseInsightsCache} from './readiness-policy.ts'

test('never reuse private QBO snapshots across session switches even when recent',()=>{
 assert.equal(shouldReuseInsightsCache({demo:false,cacheAgeMs:1000}),false)
 assert.equal(shouldReuseInsightsCache({demo:false,cacheAgeMs:0}),false)
})
test('only explicit fictional preview may reuse an unexpired snapshot',()=>{
 assert.equal(shouldReuseInsightsCache({demo:true,cacheAgeMs:1000}),true)
 assert.equal(shouldReuseInsightsCache({demo:true,cacheAgeMs:31000}),false)
})
test('forecasts fail closed on stale QFR data even when snapshot has QBO rows',()=>{
 assert.equal(isForecastSourceFresh({demo:false,dataQuality:{forecastReady:false}}),false)
 assert.equal(isForecastSourceFresh({demo:false,dataQuality:{forecastReady:true}}),true)
 assert.equal(isForecastSourceFresh({demo:false}),false)
})
test('fictional sample uses deliberately modeled forecast without claiming a live refresh',()=>{
 assert.equal(isForecastSourceFresh({demo:true}),true)
})
