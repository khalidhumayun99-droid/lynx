import test from 'node:test';
import assert from 'node:assert/strict';
import {SLACK_CAMPAIGN_PATH,slackCampaignAuthorized,slackPilotUser,isSlackCampaignCode,parseSlackTaskSubmission,slackCampaignUrl} from './campaign-slack-contract.ts';
import {handleCampaignSlackBridge} from './campaign-api.ts';
const token='x'.repeat(48),slackUserId='U123456789',campaignId='42-01-12-2026';
const env={LYNX_CAMPAIGN_SLACK_ENABLED:'true',LYNX_CAMPAIGN_SLACK_BRIDGE_TOKEN:token,LYNX_CAMPAIGN_SLACK_ALLOWED_USERS:slackUserId};
const req=(path='snapshot',body={},secret=token,method='POST')=>new Request('https://lynx.example'+SLACK_CAMPAIGN_PATH+path,{method,headers:{'content-type':'application/json','x-chuck-campaign-bridge':secret},...(method==='POST'?{body:JSON.stringify(body)}:{})});
const payload={campaignId,taskId:campaignId+':TASK:PREP-01',slackUserId,expectedTaskVersion:0,expectedRootVersion:1,requestId:'12345678-1234-1234-1234-123456789abc',action:'complete',reason:'Confirmed team training and readiness'};
test('bridge requires exact token, flag and method',()=>{
 assert.equal(slackCampaignAuthorized(req(),env),true);
 for(const e of [{...env,LYNX_CAMPAIGN_SLACK_ENABLED:'false'},{...env,LYNX_CAMPAIGN_SLACK_BRIDGE_TOKEN:'short'},{...env,LYNX_CAMPAIGN_SLACK_BRIDGE_TOKEN:undefined}])assert.equal(slackCampaignAuthorized(req(),e),false);
 assert.equal(slackCampaignAuthorized(req('snapshot',{},'z'.repeat(48)),env),false);
 assert.equal(slackCampaignAuthorized(req('snapshot',{},token,'GET'),env),false);
});
test('pilot allowlist is exact and excludes COE list preparation',()=>{
 assert.equal(slackPilotUser(env,slackUserId),true);assert.equal(slackPilotUser(env,'U123456788'),false);
 assert.equal(isSlackCampaignCode('LIST-01'),false);assert.equal(isSlackCampaignCode('LIST-02'),true);
});
test('canonical submission parser rejects untrusted role, foreign ID, stale shape and invalid content',()=>{
 assert.deepEqual(parseSlackTaskSubmission(payload),payload);
 for(const bad of [{role:'PM'},{taskId:'43-01-12-2026:TASK:PREP-01'},{taskId:campaignId+':TASK:LIST-01'},{expectedTaskVersion:-1},{requestId:'replay'},{reason:''},{action:'content',content:[]}])assert.equal(parseSlackTaskSubmission({...payload,...bad}),null);
 const {reason,...base}=payload;
 assert.equal(parseSlackTaskSubmission({...base,action:'content',content:{opening:'example'}})?.action,'content');
 assert.equal(parseSlackTaskSubmission({...payload,action:'block',actualLaunchDate:'2026-12-12'}),null);
});
test('campaign link enforces canonical client and does not accept arbitrary host',()=>{
 const u=new URL(slackCampaignUrl(42,campaignId));
 assert.equal(u.hostname,'lynx.injindiaops.workers.dev');assert.equal(u.searchParams.get('campaign'),campaignId);
 assert.throws(()=>slackCampaignUrl(43,campaignId));
});
test('bridge fails closed before accessing business data',async()=>{
 const db={prepare(){throw Error('must not touch D1')}};
 const full={...env,injcoedb:db,LYNX_CAMPAIGNS_ENABLED:'true'};
 assert.equal((await handleCampaignSlackBridge(req(),{...full,LYNX_CAMPAIGN_SLACK_ENABLED:'false'})).status,404);
 assert.equal((await handleCampaignSlackBridge(req('snapshot',{},'wrong'),full)).status,404);
 assert.equal((await handleCampaignSlackBridge(req('unknown'),full)).status,404);
 assert.equal((await handleCampaignSlackBridge(req('snapshot',{}),full)).status,400);
});
