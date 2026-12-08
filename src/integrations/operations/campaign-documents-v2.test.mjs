import assert from 'node:assert/strict';
import test from 'node:test';
import {encodeCampaignDocument,storeCampaignDocument,readCampaignDocument} from './campaign-documents-v2.ts';
const id={clientId:2001,campaignId:'2001-01-12-2026',kind:'BRIEF',version:1};
function bucket(){
 const data=new Map();
 return {data,async put(key,body,opts){
  assert.equal(opts.onlyIf.get('If-None-Match'),'*');
  if(data.has(key))return null;
  data.set(key,new TextEncoder().encode(body));
  return {key};
 },async get(key){const b=data.get(key);return b?{size:b.byteLength,arrayBuffer:async()=>b.slice().buffer}:null}};
}
test('private deterministic R2 key, identical content deduplicates, revision cannot overwrite',async()=>{
 const b=bucket();
 const one=await storeCampaignDocument(b,id,{objective:'New prospects',industries:['Power'],targets:{contacts:350,companies:100}});
 const same=await storeCampaignDocument(b,id,{targets:{companies:100,contacts:350},industries:['Power'],objective:'New prospects'});
 assert.deepEqual(one,same);
 assert.match(one.key,/^clients\/2001\/2001-01-12-2026\/strategy\/brief\/v000001-[0-9a-f]{64}\.json$/);
 assert.equal(b.data.size,1);
 const changed=await storeCampaignDocument(b,{...id,version:2},{objective:'Different prospects'});
 assert.notEqual(one.key,changed.key);
 assert.equal(b.data.size,2);
 assert.deepEqual(await readCampaignDocument(b,one,id),{objective:'New prospects',industries:['Power'],targets:{contacts:350,companies:100}});
});
test('unavailable or tampered document and cross-client reference fail closed',async()=>{
 const b=bucket(),ref=await storeCampaignDocument(b,id,{a:'valid'});
 await assert.rejects(readCampaignDocument(b,ref,{...id,version:2}),/reference/);
 await assert.rejects(readCampaignDocument(b,ref,{...id,clientId:2002,campaignId:'2002-01-12-2026'}),/reference/);
 const corrupt=b.data.get(ref.key);corrupt[corrupt.length-3]^=1;
 await assert.rejects(readCampaignDocument(b,ref,id),/checksum/);
 await assert.rejects(storeCampaignDocument(b,id,{a:'valid'}),/checksum/);
 b.data.delete(ref.key);
 await assert.rejects(readCampaignDocument(b,ref,id),/missing/);
});
test('invalid key and unsupported JSON are rejected before R2 operations',async()=>{
 await assert.rejects(encodeCampaignDocument({...id,campaignId:'../private'},{a:1}),/storage key/);
 await assert.rejects(encodeCampaignDocument(id,{a:undefined}),/valid JSON/);
 await assert.rejects(encodeCampaignDocument(id,{a:Infinity}),/valid JSON/);
});
