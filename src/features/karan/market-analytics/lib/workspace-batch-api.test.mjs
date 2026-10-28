import test from 'node:test';import assert from 'node:assert/strict';
import {previewWorkspaceBatch,startWorkspaceBatch,advanceWorkspaceBatch,reconcileWorkspaceBatch,readWorkspaceBatchStatus,loadPendingBatchKey,clearPendingBatchKey,
 preparePendingBatchCommand,readPendingBatchCommand,executePendingBatchCommand,clearPendingBatchCommand} from './workspace-batch-api.ts';
const source={sourceId:'cb_'+'1'.repeat(40),sourceHash:'2'.repeat(64),sourceVersion:7};
const batchId='batch_'+'a'.repeat(40);
const preview={ok:true,schema:'CHUCK_MI09C_DISCOVERY_PREVIEW/v1',status:'ready',discoveryRevision:'3'.repeat(64),candidates:[source],candidateCount:1,scanned:1,nextCursor:null,quota:{utcDay:'2026-10-26',remaining:25,limit:25},previewToken:'p'.repeat(160),confidentialRawText:'SECRET'};
const status={ok:true,schema:'CHUCK_MI09C_BATCH_STATUS/v1',status:'current',batchId,revision:2,revisionHash:'5'.repeat(64),phase:'ready',cursor:0,total:1,counts:{pending:1},items:[{...source,phase:'pending',jobId:null,workId:null,jobRevision:null,executionRevision:null,reasonCode:null}],createdAt:'2026-10-26T12:00:00.000Z',updatedAt:'2026-10-26T12:00:00.000Z',confidentialRawText:'SECRET'};
const store=new Map();globalThis.sessionStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};

test('browser API makes zero requests on import and projects preview without private fields',async()=>{
 const calls=[];globalThis.fetch=async(url,opt)=>{calls.push({url:String(url),opt});return Response.json(preview)};
 assert.equal(calls.length,0);
 const value=await previewWorkspaceBatch({expectedDiscoveryRevision:null,limit:5,cursor:null});
 assert.equal(value.candidateCount,1);assert.equal(calls.length,1);assert.equal(calls[0].url,'/api/mi-batch/preview');
 assert.equal('confidentialRawText' in value,false);assert.equal('x-mi-csrf-token' in calls[0].opt.headers,false);
});
test('mutations request CSRF only after a user-triggered function and maintain retry keys',async()=>{
 const calls=[];globalThis.fetch=async(url,opt)=>{calls.push({url:String(url),opt});return Response.json(String(url).endsWith('/csrf')?{ok:true,csrfToken:'x'.repeat(64)}:status)};
 const key=loadPendingBatchKey('start',batchId);assert.equal(key,loadPendingBatchKey('start',batchId));
 const res=await startWorkspaceBatch({previewToken:'p'.repeat(160),selectedSources:[source],idempotencyKey:key});
 assert.equal(res.phase,'ready');assert.equal('confidentialRawText' in res,false);assert.equal(calls.length,2);
 assert.equal(calls[0].url,'/api/mi-batch/csrf');assert.equal(calls[1].opt.headers['x-mi-csrf-token'],'x'.repeat(64));
 await advanceWorkspaceBatch({batchId,expectedBatchRevision:2,expectedActiveJobRevision:null,idempotencyKey:'mi09c-advance-01'});
 assert.equal(calls.length,4);
 await reconcileWorkspaceBatch({batchId,expectedBatchRevision:2,idempotencyKey:'mi09c-reconcile-01'});
 assert.equal(calls.length,6);assert.equal(calls[5].url,'/api/mi-batch/reconcile');
 const reconcileKey=loadPendingBatchKey('reconcile',batchId);assert.equal(reconcileKey,loadPendingBatchKey('reconcile',batchId));
 clearPendingBatchKey('start',batchId);assert.notEqual(key,loadPendingBatchKey('start',batchId));
 assert.equal([...store.keys()].every(x=>x.startsWith('mi09c1:')),true);
});
test('browser API refuses forged IDs and malformed upstream terminal projections',async()=>{
 let n=0;globalThis.fetch=async()=>{n++;return Response.json({...status,batchId:'../private'})};
 await assert.rejects(readWorkspaceBatchStatus('../private'),/INVALID_MI09C_BATCH_INPUT/);assert.equal(n,0);
 await assert.rejects(readWorkspaceBatchStatus(batchId),/MI09C_BATCH_UNAVAILABLE/);
 globalThis.fetch=async()=>Response.json({...status,phase:'completed',cursor:0});
 await assert.rejects(readWorkspaceBatchStatus(batchId),/MI09C_BATCH_UNAVAILABLE/);
});

test('pending mutation preserves the exact revision-bound command across status changes and reloads',async()=>{
 store.clear();const first=preparePendingBatchCommand('advance',{batchId,expectedBatchRevision:2,expectedActiveJobRevision:null});
 assert.equal(first.operation,'advance');assert.equal(first.input.expectedBatchRevision,2);assert.match(first.input.idempotencyKey,/^mi09c-[a-f0-9]{32}$/);
 const afterStatus=preparePendingBatchCommand('advance',{batchId,expectedBatchRevision:9,expectedActiveJobRevision:7});
 assert.deepEqual(afterStatus,first);assert.deepEqual(readPendingBatchCommand(batchId),first);
 const calls=[];globalThis.fetch=async(url,opt)=>{calls.push({url:String(url),body:opt?.body&&JSON.parse(opt.body)});return Response.json(String(url).endsWith('/csrf')?{ok:true,csrfToken:'x'.repeat(64)}:{...status,status:'replayed'})};
 const replay=await executePendingBatchCommand(readPendingBatchCommand(batchId));assert.equal(replay.status,'replayed');
 assert.deepEqual(calls[1].body,first.input);assert.equal(calls[1].body.expectedBatchRevision,2);
 clearPendingBatchCommand(batchId);assert.equal(readPendingBatchCommand(batchId),null);
 const next=preparePendingBatchCommand('advance',{batchId,expectedBatchRevision:9,expectedActiveJobRevision:7});
 assert.notEqual(next.input.idempotencyKey,first.input.idempotencyKey);clearPendingBatchCommand(batchId);
});
