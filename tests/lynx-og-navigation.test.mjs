import test from 'node:test'
import assert from 'node:assert/strict'
import {employeeDestinations,legacyDestinations,visibleSavedPaths,searchDestinations,isDestination} from '../src/features/lynx-og/navigation.ts'
const person={id:'synthetic',name:'Synthetic Employee',role:'sdr',admin:false,readOnly:false}
const paths=(p,allowed=false)=>employeeDestinations(p,allowed).map(d=>d.href)
test('verified home does not infer admin, SDRTL or COE access',()=>{
 assert.deepEqual(paths(person),['/MyWorkspace','/SDR/Workspaces'])
 assert.equal(paths({...person,role:'tl'}).includes('/SDRTL'),false)
 assert.equal(paths({...person,role:'tl'},true).includes('/SDRTL'),true)
 assert.equal(paths({...person,role:'coe_atl'}).includes('/COEOps'),true)
 assert.equal(paths({...person,role:'coe'}).includes('/COEOps'),false)
})
test('admin and management visibility follow existing verified claims',()=>{
 assert.equal(paths({...person,admin:true}).includes('/Insights/admin'),true)
 assert.equal(paths({...person,readOnly:true}).includes('/AdminControl'),true)
 assert.equal(paths({...person,admin:true,readOnly:true}).includes('/Insights/admin'),false)
 assert.equal(paths({...person,admin:true}).includes('/Championship'),false)
})
test('stored paths cannot add destinations',()=>{
 const d=employeeDestinations(person,false)
 assert.deepEqual(visibleSavedPaths(['/AdminControl','/SDRTL','/MyWorkspace','/MyWorkspace',42],d),['/MyWorkspace'])
 assert.deepEqual(visibleSavedPaths(null,d),[])
 assert.equal(searchDestinations(d,'sdr workspace')[0].href,'/SDR/Workspaces')
 assert.equal(searchDestinations(d,'admin').length,0)
})
test('legacy domain and record routes remain present without adding private controls',()=>{
 const d=legacyDestinations('sir')
 assert.equal(d.some(x=>x.href==='/DomainEngine'),true)
 assert.equal(d.some(x=>x.href==='/history'),true)
 assert.equal(d.some(x=>x.href==='/AdminControl'),false)
 assert.equal(d.some(x=>x.href==='/SDRTL'),false)
 assert.equal(isDestination('/MarketIntelligence/evidence',d.find(x=>x.href==='/MarketIntelligence')),true)
})
