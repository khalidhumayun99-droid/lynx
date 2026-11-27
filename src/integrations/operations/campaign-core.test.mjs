import test from 'node:test';
import assert from 'node:assert/strict';
import {campaignBaseId,campaignCandidate,dateShift,storagePrefix,weekOfMonthMonday,taskTransition,CAMPAIGN_TASKS} from './campaign-core.ts';

test('numeric campaign ID uses Monday-start IST week of month',()=>{
 // Nov 27 2026 is Friday in the fifth Monday-start calendar week.
 assert.equal(campaignBaseId(2006,new Date('2026-11-27T10:00:00Z')),'2006-05-11-2026');
 // Boundary crosses midnight in Asia/Kolkata on Nov 1.
 assert.equal(campaignBaseId(2006,new Date('2026-10-31T19:00:00Z')),'2006-01-11-2026');
 assert.equal(weekOfMonthMonday(2026,8,31),6);
});
test('second same-client weekly campaign is a separate numeric ID and R2 prefix',()=>{
 assert.equal(campaignCandidate('2006-05-11-2026',1),'2006-05-11-2026');
 assert.equal(campaignCandidate('2006-05-11-2026',2),'2006-05-11-2026-02');
 assert.equal(storagePrefix(2006,'2006-05-11-2026'),'clients/2006/2006-05-11-2026/');
 assert.equal(storagePrefix(2006,'2006-05-11-2026-02'),'clients/2006/2006-05-11-2026-02/');
 assert.throws(()=>storagePrefix(2007,'2006-05-11-2026'));
});
test('campaign task dates are deterministic and fixed-length',()=>{
 assert.equal(CAMPAIGN_TASKS.length,10);
 assert.equal(new Set(CAMPAIGN_TASKS.map(t=>t.code)).size,10);
 assert.equal(dateShift('2026-12-03',-7),'2026-11-26');
 assert.equal(dateShift('2026-12-03',21),'2026-12-24');
 assert.throws(()=>dateShift('2026-02-29',4));
});
test('completed tasks need an explicit reason to reopen',()=>{
 assert.equal(taskTransition('COMPLETED','IN_PROGRESS','Correct evidence'),true);
 assert.equal(taskTransition('COMPLETED','IN_PROGRESS',''),false);
 assert.equal(taskTransition('COMPLETED','COMPLETED','anything'),false);
 assert.equal(taskTransition('BLOCKED','COMPLETED',''),false);
});
