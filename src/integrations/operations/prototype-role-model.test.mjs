import test from 'node:test'
import assert from 'node:assert/strict'
import {ROLES,roleRoute,currentScope,clientScope,production,choosePerspective} from '../../features/prototype/role-model.ts'
const people=[{user_id:1,role:'TL',team:'SDR',display_name:'TL'},{user_id:2,role:'ATL',team:'SDR',display_name:'ATL'},{user_id:3,role:'SDR',team:'SDR',display_name:'SDR'},{user_id:4,role:'SDR',team:'SDR',display_name:'Other'},{user_id:5,role:'COE_TL',team:'COE',display_name:'COE TL'},{user_id:6,role:'COE_ATL',team:'COE',display_name:'COE ATL'},{user_id:7,role:'COE',team:'COE',display_name:'COE'},{user_id:8,role:'COE',team:'COE',display_name:'Unmapped'},{user_id:9,role:'PM',team:'APM',display_name:'PM'},{user_id:10,role:'APM',team:'APM',display_name:'APM'}]
const lines=[{user_id:2,manager_user_id:1,relation_scope:'ATL_TL'},{user_id:2,manager_user_id:1,relation_scope:'ORG_MANAGER'},{user_id:3,manager_user_id:2,relation_scope:'SDR_ATL'},{user_id:3,manager_user_id:2,relation_scope:'ORG_MANAGER'},{user_id:4,manager_user_id:2,relation_scope:'ORG_MANAGER'},{user_id:6,manager_user_id:5,relation_scope:'ORG_MANAGER'},{user_id:7,manager_user_id:6,relation_scope:'ORG_MANAGER'},{user_id:8,manager_user_id:1,relation_scope:'ORG_MANAGER'}]
test('all eight role routes resolve without consuming existing PM client-management routes',()=>{for(const r of ROLES)assert.equal(roleRoute('/prototype/'+r.path+'/'),r);assert.equal(roleRoute('/prototype/PM/ClientManagement'),undefined);assert.equal(roleRoute('/prototype/Client360/2001'),undefined)})
test('current team scope uses verified role-specific relationships, dedupes and excludes unmapped or cross-team employees',()=>{
 assert.deepEqual([...currentScope(ROLES[2],people,lines,1)].sort(),[1,2,3])
 assert.deepEqual([...currentScope(ROLES[1],people,lines,2)].sort(),[2,3])
 assert.deepEqual([...currentScope(ROLES[5],people,lines,5)].sort(),[5,6,7])
 assert.equal(currentScope(ROLES[0],people,lines,9).size,0)
 assert.equal(choosePerspective(people,ROLES[0],3,null),3)
 assert.equal(choosePerspective(people,ROLES[0],9,null),null)
 assert.equal(choosePerspective(people,ROLES[0],3,'all'),null)
 assert.equal(choosePerspective(people,ROLES[0],3,'9'),3)
 const assignments=[{client_id:2001,user_id:2,responsibility:'ATL'},{client_id:2002,user_id:7,responsibility:'COE'},{client_id:2003,user_id:10,responsibility:'APM'}]
 assert.deepEqual([...clientScope(ROLES[2],currentScope(ROLES[2],people,lines,1),assignments)],[2001])
 assert.deepEqual([...clientScope(ROLES[5],currentScope(ROLES[5],people,lines,5),assignments)],[2002])
 assert.deepEqual([...clientScope(ROLES[6],new Set([9]),assignments)],[])
})
test('SDR production distinguishes recorded and current-directory evidence, and booking dates from achievement dates',()=>{
 const row={response_id:1,client_id:2001,client_name:'Client',company:'Prospect',qbo:'Meeting',booked_date:'2026-11-30',achievement_date:'2026-12-01',eligible:1,approval:'Approved',approval_status:'APPROVED',sdr_user_id:3,sdr_evidence:'RECORDED'}
 const p=production([row,{...row,response_id:2,sdr_evidence:'CURRENT_DIRECTORY'},{...row,response_id:3,sdr_evidence:'CONFLICT'},{...row,response_id:4,eligible:0,approval:'Pending / unverified',approval_status:'PENDING'},{...row,response_id:5,qbo:'RFQ',booked_date:'2026-10-01'},{...row,response_id:6,sdr_user_id:4}],new Set([3]),'2026-11-01','2026-12-01')
 assert.equal(p.earned.length,3);assert.equal(p.recorded,2);assert.equal(p.directory,1);assert.equal(p.bookings.length,3);assert.equal(p.approved,2);assert.equal(p.pending,1);assert.equal(p.rfqs,1)
})
