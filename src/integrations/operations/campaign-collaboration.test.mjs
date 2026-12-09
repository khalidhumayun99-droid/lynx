import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyBrief} from './campaign-content.ts';
import {ownsResponsibility,contentRights,resolveBriefScope,respectsBriefScope,checkpointCodes} from './campaign-collaboration.ts';
test('portfolio read access cannot confer write access to another employee',()=>{
 assert.equal(ownsResponsibility({actorId:1,role:'pm',ownerId:2,responsibility:'OWNER'}),false);
 assert.equal(ownsResponsibility({actorId:1,role:'atl',ownerId:1,responsibility:'ATL'}),true);
 assert.equal(ownsResponsibility({actorId:1,role:'pm',ownerId:1,responsibility:'ATL'}),false);
 assert.equal(ownsResponsibility({actorId:1,role:'coe',ownerId:1,responsibility:'COE'}),true);
 assert.equal(ownsResponsibility({actorId:1,role:'super_admin',ownerId:1,responsibility:'OWNER'}),false);
});
test('objective and targeting are separate authoring responsibilities',()=>{
 const pm=contentRights(new Set(['PLAN-01','CONTENT-01'])),atl=contentRights(new Set(['PLAN-02','CONTENT-02']));
 assert.deepEqual(pm,{brief:true,objective:true,targeting:false,call:false,email:true});
 assert.deepEqual(atl,{brief:true,objective:false,targeting:true,call:true,email:false});
 assert.equal(resolveBriefScope(pm,'targeting'),null);
 assert.equal(resolveBriefScope(atl,undefined),'targeting');
 const b=emptyBrief('2026-12'),x={...b,objective:'Reach OEMs'},y={...b,products:['Aluminum casting']};
 assert.equal(respectsBriefScope(b,x,'objective'),true);
 assert.equal(respectsBriefScope(b,x,'targeting'),false);
 assert.equal(respectsBriefScope(b,y,'targeting'),true);
 assert.equal(respectsBriefScope(b,y,'objective'),false);
 assert.deepEqual(checkpointCodes('CALL_PLAYBOOK',null,false),[]);
 assert.deepEqual(checkpointCodes('CALL_PLAYBOOK',null,true),['CONTENT-02']);
 assert.deepEqual(checkpointCodes('BRIEF','targeting',false),['PLAN-02']);
});
