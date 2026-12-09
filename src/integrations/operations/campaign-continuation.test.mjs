import test from 'node:test';
import assert from 'node:assert/strict';
import {legacyView,legacyMutation,applyLegacy} from './campaign-continuation.ts';
const p={actualLaunchDate:'2026-11-01',briefVersion:2,brief:{minimumRunDays:28}};
const request={action:'EXTEND',expectedVersion:1,requestId:'11111111-1111-4111-8111-111111111111',reason:'Confirmed commercial continuation',weeks:2};
test('legacy continuation extends calendar horizon without changing original tasks',()=>{
 const v=legacyView(p,{decision:'RETAIN',briefVersion:2},'2026-11-22',1,true);
 assert.equal(v.plannedThrough,'2026-11-29');
 const extended=applyLegacy(v,request,7,'2026-11-22T00:00:00Z');
 assert.equal(extended.status,'LIVE');assert.equal(extended.cycles[0].start,'2026-11-30');assert.equal(extended.cycles[0].through,'2026-12-13');
 const next=legacyView({...p,continuationV1:extended.cycles},{decision:'RETAIN',briefVersion:2},'2026-12-12',2,true);
 assert.throws(()=>applyLegacy(next,request,7,'2026-12-12T00:00:00Z'),/decision first/);
 const review={...request,action:'REVIEW',decision:'STOP'};
 assert.throws(()=>applyLegacy(next,review,7,'2026-12-12T00:00:00Z'),/latest extension end/);
 const reviewed=applyLegacy({...next,today:'2026-12-13'},review,7,'2026-12-13T00:00:00Z');
 assert.equal(reviewed.status,'IN_REVIEW');
 const end=legacyView({...p,continuationV1:reviewed.cycles},null,'2026-12-13',3,true);
 assert.equal(applyLegacy(end,{...request,action:'END'},7,'2026-12-13T00:00:00Z').status,'CLOSED');
 assert.throws(()=>applyLegacy({...v,canManage:false},request,8,'2026-11-22T00:00:00Z'),/Responsible PM/);
 assert.throws(()=>applyLegacy({...v,decision:'REFINE'},request,7,'2026-11-22T00:00:00Z'),/revision/);
 assert.equal(applyLegacy({...v,decision:'REFINE',briefVersion:3},request,7,'2026-11-22T00:00:00Z').cycles[0].strategyVersion,3);
});
test('legacy mutation rejects unknown fields and invalid duration',()=>{
 assert.deepEqual(legacyMutation(request),request);
 assert.equal(legacyMutation({...request,weeks:0}),null);
 assert.equal(legacyMutation({...request,ownerId:8}),null);
 assert.equal(legacyMutation({...request,action:'END'}),null);
});
