import test from 'node:test';
import assert from 'node:assert/strict';
import {collaborativeGroups,COLLABORATIVE_GROUPS,additionalCheckpoints} from './campaign-task-groups.ts';
const all=COLLABORATIVE_GROUPS.flatMap(g=>g.responsibilities.map(([code])=>({record_id:code,payload:{taskCode:code},status:'PENDING'})));
test('five groups preserve exactly ten distinct checkpoints',()=>{
 assert.equal(new Set(all.map(t=>t.record_id)).size,10);
 const groups=collaborativeGroups({tasks:all});
 assert.equal(groups.length,5);assert.equal(groups.flatMap(g=>g.responsibilities.flatMap(r=>r.rows)).length,10);
 assert.equal(groups.filter(g=>g.recordedComplete).length,0);
 assert.deepEqual(additionalCheckpoints(all),[]);
});
test('parent complete only when both independent checkpoints are recorded and validated',()=>{
 const tasks=all.map(t=>({...t,status:t.record_id.startsWith('CONTENT-')?'COMPLETED':'PENDING'}));
 const workflow={'CONTENT-01':{validated:true},'CONTENT-02':{validated:false}};
 const group=collaborativeGroups({tasks,workflow})[2];
 assert.equal(group.recordedComplete,true);assert.equal(group.validatedComplete,false);
 workflow['CONTENT-02'].validated=true;
 assert.equal(collaborativeGroups({tasks,workflow})[2].validatedComplete,true);
});
test('missing and duplicate checkpoints cannot create a false group completion',()=>{
 const tasks=all.filter(t=>t.record_id!=='PLAN-02').map(t=>({...t,status:'COMPLETED'}));
 assert.equal(collaborativeGroups({tasks})[0].ambiguous,true);
 assert.equal(collaborativeGroups({tasks:[...tasks,tasks[0]]})[0].recordedComplete,false);
 assert.equal(additionalCheckpoints([...tasks,{record_id:'extra',payload:{taskCode:'CUSTOM'}}]).length,1);
});
