import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gridEdit,mayEditGrid,mayManageGrid,clientMapping} from '../../features/prototype/story-sdr-grid-model.ts'
import {managementScope} from '../../features/prototype/story-sdr-management-model.ts'
const people=[{user_id:1,display_name:'TL A',role:'TL'},{user_id:2,display_name:'TL B',role:'TL'},{user_id:3,display_name:'ATL A',role:'ATL'},{user_id:4,display_name:'ATL B',role:'ATL'},{user_id:5,display_name:'SDR A',role:'SDR'},{user_id:6,display_name:'SDR B',role:'SDR'},{user_id:7,display_name:'SDR conflict',role:'SDR'}]
const line=(user_id,manager_user_id,relation_scope)=>({user_id,manager_user_id,relation_scope})
const lines=[line(3,1,'ATL_TL'),line(4,2,'ATL_TL'),line(5,3,'SDR_ATL'),line(5,3,'SDR_ATL'),line(6,4,'SDR_ATL'),line(7,3,'SDR_ATL'),line(7,4,'SDR_ATL')]
test('management scope includes only uniquely verified active reporting lines',()=>{
 assert.deepEqual(managementScope(people,lines,'TL',1),{atls:[3],sdrs:[5],ids:[1,3,5],sdrAtl:{5:3}})
 assert.deepEqual(managementScope(people,lines,'ATL',4),{atls:[4],sdrs:[6],ids:[4,6],sdrAtl:{6:4}})
 assert.equal(managementScope(people,lines,'TL',3),null)
 assert.equal(managementScope(people,lines,'ATL',999),null)
 assert.deepEqual(managementScope(people,[...lines,line(3,2,'ATL_TL')],'TL',1)?.sdrs,[])
})
test('preview is separately server-gated and cannot become a business actor',()=>{
 const src=readFileSync(new URL('./prototype.ts',import.meta.url),'utf8')
 assert.match(src,/preview!==null&&!await currentLynxSuperAdmin/)
 assert.match(src,/preview===null&&selected!==null/)
 assert.match(src,/s\.token_hash=\? AND s\.revoked_ms IS NULL/)
 assert.match(src,/if\(request\.method!=='GET'\)/)
 const ui=readFileSync(new URL('../../features/prototype/story-sdr-management.tsx',import.meta.url),'utf8')
 assert.match(ui,/mayEditGrid\(d,spec,canPlan,canOrg\)/)
 assert.match(ui,/!d\|\|previewRole&&!ownerLive\|\|loading/)
 assert.match(ui,/nativeMeeting&&\(!previewRole\|\|ownerLive&&d\?\.owner_management===true\)/)
 assert.match(ui,/Super Admin preview · read only/)
})

