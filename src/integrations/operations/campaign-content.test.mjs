import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {emptyBrief,emptyCall,emptyEmail,emptyEmailStep,legacyBrief,normalizeBrief,normalizeCall,normalizeEmail,normalizeEmailDrafts,emptyEmailDrafts,emailDraftsFromStored} from './campaign-content.ts';
import {contentRights} from './campaign-collaboration.ts';
const brief=()=>({...emptyBrief('2026-12'),type:'NEW',angle:'INDUSTRY',slot:1,objective:'Qualified opportunities',industries:['Power generation'],products:['Castings']});
test('structured brief preserves unknown targets and multiple targeting dimensions',()=>{
 const x=normalizeBrief({...brief(),industries:['Power generation',' Energy ','Power generation'],targetQbos:0,references:[{name:'Example OEM',purpose:'REFERENCE'}]});
 assert.deepEqual(x.industries,['Power generation','Energy']);
 assert.equal(x.targetCompanies,null);assert.equal(x.targetQbos,0);assert.equal(x.references[0].purpose,'REFERENCE');
 assert.throws(()=>normalizeBrief({...brief(),targetQbos:-1}));
 assert.throws(()=>normalizeBrief({...brief(),executionMonth:'2026-13'}));
 assert.throws(()=>normalizeBrief({...brief(),slot:3}));
 assert.throws(()=>normalizeBrief({...brief(),ownerUserId:1}));
});
test('retained and refined briefs require a predecessor and legacy facts remain unclassified',()=>{
 assert.throws(()=>normalizeBrief({...brief(),type:'REFINED'}));
 assert.equal(normalizeBrief({...brief(),type:'RETAINED',previousCampaignId:'2006-05-11-2026'}).type,'RETAINED');
 assert.throws(()=>normalizeBrief({...brief(),references:[{name:'OEM',purpose:'REFERENCE'},{name:'oem',purpose:'EXCLUSION'}]}));
 const old=legacyBrief({objective:'Original',industry:'Legacy market'},'2026-12-03');
 assert.equal(old.type,'');assert.equal(old.slot,null);assert.equal(old.objective,'Original');assert.deepEqual(old.industries,['Legacy market']);
});
test('playbook draft may be incomplete but publication requires opening value discovery and CTA',()=>{
 assert.deepEqual(normalizeCall(emptyCall(),false),emptyCall());
 assert.throws(()=>normalizeCall(emptyCall(),true));
 const x={...emptyCall(),opening:'Hello',valueProposition:'Precision work',discoveryQuestions:['Current process?'],callToAction:'Schedule meeting',objections:[{objection:'Existing supplier',response:'Would a second source help?'}]};
 assert.deepEqual(normalizeCall(x,true),x);
 assert.throws(()=>normalizeCall({...x,discoveryQuestions:[]},true));
 assert.throws(()=>normalizeCall({...x,objections:[{objection:'Test',response:''}]},true));
});
test('email sequence preserves step order and validates published content and personalization',()=>{
 assert.deepEqual(normalizeEmail(emptyEmail(),false),emptyEmail());
 const x={...emptyEmail(),name:'Introduction',emails:[{...emptyEmailStep(),subject:'Hello {{first_name}}',body:'Can we discuss sourcing at {{company_name}}?'},{...emptyEmailStep(),purpose:'FOLLOW_UP',dayOffset:3,thread:'REPLY',body:'Following up'}]};
 assert.deepEqual(normalizeEmail(x,true),x);
 assert.throws(()=>normalizeEmail({...x,emails:[{...x.emails[0],body:'{{password}}'}]},true));
 assert.throws(()=>normalizeEmail({...x,emails:[{...x.emails[0],body:'{{first_name'}]},true));
 assert.throws(()=>normalizeEmail({...x,emails:[{...x.emails[0],thread:'REPLY'}]},true));
 assert.throws(()=>normalizeEmail({...x,emails:[{...x.emails[0],dayOffset:5},x.emails[1]]},true));
 assert.throws(()=>normalizeEmail({...x,emails:[{...x.emails[0],subject:''}]},true));
});
test('content API and workspace preserve existing architecture and role-specific editing',()=>{
 const api=readFileSync(new URL('./campaign-api.ts',import.meta.url),'utf8');
 const ui=readFileSync(new URL('../../features/operations/campaign-content-forms.tsx',import.meta.url),'utf8');
 const launcher=readFileSync(new URL('../../features/operations/campaign-launcher.tsx',import.meta.url),'utf8');
 assert.match(api,/ownsResponsibility\(\{actorId:actor\.user_id/);
 assert.match(api,/t\.owner_user_id=\? AND u\.primary_role_code=\?/);
 assert.match(api,/respectsBriefScope\(/);
 assert.match(api,/reconcileContentSafely\(/);
 assert.match(ui,/verified campaign collaborator/);
 assert.match(api,/sharedCampaignTaskGuard\(/);
 assert.match(api,/r\.record_version=\?/);
 assert.match(api,/db\.batch\(statements\)/);
 assert.match(api,/status='PUBLISHED'/);
 assert.match(api,/CAMPAIGN_BRIEF_REVISED/);
 assert.match(api,/Campaign changed; refresh before editing/);
 assert.match(ui,/Save draft/);assert.match(ui,/Publish version/);assert.match(ui,/Copy into draft/);
 assert.match(launcher,/CampaignContentPanel/);assert.match(launcher,/BriefFields/);
 assert.doesNotMatch(ui,/type="file"/);
});

test('predecessors and content reuse request only compact, client-scoped choices on demand',()=>{
 const read=(path)=>readFileSync(new URL(path,import.meta.url),'utf8');
 const api=read('./campaign-api.ts'),ui=read('../../features/operations/campaign-content-forms.tsx'),launcher=read('../../features/operations/campaign-launcher.tsx'),client=read('../../features/operations/campaign-client.ts');
 assert.match(launcher,/createOnly\?Promise\.resolve\(\[\]\):getCampaigns\(\)/);
 assert.match(ui,/useCampaignChoices\(clientId,b\.type==='RETAINED'\|\|b\.type==='REFINED',excludeId\)/);
 assert.match(ui,/if\(!enabled\|\|!clientId\)return/);
 assert.match(ui,/useCampaignChoices\(campaign\.client_id,reuseOpen&&tab!=='BRIEF'&&!!editable&&!edit/);
 assert.match(ui,/controller\.abort\(\)/);
 assert.doesNotMatch(ui,/getCampaigns\(/);
 assert.match(client,/\/choices\?clientId=/);
 const route=api.slice(api.indexOf("if(path==='/api/ops-campaigns/choices'"),api.indexOf("if(path==='/api/ops-campaigns'&&request.method==='GET')"));
 assert.match(route,/readableClientIds\(db,actor\)\)\.includes\(clientId\)/);
 assert.match(route,/SELECT campaign_id,title FROM campaign_records WHERE client_id=\? AND record_type='CAMPAIGN'/);
 assert.match(route,/\.bind\(clientId\)/);
 assert.match(route,/LIMIT 201/);
 assert.doesNotMatch(route,/SELECT[^\n]*payload_json[^\n]*FROM|SELECT \*/);
 assert.match(route,/coalesce\(json_extract\(payload_json,'\$\.simulation'\),0\)=0/);
 assert.match(route,/status<>'ARCHIVED'/);
});

test('authoring rights follow the assigned checkpoint, not a portfolio role',()=>{
 assert.deepEqual(contentRights(new Set(['PLAN-01','CONTENT-01'])),{brief:true,objective:true,targeting:false,call:false,email:true});
 assert.deepEqual(contentRights(new Set(['PLAN-02','CONTENT-02'])),{brief:true,objective:false,targeting:true,call:true,email:false});
 assert.deepEqual(contentRights(new Set()),{brief:false,objective:false,targeting:false,call:false,email:false});
});

test('email drafts require only subject and body at submission and do not require schedule or sequence metadata',()=>{
 const empty=emptyEmailDrafts();assert.deepEqual(normalizeEmailDrafts(empty,false),empty);
 assert.throws(()=>normalizeEmailDrafts(empty,true));
 const good={drafts:[{type:'',subject:'Introduction',body:'Hello {{custom_name}}',instructions:''}]};
 assert.deepEqual(normalizeEmailDrafts(good,true),good);
 assert.throws(()=>normalizeEmailDrafts({drafts:[{...good.drafts[0],dayOffset:3}]},true));
 const old={...emptyEmail(),emails:[{...emptyEmailStep(),subject:'Legacy subject',body:'Legacy body',callToAction:'Call us',supportingMaterial:'Case study'}]};
 assert.equal(emailDraftsFromStored(old).drafts[0].subject,'Legacy subject');
 assert.match(emailDraftsFromStored(old).drafts[0].instructions,/Case study/);
});

import {campaignApiBoundary} from './campaign-api.ts';
import {getCampaignContent,saveCampaignContent} from '../../features/operations/campaign-client.ts';

test('asynchronous delegated errors produce a private structured JSON response',async t=>{
 const log=t.mock.method(console,'error',()=>{});
 const response=await campaignApiBoundary(async()=>{await Promise.resolve();throw Error('D1 timeout with private material')});
 assert.equal(response.status,503);
 assert.match(response.headers.get('Content-Type'),/application\/json/);
 assert.equal(response.headers.get('Cache-Control'),'private, no-store');
 const body=await response.json();assert.equal(body.ok,false);assert.equal(body.errorCode,'CAMPAIGN_UNAVAILABLE');assert.ok(body.reference);
 assert.equal(body.category,'TIMEOUT');
 assert.ok(!JSON.stringify(body).includes('private material'));
 assert.ok(!JSON.stringify(log.mock.calls[0].arguments).includes('private material'));
});
test('campaign reads retry one transient non-JSON response; writes never retry silently',async t=>{
 const id='2001-01-12-2026',data={ok:true,campaignId:id,expectedVersion:0,brief:emptyBrief('2026-12'),permissions:{brief:true,objective:true,targeting:true,call:true,email:true},scripts:[]};
 let calls=0,mode='read';
 t.mock.method(globalThis,'fetch',async()=>{
  calls++;
  if(mode==='read'&&calls===2)return Response.json(data);
  return new Response('<html>Temporary failure</html>',{status:503,headers:{'cf-ray':'fixture-ray'}});
 });
 assert.equal((await getCampaignContent(id)).campaignId,id);assert.equal(calls,2);
 calls=0;mode='write';
 await assert.rejects(saveCampaignContent(id,'BRIEF',0,data.brief,false,crypto.randomUUID(),'all'),/Save outcome not confirmed/);
 assert.equal(calls,1);
});
