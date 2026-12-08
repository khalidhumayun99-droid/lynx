/** Versioned private R2 content. D1 commits only verified references.
 * Content-addressed objects are immutable; uncommitted objects are not visible
 * to application readers and may be collected by a future reconciliation job.
 */
import {numericId,storagePrefix} from './campaign-core.ts';
export type DocumentKind='DIRECTION'|'BRIEF'|'CALL_PLAYBOOK'|'EMAIL_SEQUENCE'|'CYCLE_SNAPSHOT';
export type DocumentIdentity={clientId:number;campaignId:string;kind:DocumentKind;version:number};
export type DocumentReference=DocumentIdentity&{schema:'LYNX_CAMPAIGN_DOCUMENT/v1';key:string;sha256:string;bytes:number};
const folders:Record<DocumentKind,string>={DIRECTION:'strategy',BRIEF:'strategy',CALL_PLAYBOOK:'content',EMAIL_SEQUENCE:'content',CYCLE_SNAPSHOT:'snapshots'};
const MAX_BYTES=1024*1024;
function identity(x:DocumentIdentity){
 if(!numericId(x.clientId)||!Object.hasOwn(folders,x.kind)||!Number.isSafeInteger(x.version)||x.version<0||x.version>1000000000)throw Error('Invalid campaign document identity');
 return storagePrefix(x.clientId,x.campaignId);
}
function canonical(value:unknown):unknown{
 if(value===null||typeof value==='string'||typeof value==='boolean')return value;
 if(typeof value==='number'&&Number.isFinite(value))return value;
 if(Array.isArray(value))return value.map(canonical);
 if(value&&typeof value==='object'&&(Object.getPrototypeOf(value)===Object.prototype||Object.getPrototypeOf(value)===null))
  return Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical((value as Record<string,unknown>)[k])]));
 throw Error('Campaign document must contain valid JSON values');
}
async function digest(bytes:Uint8Array){
 const hash=await crypto.subtle.digest('SHA-256',bytes);
 return Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('');
}
function objectKey(x:DocumentIdentity,hash:string){
 if(!/^[0-9a-f]{64}$/.test(hash))throw Error('Invalid document checksum');
 return identity(x)+folders[x.kind]+'/'+x.kind.toLowerCase()+'/v'+String(x.version).padStart(6,'0')+'-'+hash+'.json';
}
export async function encodeCampaignDocument(input:DocumentIdentity,content:unknown){
 identity(input);
 const doc={schema:'LYNX_CAMPAIGN_DOCUMENT/v1' as const,clientId:input.clientId,campaignId:input.campaignId,kind:input.kind,version:input.version,content:canonical(content)};
 const body=JSON.stringify(doc),bytes=new TextEncoder().encode(body);
 if(bytes.byteLength>MAX_BYTES)throw Error('Campaign document exceeds archive limit');
 const sha256=await digest(bytes);
 const ref:DocumentReference={...input,schema:doc.schema,key:objectKey(input,sha256),sha256,bytes:bytes.byteLength};
 return {ref,body};
}
export async function readCampaignDocument(bucket:R2Bucket,ref:DocumentReference,expected:DocumentIdentity):Promise<unknown>{
 if(ref.schema!=='LYNX_CAMPAIGN_DOCUMENT/v1'||ref.clientId!==expected.clientId||ref.campaignId!==expected.campaignId||ref.kind!==expected.kind||ref.version!==expected.version||ref.key!==objectKey(expected,ref.sha256)||!Number.isSafeInteger(ref.bytes)||ref.bytes<1||ref.bytes>MAX_BYTES)throw Error('Invalid campaign document reference');
 const object=await bucket.get(ref.key);
 if(!object||object.size!==ref.bytes)throw Error('Campaign document missing or size mismatch');
 const bytes=new Uint8Array(await object.arrayBuffer());
 if(bytes.byteLength!==ref.bytes||await digest(bytes)!==ref.sha256)throw Error('Campaign document checksum mismatch');
 const envelope=JSON.parse(new TextDecoder().decode(bytes)) as Record<string,unknown>;
 if(envelope.schema!==ref.schema||envelope.clientId!==expected.clientId||envelope.campaignId!==expected.campaignId||envelope.kind!==expected.kind||envelope.version!==expected.version||!Object.hasOwn(envelope,'content'))throw Error('Campaign document identity mismatch');
 return envelope.content;
}
export async function storeCampaignDocument(bucket:R2Bucket,input:DocumentIdentity,content:unknown):Promise<DocumentReference>{
 const {ref,body}=await encodeCampaignDocument(input,content);
 // If-None-Match prevents accidental overwrites. A concurrent identical writer
 // can reuse the object only after identity and checksum verification.
 const result=await bucket.put(ref.key,body,{onlyIf:new Headers({'If-None-Match':'*'}),httpMetadata:{contentType:'application/json',cacheControl:'private, no-store'},customMetadata:{sha256:ref.sha256,schema:ref.schema}});
 if(!result)await readCampaignDocument(bucket,ref,input);
 return ref;
}
