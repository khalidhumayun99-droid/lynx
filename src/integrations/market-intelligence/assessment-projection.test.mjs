import test from 'node:test';
import assert from 'node:assert/strict';
import {projectAssessmentResponse} from './assessment-projection.ts';
const scope={visibility:'company_internal'},secret={privateSecret:'DO NOT FORWARD'};
test('MI08 projection: unregistered nested source bodies and scalar object overrides are excluded',()=>{
 const out=projectAssessmentResponse('evidence',{ok:true,status:'current',source:{domain:'external',scope,originGroupId:null,availability:'current',reviewStatus:'approved',...secret,units:[{unitId:'excerpt',unitVersion:1,text:'Fictional permitted excerpt',contentHash:'a'.repeat(64),...secret}],record:{schema:'CHUCK_EXTERNAL_SOURCE/v1',scope,publisher:secret,...secret,sourceId:'src_'+'a'.repeat(40),revision:1,sourceHash:'a'.repeat(64),rights:{reuseStatus:'permitted',note:'Fictional rights',...secret},lineage:{originUrl:'https://fictional.example.invalid/',...secret},observations:[{observationId:'obs_one',claim:'Fictional source report',...secret,caseRefs:[],evidenceRefs:[{unitId:'excerpt',unitVersion:1,startOffset:0,endOffset:4,...secret,recordRef:{domain:'external',recordId:'src_one',revision:1,contentHash:'a'.repeat(64),...secret}}]}]}}},scope);
 assert(!JSON.stringify(out).includes('DO NOT FORWARD'));assert.equal(out.source.record.observations[0].claim,'Fictional source report');assert.equal(out.source.units[0].text,'Fictional permitted excerpt');assert(!('publisher'in out.source.record));
});
test('MI08 projection: every noncurrent result excludes history, counts and cached graph',()=>{
 for(const status of ['stale','rights_revoked','unauthorized','incomplete','not_found']){
  const out=projectAssessmentResponse('assessment-history',{ok:true,status,caseId:'case_one',items:[secret],graph:secret,sourceCount:3,...secret},scope);
  assert.deepEqual(out,{ok:true,status,caseId:'case_one'});
 }
});
