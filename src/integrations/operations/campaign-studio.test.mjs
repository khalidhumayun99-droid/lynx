import test from 'node:test';
import assert from 'node:assert/strict';
import {studioSummary,studioFilterRows,studioEdges,studioDate,studioActivity} from '../../features/operations/campaign-studio-model.ts';
const today='2026-12-07';
const task=(id,code,patch={})=>({record_id:id,title:id,status:'PENDING',owner_user_id:7,owner_name:'Example owner',due_date:'2026-12-06',payload:{taskCode:code,stage:'Planning'},...patch});
const gate=(missing=[],dependencies=[],extra={})=>({missing,dependencies,requirements:[],validated:false,historicalGap:false,...extra});
const fixture=()=>({campaign:{status:'DRAFT',payload:{}},tasks:[task('done','PLAN-01',{status:'COMPLETED'}),task('waiting','PLAN-02',{owner_user_id:null,owner_name:null}),task('ready','CONTENT-01',{due_date:'2026-12-08'}),task('blocked','CONTENT-02',{status:'BLOCKED'}),task('review','REVIEW-01',{due_date:null})],workflow:{done:gate([],[],{validated:false,historicalGap:true}),waiting:gate(['Record industry'],['PLAN-01']),ready:gate([],['PLAN-01']),blocked:gate(['Approve content'],['PLAN-02']),review:gate(['Actual launch required'],['LAUNCH-01'])},notes:[],events:[]});
test('separates recorded completion, late tasks, assignments, explicit blocks and prerequisite gaps',()=>{
 const d=fixture(),s=studioSummary(d,today);
 assert.deepEqual(s.completed.map(t=>t.record_id),['done']);
 assert.deepEqual(s.late.map(t=>t.record_id),['waiting','blocked']);
 assert.deepEqual(s.unassigned.map(t=>t.record_id),['waiting']);
 assert.deepEqual(s.blocked.map(t=>t.record_id),['blocked']);
 assert.deepEqual(s.waiting.map(t=>t.record_id),['waiting','blocked','review']);
 assert.equal(s.gaps.length,1);assert.equal(s.next.record_id,'ready');assert.equal(s.actualLaunch,null);
 assert.equal(studioSummary({...d,workflow:null},today).next,null);
 assert.equal(studioSummary({...d,campaign:{status:'CLOSED',payload:{}}},today).next,null);
 assert.equal(studioSummary({...d,campaign:{status:'LIVE',payload:{actualLaunchDate:'2026-12-01'}}},today).actualLaunch,'2026-12-01');
 assert.equal(studioDate('2026-02-30'),null);
});
test('task views share canonical filters, and dependency connections never infer ambiguous or hidden source tasks',()=>{
 const d=fixture();
 assert.deepEqual(studioFilterRows(d,today,'','Unassigned','all').map(t=>t.record_id),['waiting']);
 assert.deepEqual(studioFilterRows(d,today,'content-01','all','all').map(t=>t.record_id),['ready']);
 assert.deepEqual(studioFilterRows(d,today,'','all','overdue').map(t=>t.record_id),['waiting','blocked']);
 assert.deepEqual(studioEdges(d,d.tasks),[{from:'done',to:'waiting'},{from:'done',to:'ready'},{from:'waiting',to:'blocked'}]);
 assert.deepEqual(studioEdges(d,d.tasks.filter(t=>t.record_id!=='done')),[{from:'waiting',to:'blocked'}]);
 const ambiguous={...d,tasks:[...d.tasks,task('duplicate','PLAN-01')]};
 assert.deepEqual(studioEdges(ambiguous,d.tasks),[{from:'waiting',to:'blocked'}]);
 assert.deepEqual(studioEdges({...d,workflow:null},d.tasks),[]);
});
test('activity orders recorded events and notes without changing source arrays',()=>{
 const d=fixture();d.notes=[{record_id:'n',created_at_utc:'2026-12-02T00:00:00Z'}];d.events=[{record_id:'e',created_at_utc:'2026-12-03T00:00:00Z'}];
 assert.deepEqual(studioActivity(d).map(r=>r.record_id),['e','n']);assert.equal(d.notes.length,1);
});
