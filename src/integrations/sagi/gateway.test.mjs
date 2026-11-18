import test from 'node:test';
import assert from 'node:assert/strict';
import {handleSagiGateway} from './gateway.ts';

const base='https://lynx.example.invalid';
const req=(p,method='GET')=>new Request(base+p,{method});
const sampleProbe={ok:true,schema:'SAGI_PROBE/v1',workspace:'SAGI_Bremer',providerTotal:1234,
 page:1,requestedPageSize:2,callsOnPage:2,outboundOnPage:1,inboundOnPage:1,
 unmarkedOnPage:1,invalidOnPage:0,distinctWorkspaceIdsOnPage:1,timeZone:'unverified',
 apiKey:'DO_NOT_LEAK',contact_number:'private phone'};
const sampleData={ok:true,schema:'SAGI_CALLING_AGGREGATES/v1',source:'injcoedb.sagi_call_logs',
 from:'2026-11-01',to:'2026-11-12',total:3,truncated:false,timeZone:'source-reported',
 rows:[{d:'2026-11-10',h:10,w:'SAGI_Bremer',s:'SDR 1',p:'Unmarked',cl:'Bremer',n:3,
  callId:'PRIVATE-ID',email:'private@example.com'}],
 rawRecords:[{phone:'secret'}]};
const envFor=(upstream)=>{
 let calls=0;
 const env={CHUCK_DATA_ENGINE:{fetch:async(request)=>{calls++;return Response.json(upstream,{status:200})}},
  CHUCK_PUBLIC_QBO_RATE_LIMITER:{limit:async()=>({success:true})}};
 return {env,calls:()=>calls};
};
test('SAGI public diagnostics returns approved counts only without raw keys or contact fields',async()=>{
 const h=envFor(sampleProbe);
 const response=await handleSagiGateway(req('/api/sagi/diagnostics'),h.env);
 assert.equal(response.status,200);
 const text=await response.text();
 assert(!text.includes('DO_NOT_LEAK'));
 assert(!text.includes('private'));
 const value=JSON.parse(text);
 assert.equal(value.providerTotal,1234);
 assert.equal(value.workspace,'REDACTED');
 assert.equal(h.calls(),1);
});
test('SAGI public aggregates include only validated outbound buckets',async()=>{
 const h=envFor(sampleData);
 const response=await handleSagiGateway(req('/api/sagi/aggregates?from=2026-11-01&to=2026-11-12'),h.env);
 assert.equal(response.status,200);
 const body=await response.json();
 assert.equal(body.total,3);
 assert.equal(body.rows.length,1);
 assert.deepEqual(body.rows[0],{d:'2026-11-10',h:10,w:'All Workspaces',s:'All SDRs',p:'UNKNOWN',cl:'',n:3});
 assert.equal(body.deidentified,true);
 assert.equal(body.employeeIdentifiersExcluded,true);
 assert.equal(body.clientIdentifiersExcluded,true);
 assert(!JSON.stringify(body).includes('SAGI_Bremer'));
 assert(!JSON.stringify(body).includes('SDR 1'));
 assert(!JSON.stringify(body).includes('Bremer'));
 assert(!JSON.stringify(body).includes('PRIVATE-ID'));
 assert(!JSON.stringify(body).includes('private@example.com'));
});
test('SAGI public gateway rejects arbitrary query, excessive date ranges, POST, and unknown paths',async()=>{
 const h=envFor(sampleData);
 for(const [path,method] of [
  ['/api/sagi/aggregates?from=2020-01-01&to=2026-11-12','GET'],
  ['/api/sagi/aggregates?from=2026-11-40&to=2026-11-12','GET'],
  ['/api/sagi/aggregates?from=2026-11-01&to=2026-11-12&debug=true','GET'],
  ['/api/sagi/diagnostics?api_key=private','GET'],
  ['/api/sagi/aggregates','POST'],
  ['/api/sagi/private','GET']
 ])assert.notEqual((await handleSagiGateway(req(path,method),h.env)).status,200);
 assert.equal(h.calls(),0);
});
test('SAGI public gateway rate limits and fails closed without the service binding',async()=>{
 const h=envFor(sampleProbe);
 assert.equal((await handleSagiGateway(req('/api/sagi/diagnostics'),
 {...h.env,CHUCK_PUBLIC_QBO_RATE_LIMITER:{limit:async()=>({success:false})}})).status,429);
 assert.equal((await handleSagiGateway(req('/api/sagi/diagnostics'),
 {...h.env,CHUCK_DATA_ENGINE:undefined})).status,503);
 assert.equal(h.calls(),0);
});
test('SAGI gateway rejects malformed backend rows and never forwards extra fields',async()=>{
 for(const payload of [
  {...sampleData,rows:[{...sampleData.rows[0],s:'sdra@private.invalid'}]},
  {...sampleData,rows:[{...sampleData.rows[0],n:-1}]},
  {...sampleData,schema:'SAGI_PRIVATE_RECORDS/v1'},
 ]) {
  const h=envFor(payload);
  const response=await handleSagiGateway(req('/api/sagi/aggregates?from=2026-11-01&to=2026-11-12'),h.env);
  assert.equal(response.status,503);
 }
});

