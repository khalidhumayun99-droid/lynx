import test from 'node:test'
import assert from 'node:assert/strict'
import {previewAdminChange,applyAdminChange,readTicket} from './admin-control-plan.ts'
const SECRET='a'.repeat(48)
const NOW=Date.parse('2026-11-13T16:00:00Z')
const CTX={publicId:'emp_123',slackMemberId:'U012345678A',sessionHash:'h'.repeat(64)}
function mock(){
 const sql=[]
 const rows={
  atl:{member_id:'U012345678B',name:'Example ATL',email:'atl@example.test'},
  account:{account:'Client B',atl_member_id:'U012345678C',atl_name:'Previous ATL',active:1,updated_at:'2026-11-12T08:00:00Z'},
  sdr:{sdr_member_id:'U012345678D',sdr_name:'Example SDR',sdr_email:'sdr@example.test',atl_member_id:'U012345678C',atl_name:'Previous ATL',active:1,updated_at:'2026-11-12T08:00:00Z'},
  person:{member_id:'U012345678D',role:'SDR',active:1,manager_member_id:'U012345678C'}
 }
 const db={prepare(q){
  sql.push(q)
  return {bind(...args){return {async first(){
   if(q.includes("FROM org_people WHERE member_id=? AND role='ATL'"))return args[0]===rows.atl.member_id?rows.atl:null
   if(q.includes('lower(account)=lower(?)'))return null
   if(q.includes('FROM account_team_mapping WHERE account='))return args[0]===rows.account.account?rows.account:null
   if(q.includes('FROM sdr_reporting_mapping WHERE sdr_member_id='))return args[0]===rows.sdr.sdr_member_id?rows.sdr:null
   if(q.includes("FROM org_people WHERE member_id=? AND role='SDR'"))return args[0]===rows.person.member_id?rows.person:null
   if(q.includes('FROM lynx_admin_write_grants'))return null
   throw Error('unexpected SQL '+q)
  }}}}}
 }}
 return {db,sql,rows}
}
test('preview existing account shows actual before/after, produces signed ticket, no writes',async()=>{
 const {db,sql}=mock()
 const req={action:'account.assign',key:'Client B',patch:{atlMemberId:'U012345678B'},
  reason:'Approved client team review',expectedUpdatedAt:'2026-11-12T08:00:00Z'}
 const r=await previewAdminChange(db,req,CTX,SECRET,NOW)
 assert.equal(r.status,200)
 assert.equal(r.body.preview.before.atl_name,'Previous ATL')
 assert.equal(r.body.preview.after.atl_name,'Example ATL')
 assert.match(r.body.ticket,/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/)
 assert(sql.every(s=>s.startsWith('SELECT ')))
})
test('create account validates unique name and owner without database mutation',async()=>{
 const {db,sql}=mock()
 const r=await previewAdminChange(db,{action:'account.create',key:'New Account',
  patch:{atlMemberId:'U012345678B'},reason:'Approved new campaign creation'},CTX,SECRET,NOW)
 assert.equal(r.status,200)
 assert.equal(r.body.preview.before,null)
 assert.equal(r.body.preview.after.account,'New Account')
 assert(sql.every(s=>s.startsWith('SELECT ')))
})
test('SDR transfer rejects mismatched directory and reporting assignment',async()=>{
 const {db,rows}=mock()
 rows.person.manager_member_id='U012345678Z'
 const r=await previewAdminChange(db,{action:'sdr.assign',key:'U012345678D',
  patch:{atlMemberId:'U012345678B'},reason:'Approved team reassignment',
  expectedUpdatedAt:'2026-11-12T08:00:00Z'},CTX,SECRET,NOW)
 assert.equal(r.status,409)
})
test('stale record version, unknown ATL, invalid reason and injected patches rejected',async()=>{
 const {db}=mock()
 const base={action:'account.assign',key:'Client B',
  patch:{atlMemberId:'U012345678B'},reason:'Approved client team review',
  expectedUpdatedAt:'2026-11-12T08:00:00Z'}
 for(const bad of [
  {...base,expectedUpdatedAt:'2026-11-10T08:00:00Z'},
  {...base,patch:{atlMemberId:'U012345678Z'}},
  {...base,reason:'short'},
  {...base,patch:{atlMemberId:'U012345678B',rawSql:'DELETE FROM clients'}}
 ]){
  const r=await previewAdminChange(db,bad,CTX,SECRET,NOW)
  assert(r.status>=400)
 }
})
test('all commit attempts stay disabled even with a signed ticket',async()=>{
 const {db,sql}=mock()
 const req={action:'account.assign',key:'Client B',patch:{atlMemberId:'U012345678B'},
  reason:'Approved client team review',expectedUpdatedAt:'2026-11-12T08:00:00Z'}
 const p=await previewAdminChange(db,req,CTX,SECRET,NOW)
 assert.equal(p.status,200)
 const r=await applyAdminChange(db,{ticket:p.body.ticket,confirmation:'APPLY'},CTX,SECRET,NOW)
 assert.equal(r.status,503)
 assert.equal(r.body.ok,false)
 assert(sql.every(s=>s.startsWith('SELECT ')))
})

test('preview intent is signed and bound to the session, employee and three-minute deadline',async()=>{
 const {db}=mock()
 const req={action:'account.assign',key:'Client B',patch:{atlMemberId:'U012345678B'},
  reason:'Approved client team review',expectedUpdatedAt:'2026-11-12T08:00:00Z'}
 const res=await previewAdminChange(db,req,CTX,SECRET,NOW)
 const ticket=res.body.ticket
 assert.deepEqual(await readTicket(ticket,CTX,SECRET,NOW+1000),req)
 assert.equal(await readTicket(ticket,{...CTX,publicId:'different'},SECRET,NOW+1000),null)
 assert.equal(await readTicket(ticket,{...CTX,sessionHash:'changed'},SECRET,NOW+1000),null)
 assert.equal(await readTicket(ticket,CTX,SECRET,NOW+181000),null)
 assert.equal(await readTicket(ticket.slice(0,-2)+'aa',CTX,SECRET,NOW+1000),null)
})
