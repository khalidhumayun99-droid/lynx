import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {atlQboScopeSql,validAtlQboPatch} from '../lynx-otp/atl-qbo-scope.ts'
const db=new DatabaseSync(':memory:')
db.exec("CREATE TABLE user_registry(user_id INTEGER,slack_member_id TEXT,operational_active INTEGER,primary_role_code TEXT,operational_team TEXT);CREATE TABLE org_people(member_id TEXT,active INTEGER,role TEXT,team TEXT);CREATE TABLE user_reporting_lines(user_id INTEGER,manager_user_id INTEGER,relation_scope TEXT,effective_to_utc TEXT,evidence_status TEXT);CREATE TABLE v_canonical_qbo_evidence(response_id INTEGER,sdr_evidence TEXT,historically_recorded_sdr_user_id INTEGER,current_email_candidate_user_id INTEGER);CREATE TABLE sdr_reporting_mapping(sdr_member_id TEXT,atl_member_id TEXT,active INTEGER,sdr_email TEXT);CREATE TABLE qbo_records(id INTEGER PRIMARY KEY,record_type TEXT,qbo TEXT,account TEXT,company_name TEXT,email TEXT,refresh_run_id TEXT,workflow_source_channel_id TEXT,workflow_sdr_member_id TEXT,workflow_atl_member_id TEXT)")
db.exec("INSERT INTO user_registry VALUES(1,'U0000000001',1,'ATL','SDR'),(2,'U0000000002',1,'ATL','SDR'),(3,'U0000000003',1,'SDR','SDR'),(4,'U0000000004',1,'SDR','SDR'); INSERT INTO org_people SELECT slack_member_id,1,primary_role_code,operational_team FROM user_registry; INSERT INTO user_reporting_lines VALUES(3,1,'SDR_ATL',NULL,'VERIFIED_EFFECTIVE_DATE'),(4,2,'SDR_ATL',NULL,'VERIFIED_EFFECTIVE_DATE');INSERT INTO sdr_reporting_mapping VALUES('U0000000003','U0000000001',1,'sdr@corp.example');INSERT INTO qbo_records VALUES(10,'Meeting','Meeting','Client A','Company A','sdr@corp.example','CHUCK_SLACK','C0000000001','U0000000003','U0000000001'),(11,'Meeting','Meeting','Client B','Company B','other@corp.example','CHUCK_SLACK','C0000000001','U0000000004','U0000000002'),(12,'Meeting','Meeting','Client A','Legacy Co','sdr@corp.example','QFR',NULL,NULL,NULL),(13,'Meeting','Meeting','Client A','Wrong historic ATL','sdr@corp.example','CHUCK_SLACK','C0000000001','U0000000003','U0000000002'),(14,'Meeting','Meeting','Client A','Test','sdr@corp.example','CHUCK_SLACK','C0000000009','U0000000003','U0000000001');INSERT INTO v_canonical_qbo_evidence VALUES(10,'CURRENT_EMAIL_CANDIDATE_ONLY',NULL,3),(11,'CURRENT_EMAIL_CANDIDATE_ONLY',NULL,4),(12,'CURRENT_EMAIL_CANDIDATE_ONLY',NULL,3),(13,'CURRENT_EMAIL_CANDIDATE_ONLY',NULL,3),(14,'CURRENT_EMAIL_CANDIDATE_ONLY',NULL,3)")
const own=(id,actor='U0000000001')=>!!db.prepare('SELECT id FROM qbo_records WHERE id=? AND '+atlQboScopeSql()).get(id,actor,'C0000000009','C0000000009')
test('scope SQL accepts own current verified cluster and refuses cross-cluster, historical conflicts and pilot records',()=>{
 assert.equal(own(10),true);assert.equal(own(11),false);assert.equal(own(11,'U0000000002'),true)
 assert.equal(own(12),true);assert.equal(own(13),false);assert.equal(own(14),false)
 db.exec("INSERT INTO user_reporting_lines VALUES(3,2,'SDR_ATL',NULL,'CONFLICT_REVIEW')")
 assert.equal(own(10),false);assert.equal(own(12),false)
 db.exec("DELETE FROM user_reporting_lines WHERE evidence_status='CONFLICT_REVIEW';UPDATE org_people SET active=0 WHERE member_id='U0000000001'")
 assert.equal(own(10),false)
 db.exec("UPDATE org_people SET active=1 WHERE member_id='U0000000001'")
 assert.equal(own(10),true)
 db.exec("UPDATE v_canonical_qbo_evidence SET historically_recorded_sdr_user_id=4 WHERE response_id=10")
 assert.equal(own(10),false)
 db.exec("UPDATE v_canonical_qbo_evidence SET historically_recorded_sdr_user_id=NULL WHERE response_id=10")
})
test('ATL content allowlist excludes ownership, approval, schedule, rating and raw recording identity',()=>{
 assert.equal(validAtlQboPatch({call_summary:'Corrected notes',phone_number:'1234'}),true)
 for(const k of ['id','email','account','approved','is_approved','qbo','achievement_date','booked_date','actual_date','meeting_time','sdr_rating','tl_rating','call_recording','call_recording_file_id','workflow_delivery_json','invite_accepted'])assert.equal(validAtlQboPatch({[k]:'new'}),false,k)
 assert.equal(validAtlQboPatch({call_summary:'x'.repeat(4001)}),false)
 assert.equal(validAtlQboPatch({}),false)
})
test('route uses session-bound intent, scoped transaction and separate private recording bridge',()=>{
 const src=readFileSync(new URL('../lynx-otp/atl-qbo-delegated.ts',import.meta.url),'utf8')
 assert.match(src,/readQboIntent\(secret,context/)
 assert.match(src,/applyQboEdit\(db,[\s\S]*testChannel:/)
 assert.match(src,/approved prospect identity changes/i)
 const writer=readFileSync(new URL('../lynx-otp/qbo-record-write.ts',import.meta.url),'utf8')
 assert.match(writer,/atlScope\?' AND '\+atlQboScopeSql\(\)/)
 assert.match(writer,/ATL_CONTENT_SYNC/)
 const gateway=readFileSync(new URL('../lynx-otp/gateway.ts',import.meta.url),'utf8')
 assert.match(gateway,/found\.row\.role!=='atl'/)
 assert.match(gateway,/atlOwnsQbo\(db,String\(input\.id/)
})