test('diagnostic preserves only allowlisted backend error categories for safe live troubleshooting',async()=>{
 let calls=0;
 const env={
  CHUCK_DATA_ENGINE:{fetch:async()=>{calls++;return Response.json({
   ok:false,reason:'SAGI_HTTP_401',phone:'private-number',
   apiKey:'top-secret'
  },{status:503})}},
  CHUCK_PUBLIC_QBO_RATE_LIMITER:{limit:async()=>({success:true})}
 };
 const result=await handleSagiGateway(req('/api/sagi/diagnostics'),env);
 assert.equal(result.status,503);
 assert.deepEqual(await result.json(),{ok:false,schema:'SAGI_PROBE_ERROR/v1',reason:'SAGI_HTTP_401'});
 assert.equal(calls,1);
});
test('unknown backend errors never surface internal details on the public SAGI route',async()=>{
 const env={CHUCK_DATA_ENGINE:{fetch:async()=>Response.json({
  ok:false,reason:'INTERNAL private password',
  contact:'raw personal contact'
 },{status:503})},CHUCK_PUBLIC_QBO_RATE_LIMITER:{limit:async()=>({success:true})}};
 const res=await handleSagiGateway(req('/api/sagi/diagnostics'),env);
 assert.equal(res.status,503);
 assert.deepEqual(await res.json(),{ok:false,schema:'SAGI_PROBE_ERROR/v1',reason:'SAGI_PROVIDER_UNAVAILABLE'});
});

test('public SAGI folds named employees, workspaces, clients and unsafe dispositions into anonymous totals',async()=>{
 const first={d:'2026-11-10',h:9,w:'CLIENT_PRIVATE_A',s:'PRIVATE_EMPLOYEE_A',
  p:'Connected',cl:'CLIENT_SECRET_A',n:4};
 const second={...first,w:'CLIENT_PRIVATE_B',s:'PRIVATE_EMPLOYEE_B',
  p:'Connected',cl:'CLIENT_SECRET_B',n:5};
 const third={...first,p:'Prospect Alice needs internal quote',n:2};
 const h=envFor({...sampleData,total:11,rows:[first,second,third]});
 const response=await handleSagiGateway(req('/api/sagi/aggregates?from=2026-11-01&to=2026-11-12'),h.env);
 assert.equal(response.status,200);
 const body=await response.json(),text=JSON.stringify(body);
 assert.equal(body.total,11);
 assert.equal(body.rows.length,2);
 assert.equal(body.rows.find(x=>x.p==='CONNECTED_OR_ENGAGED').n,9);
 assert.equal(body.rows.find(x=>x.p==='UNKNOWN').n,2);
 for(const secret of ['PRIVATE_EMPLOYEE_A','PRIVATE_EMPLOYEE_B',
   'CLIENT_PRIVATE_A','CLIENT_PRIVATE_B','CLIENT_SECRET_A',
   'CLIENT_SECRET_B','Prospect Alice'])
  assert(!text.includes(secret));
});
