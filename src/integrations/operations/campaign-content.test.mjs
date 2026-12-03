import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {emptyBrief,emptyCall,emptyEmail,emptyEmailStep,legacyBrief,normalizeBrief,normalizeCall,normalizeEmail} from './campaign-content.ts';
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
 assert.match(api,/actor\.role==='atl'&&\(await direct\('ATL','ATL'\)\)/);
 assert.match(api,/actor\.role==='pm'&&\(await direct\('PM','PM'\)\)/);
 assert.match(api,/r\.record_version=\?/);
 assert.match(api,/db\.batch\(statements\)/);
 assert.match(api,/status='PUBLISHED'/);
 assert.match(api,/CAMPAIGN_BRIEF_REVISED/);
 assert.match(api,/Campaign changed; refresh before editing/);
 assert.match(ui,/Save draft/);assert.match(ui,/Publish version/);assert.match(ui,/Copy into draft/);
 assert.match(launcher,/CampaignContentPanel/);assert.match(launcher,/BriefFields/);
 assert.doesNotMatch(ui,/type="file"/);
});