const ctx={
 role:'TL',preview:false,root:people[0],people:[people[0],people[2],people[3],people[4]],scope:{atls:[3,4],sdrs:[5],ids:[1,3,4,5],sdrAtl:{5:3}},
 assignments:[{client_id:10,user_id:3,responsibility:'ATL',display_name:'ATL A'}],
 staff_plans:[{user_id:5,account_capacity:2,risk_level:null,plan_version:4,joining_date:'2026-01-01',manager_notes:'note'}],
 client_plans:[{client_id:10,priority:'HIGH',outreach_mode:'CALLS_AND_EMAIL',risk_level:null,plan_version:3}],
 targets:[{client_id:10,target_qbos:null,actual:4,version:0}],target_month:'2026-12',
 controls:{people:[{user_id:1,member_id:'TL1',role:'TL',manager_member_id:null,updated_at:'v1'},{user_id:3,member_id:'ATL3',role:'ATL',manager_member_id:'TL1',updated_at:'v2'},{user_id:4,member_id:'ATL4',role:'ATL',manager_member_id:'TL1',updated_at:'v3'},{user_id:5,member_id:'SDR5',role:'SDR',manager_member_id:'ATL3',updated_at:'v4'}],accounts:[{client_id:10,account_key:'client-a',atl_member_id:'ATL3',sdr_member_id:null,updated_at:'v5',canonical_conflict:0}]}
}
test('management grid edits retain canonical identity, row version and authorization',()=>{
 const capacity=gridEdit(ctx,'sdr',5,'capacity')
 assert.deepEqual(capacity.request('4').body,{kind:'sdr',subjectId:5,column:'account_capacity',value:4,expectedVersion:4})
 assert.throws(()=>capacity.request('101'))
 assert.throws(()=>capacity.request('1.5'))
 assert.equal(mayEditGrid(ctx,capacity,true,false),true)
 assert.equal(mayEditGrid({...ctx,preview:true},capacity,true,true),false)
 assert.equal(mayEditGrid({...ctx,role:'ATL'},capacity,true,true),false)
 assert.equal(gridEdit({...ctx,controls:null},'sdr',5,'capacity'),null)
 assert.equal(gridEdit(ctx,'sdr',5,'total'),null)
 const target=gridEdit(ctx,'client',10,'target')
 assert.deepEqual(target.request('12').body,{clientId:10,month:'2026-12',targetQbos:12,expectedVersion:0,reason:'SDR TL Story inline monthly target update'})
 assert.equal(target.request('').body.targetQbos,null)
 assert.throws(()=>target.request('1001'))
 assert.equal(gridEdit(ctx,'sdr',5,'joining').request('2026-02-01').body.expectedValue,'2026-01-01')
})
test('organization cells use signed preview and refuse ambiguous or contradictory mappings',()=>{
 assert.equal(clientMapping(ctx,10).aligned,true)
 const sdr=gridEdit(ctx,'client',10,'sdr_owner')
 assert.deepEqual(sdr.options,[{value:'',label:'Unassigned'},{value:'SDR5',label:'SDR A'}])
 assert.equal(sdr.request('SDR5').org,true)
 assert.equal(sdr.request('SDR5').body.expectedUpdatedAt,'v5')
 assert.deepEqual(sdr.request('SDR5').body.patch,{sdr_member_id:'SDR5'})
 assert.equal(mayEditGrid(ctx,sdr,true,false),false)
 assert.equal(mayEditGrid({...ctx,preview:true},sdr,true,true),false)
 const conflict={...ctx,controls:{...ctx.controls,accounts:[{...ctx.controls.accounts[0],canonical_conflict:1}]}}
 assert.equal(gridEdit(conflict,'client',10,'atl'),null)
 const mismatch={...ctx,controls:{...ctx.controls,accounts:[{...ctx.controls.accounts[0],atl_member_id:'ATL4'}]}}
 assert.equal(gridEdit(mismatch,'client',10,'sdr_owner'),null)
 const duplicate={...ctx,controls:{...ctx.controls,accounts:[...ctx.controls.accounts,...ctx.controls.accounts]}}
 assert.equal(gridEdit(duplicate,'client',10,'atl'),null)
 assert.deepEqual(gridEdit(ctx,'sdr',5,'role').request('promote').body.patch,{role:'ATL',manager_member_id:'TL1'})
 assert.deepEqual(gridEdit(ctx,'atl',3,'role').request('demote:ATL4').body.patch,{role:'SDR',manager_member_id:'ATL4'})
 assert.throws(()=>gridEdit(ctx,'atl',3,'role').request('demote:ATL3'))
})
test('inline organization writes use the existing signed preview and apply endpoints',()=>{
 const ui=readFileSync(new URL('../../features/prototype/story-sdr-grid-edit.tsx',import.meta.url),'utf8')
 assert.match(ui,/preview\.canApply!==true/)
 assert.match(ui,/window\.confirm/)
 assert.match(ui,/sdrtl\/org\/apply/)
 assert.match(ui,/confirmation:'APPLY'/)
 const src=readFileSync(new URL('./prototype.ts',import.meta.url),'utf8')
 assert.match(src,/controlRead=role==='TL'&&\(preview!==null\|\|delegated\)/)
 assert.match(src,/authorizeSdrtl\(db,actor\.public_id,actor\.slack_member_id/)
 assert.match(src,/departmentAccounts=controlRead&&people\.filter/)
})

test('admin management unlocks only the TL view with verified full grant and existing action-specific capabilities',()=>{
 const spec=gridEdit(ctx,'sdr',5,'capacity'),org=gridEdit(ctx,'client',10,'atl')
 assert.equal(mayManageGrid({...ctx,preview:true}),false)
 assert.equal(mayEditGrid({...ctx,preview:true},spec,true,true),false)
 const owner={...ctx,preview:true,owner_management:true}
 assert.equal(mayManageGrid(owner),true)
 assert.equal(mayEditGrid(owner,spec,true,false),true)
 assert.equal(mayEditGrid(owner,spec,false,true),false)
 assert.equal(mayEditGrid(owner,org,true,false),false)
 assert.equal(mayEditGrid(owner,org,true,true),true)
 assert.equal(mayManageGrid({...owner,role:'ATL'}),false)
 assert.equal(mayManageGrid({...owner,controls:null}),false)
 const source=readFileSync(new URL('./prototype.ts',import.meta.url),'utf8')
 assert.match(source,/ownerMode!==null&&\(ownerMode!=='1'\|\|preview!=='TL'\)/)
 assert.match(source,/preview!==null&&!await currentLynxSuperAdmin/)
 assert.match(source,/owner_management:ownerManagement/)
 const ui=readFileSync(new URL('../../features/prototype/story-sdr-management.tsx',import.meta.url),'utf8')
 assert.match(ui,/b\.owner_management===true\)!==ownerLive/)
 assert.match(ui,/SDR TL — live management/)
 assert.match(ui,/SDR TL — read-only preview/)
 assert.match(ui,/under your own Super Admin identity/)
 const gateway=readFileSync(new URL('../lynx-otp/gateway.ts',import.meta.url),'utf8')
 assert.match(gateway,/const ownerOrgRoute=\[/)
 assert.match(gateway,/await grantedFullAdmin\(db,visitor\.row\.public_id/)
 assert.match(gateway,/if\(!ownerOrgRoute\)return reply/)
})
