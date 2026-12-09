import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyBrief,emptyCall} from './campaign-content.ts';
import {briefTemplate,importBrief,callTemplate,importCall,emailTemplate,importEmails,creationTemplate,importCreation} from './campaign-text-import.ts';
const b={...emptyBrief('2026-12'),type:'NEW',angle:'INDUSTRY',slot:1,objective:'Target OEMs',hypothesis:'Outsource casting',products:['Casting'],industries:['Power'],geographies:['US'],qualification:'OEM with relevant demand',exclusions:'None',references:[{name:'Reference A',purpose:'REFERENCE'},{name:'Target B',purpose:'DIRECT_TARGET'}],targetQbos:4};
const c={...emptyCall(),opening:'Hello\n## Literal heading\n\\## Escaped heading',valueProposition:'Supply castings',discoveryQuestions:['What is the volume?','What is the timeline?'],objections:[{objection:'Too expensive',response:'Discuss total cost'}],callToAction:'Book a call'};
const email={drafts:[{type:'Intro',subject:'OEM opportunities',body:'Hello,\n\nSubject: not a heading\n## A literal heading\nThanks',instructions:'Do not promise capacity'},{type:'Follow-up',subject:'Following up',body:'Checking in.',instructions:''}]};
test('full and scoped briefs round-trip and prevent cross-responsibility edits',()=>{
 assert.deepEqual(importBrief(briefTemplate(b),emptyBrief('2026-12')),b);
 assert.deepEqual(importBrief(briefTemplate(b,'targeting'),b,'targeting','2026-12-03'),b);
 assert.deepEqual(importBrief(briefTemplate(b,'objective'),b,'objective'),b);
 assert.throws(()=>importBrief(briefTemplate(b),b,'targeting'),/Unknown heading/);
 assert.throws(()=>importBrief(briefTemplate(b),b,'all','2027-01-03'),/Execution month/);
 assert.throws(()=>importBrief(briefTemplate(b).replace('## Campaign type','## Typo'),b),/Unknown heading/);
 assert.throws(()=>importBrief(briefTemplate(b)+'\n## Objective\nDuplicate',b),/Duplicate heading/);
 assert.throws(()=>importBrief(briefTemplate(b).replace('## Campaign slot\n1\n\n',''),b),/Missing heading/);
});
test('call template preserves multiline prose and pairs; rejects incomplete published deliverables',()=>{
 assert.deepEqual(importCall(callTemplate(c)),c);
 assert.deepEqual(importCall(callTemplate({...c,objections:[]})),{...c,objections:[]});
 assert.throws(()=>importCall(callTemplate({...c,objections:[{objection:'Price',response:''}]})),/response/);
 assert.throws(()=>importCall(callTemplate({...c,discoveryQuestions:[]})),/discovery questions/);
 assert.throws(()=>importCall(callTemplate(c).replace('## Objection 1','## Objection 2')),/consecutively numbered|Missing heading/);
});
test('email templates preserve multiple drafts and body text; reject missing, duplicate and unknown headings',()=>{
 assert.deepEqual(importEmails(emailTemplate(email)),email);
 assert.deepEqual(importEmails('```text\n'+emailTemplate(email).replace(/\n/g,'\r\n')+'\n```'),email);
 assert.throws(()=>importEmails(emailTemplate(email).replace('## Email 2 Subject','## Email 3 Subject')),/consecutively numbered|Missing heading/);
 assert.throws(()=>importEmails(emailTemplate({drafts:[{...email.drafts[0],body:''}]})),/email body/);
 assert.throws(()=>importEmails('Here is your text\n'+emailTemplate(email)),/Start with/);
});
test('creation validates exact client, selected-client lock, dates, optional scheduling and predecessor',()=>{
 const context={clients:[{client_id:1,client_name:'Alpha'},{client_id:2,client_name:'Beta'}],lockedClientId:null,schedulingEnabled:true,today:'2026-12-09',maxWeeks:26};
 const value={clientId:1,name:'Power OEMs',launchDate:'2026-12-17',brief:b,schedule:{durationWeeks:4,researchStartDate:'2026-12-09',priority:'NORMAL'}};
 const raw=creationTemplate(value);
 assert.deepEqual(importCreation(raw,context),value);
 assert.deepEqual(importCreation(raw.replace('## Client\n1','## Client\nAlpha'),context),value);
 assert.throws(()=>importCreation(raw,{...context,lockedClientId:2}),/selected client/);
 assert.throws(()=>importCreation(raw,{...context,schedulingEnabled:false}),/not enabled/);
 assert.throws(()=>importCreation(raw,{...context,today:'2026-12-10'}),/Research start/);
 assert.throws(()=>importCreation(raw.replace('## Client\n1','## Client\nAlph'),context),/exact unique/);
 assert.throws(()=>importCreation(raw.replace('## Client\n1','## Client\nAlpha'),{...context,clients:[...context.clients,{client_id:3,client_name:'Alpha'}]}),/exact unique/);
 assert.deepEqual(importCreation(creationTemplate({...value,schedule:null}),context),{...value,schedule:null});
 assert.throws(()=>importCreation(raw.replace('## Weekly scheduling\nYES','## Weekly scheduling\nNO'),context),/Clear the scheduling fields/);
});
