import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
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
 assert.match(src,/preview!==null&&!await currentLynxPreviewOwner/)
 assert.match(src,/preview===null&&selected!==null/)
 assert.match(src,/s\.token_hash=\? AND s\.revoked_ms IS NULL/)
 assert.match(src,/if\(request\.method!=='GET'\)/)
 const ui=readFileSync(new URL('../../features/prototype/story-sdr-management.tsx',import.meta.url),'utf8')
 assert.match(ui,/canPlan&&!d\.preview/)
 assert.match(ui,/nativeMeeting&&!previewRole/)
 assert.match(ui,/Super Admin preview · read only/)
})
