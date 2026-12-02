/** Persistent monthly client QBO targets. The write caller must supply an
 * actor from the existing OTP-bound SDRTL authorization gate, never the browser.
 * Actual production uses the same qualifying achievement-date rules as Story. */
import type {SdrtlActor} from '../lynx-otp/sdrtl-management.ts'
type Row=Record<string,unknown>
const validMonth=(s:unknown):s is string=>typeof s==='string'&&/^20\d{2}-(0[1-9]|1[0-2])$/.test(s)
const fail=(error:string,status=400)=>({status,body:{ok:false,error}})
const ok=(body:Row)=>({status:200,body:{ok:true,...body}})
const active="c.operational_active=1 AND lower(trim(c.account_key))<>'test manufacturing'"
const qualifying="q.qbo IN ('Meeting','NDA','RFQ') AND lower(trim(coalesce(q.account,'')))<>'test manufacturing' AND lower(trim(coalesce(q.company_name,'')))<>'test' AND NOT (coalesce(q.refresh_run_id,'')='CHUCK_SLACK' AND coalesce(q.workflow_source_channel_id,'')='C0CGFMA9E4E') AND ((q.record_type='NonMeeting' AND q.qbo IN ('NDA','RFQ')) OR (q.record_type='Meeting' AND q.qbo='Meeting' AND q.is_approved=1))"
export async function readStoryTargets(db:D1Database,month:string,today:string){
 if(!validMonth(month))return fail('Invalid reporting month')
 const start=month+'-01',last=new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5,7)),0)).toISOString().slice(0,10),end=today<last?today:last
 try{
  const result=await db.prepare("SELECT c.client_id,coalesce(nullif(trim(c.display_name),''),c.account_key) client_name,t.target_qbos,coalesce(t.version,0) version,t.changed_at_utc,coalesce(p.actual,0) actual FROM client_registry c LEFT JOIN story_client_qbo_target_versions t ON t.client_id=c.client_id AND t.month=? AND t.version=(SELECT max(v.version) FROM story_client_qbo_target_versions v WHERE v.client_id=c.client_id AND v.month=t.month) LEFT JOIN (SELECT q.client_id,count(*) actual FROM qbo_records q WHERE "+qualifying+" AND q.achievement_date BETWEEN ? AND ? GROUP BY q.client_id) p ON p.client_id=c.client_id WHERE "+active+" ORDER BY lower(c.account_key)").bind(month,start,end).all<Row>()
  return ok({month,today,from:start,through:end<start?null:end,clients:result.results||[],basis:'qualifying achievement-date QBOs; canonical client IDs'})
 }catch{return fail('Client target source unavailable. No targets or totals have been inferred.',503)}
}
export async function saveStoryTarget(db:D1Database,actor:SdrtlActor,raw:unknown){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return fail('Invalid target update')
 const x=raw as Row,keys=['clientId','month','targetQbos','expectedVersion','reason']
 if(Object.keys(x).length!==keys.length||keys.some(k=>!Object.hasOwn(x,k)))return fail('Unexpected target fields')
 if(!Number.isSafeInteger(x.clientId)||Number(x.clientId)<1||!validMonth(x.month)||!Number.isSafeInteger(x.expectedVersion)||Number(x.expectedVersion)<0||Number(x.expectedVersion)>999999||!(x.targetQbos===null||typeof x.targetQbos==='number'&&Number.isSafeInteger(x.targetQbos)&&x.targetQbos>=0&&x.targetQbos<=1000)||typeof x.reason!=='string'||x.reason.trim()!==x.reason||x.reason.length<1||x.reason.length>300)return fail('Invalid target, month, version or change reason')
 const clientId=Number(x.clientId),month=x.month,version=Number(x.expectedVersion),target=x.targetQbos as number|null
 try{
  const client=await db.prepare('SELECT c.client_id FROM client_registry c WHERE c.client_id=? AND '+active).bind(clientId).first<Row>()
  if(!client)return fail('Active client not found',404)
  const r=await db.prepare("INSERT INTO story_client_qbo_target_versions(client_id,month,version,target_qbos,changed_by_user_id,changed_at_utc,reason) SELECT ?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM client_registry c WHERE c.client_id=? AND "+active+") AND coalesce((SELECT max(version) FROM story_client_qbo_target_versions WHERE client_id=? AND month=?),0)=?").bind(clientId,month,version+1,target,actor.userId,new Date().toISOString(),x.reason,clientId,clientId,month,version).run()
  if(r.meta.changes!==1)return fail('Target changed. Refresh before trying again.',409)
  return ok({saved:true,clientId,month,targetQbos:target,version:version+1})
 }catch{return fail('Target update unavailable. Reload to confirm the latest version.',503)}
}
