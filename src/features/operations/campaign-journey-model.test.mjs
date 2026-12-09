import test from 'node:test';
import assert from 'node:assert/strict';
import {groupCampaignOutcomes,outcomeCountLabel,conciseJourneyEdges,journeyCurve,journeyCycles} from './campaign-journey-model.ts';
import {timelineLayout,layoutTimelineOutcomes} from './campaign-timeline-model.ts';
const entry=(id,date,eligible,source=true)=>({link:{sourceId:id,evidenceKind:'QBO'},source:source?{id,date,eligible,label:'Prospect '+id}:null});
test('outcome projection groups real achievement dates and does not invent undated sources',()=>{
 const snap={entries:[entry(1,'2026-12-03',true),entry(2,'2026-12-03',false),entry(3,'2026-12-05',true),entry(4,null,false,false),entry(5,'2026-02-30',false),entry(1,'2026-12-03',true),{...entry(6,'2026-12-04',true),link:{sourceId:6,evidenceKind:'WORKBOOK'}}]};
 const g=groupCampaignOutcomes(snap);
 assert.deepEqual(g.map(x=>[x.date,x.entries.length,x.qualifying,x.unresolved]),[['2026-12-03',2,1,0],['2026-12-05',1,1,0],[null,2,0,1]]);
 assert.equal(outcomeCountLabel(g[2]),'2 mapped · qualification incomplete');
 assert.deepEqual(groupCampaignOutcomes(null),[]);
 assert.deepEqual(groupCampaignOutcomes({...snap,entries:snap.entries.filter(e=>e.link.sourceId!==3)}).map(x=>x.date),['2026-12-03',null]);
});
test('schedule extends to actual QBO dates and preserves exact calendar geometry',()=>{
 const d={campaign:{due_date:'2026-12-09',payload:{}},tasks:[{record_id:'PLAN-01',payload:{taskCode:'PLAN-01'},due_date:'2026-11-29',status:'PENDING'}],workflow:{}};
 const dates=['2026-11-29','2026-12-20','2027-02-01',null],l=timelineLayout(d,'2026-12-09',1100,1,dates),o=layoutTimelineOutcomes(l,dates);
 assert.equal(o.nodes[0].x,l.nodes[0].x);
 assert.ok(Math.abs((o.nodes[1].x-o.nodes[0].x)/l.scale-21)<1e-8);
 assert.equal(o.nodes[3].x,l.undatedX);
 assert.ok(o.nodes.every(n=>n.x+184<=l.axisWidth));
});
test('journey reduces only redundant recorded links and never creates artificial links',()=>{
 const edges=[{from:'a',to:'b'},{from:'b',to:'c'},{from:'a',to:'c'}];
 assert.deepEqual(conciseJourneyEdges(edges),edges.slice(0,2));
 assert.match(journeyCurve(0,0,100,40),/^M 0.0 0.0 .*100.0 40.0$/);
 assert.deepEqual(journeyCycles({campaign:{payload:{continuationV1:[]}}}),{cycles:[],unavailable:false});
 assert.equal(journeyCycles({campaign:{payload:{continuationV1:[{number:7}]}}}).unavailable,true);
});
