import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {emptyBrief,emptyCall,emptyEmail,emptyEmailStep,legacyBrief,normalizeBrief,normalizeCall,normalizeEmail,normalizeEmailDrafts,emptyEmailDrafts,emailDraftsFromStored,contentAuthorPermissions} from './campaign-content.ts';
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
 assert.match(api,/actor\.role==='atl'&&\(await db\.prepare/);
 assert.match(api,/a\.responsibility='ATL' AND a\.effective_to_utc IS NULL AND u\.primary_role_code='ATL'/);
 assert.match(api,/ownerId:root\.owner_user_id/);
 assert.match(api,/eligibleCreator:campaignCreatorRoles\.has\(actor\.role\)/);
 assert.doesNotMatch(api.slice(api.indexOf('async function contentPermissions'),api.indexOf('type ContentPermission=')),/responsibility='PM'|direct\('PM'/);
 assert.match(ui,/Campaign Creator · Email Drafts/);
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

test('creator owns brief and email independent of direct PM mapping; calling remains independently assigned',()=>{
 const base={activeClient:true,closed:false,role:'pm',actorId:1005,ownerId:1005,eligibleCreator:true,uniqueAssignedAtl:false};
 assert.deepEqual(contentAuthorPermissions(base),{brief:true,email:true,call:false});
 assert.deepEqual(contentAuthorPermissions({...base,role:'tl'}),{brief:true,email:true,call:false});
 assert.deepEqual(contentAuthorPermissions({...base,actorId:1006}),{brief:false,email:false,call:false});
 assert.deepEqual(contentAuthorPermissions({...base,role:'atl',actorId:1007,uniqueAssignedAtl:true}),{brief:false,email:false,call:true});
 assert.deepEqual(contentAuthorPermissions({...base,role:'atl',actorId:1007}),{brief:false,email:false,call:false});
 assert.deepEqual(contentAuthorPermissions({...base,role:'atl',uniqueAssignedAtl:true}),{brief:true,email:true,call:true});
 assert.deepEqual(contentAuthorPermissions({...base,role:'coe',eligibleCreator:false}),{brief:false,email:false,call:false});
 assert.deepEqual(contentAuthorPermissions({...base,role:'super_admin',actorId:1}),{brief:true,email:true,call:true});
 assert.deepEqual(contentAuthorPermissions({...base,closed:true}),{brief:false,email:false,call:false});
 assert.deepEqual(contentAuthorPermissions({...base,activeClient:false}),{brief:false,email:false,call:false});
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
