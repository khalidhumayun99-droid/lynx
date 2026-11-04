import test from 'node:test';
import assert from 'node:assert/strict';
import {previewWorkspaceRefresh,mutateWorkspaceRefresh,readWorkspaceRefresh,loadPendingRefreshKey,clearPendingRefreshKey} from './workspace-refresh-api.ts';

const meetingId='cb_'+'1'.repeat(40),jobId='job_'+'2'.repeat(40),hash='3'.repeat(64);
const store=new Map();globalThis.sessionStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};

test('MI09B client previews first, uses CSRF only for mutations and preserves exact pending keys',async()=>{
 const calls=[];globalThis.fetch=async(url,init={})=>{calls.push({url:String(url),init});if(String(url).endsWith('/csrf'))return Response.json({ok:true,csrfToken:'csrf_token_fictional'.padEnd(40,'x')});return Response.json({ok:true,status:String(url).endsWith('/preview')?'ready':'current',previewToken:'p'.repeat(120),source:{meetingId,sourceHash:hash,sourceVersion:1},jobId,phase:'ready',job:{revision:1,state:'admitted'},executionRevision:1})};
 const preview=await previewWorkspaceRefresh({meetingId,expectedSourceHash:hash,sourceVersion:1});assert.equal(preview.status,'ready');assert.equal(calls.length,1);assert.equal(calls[0].init.headers['x-mi-csrf-token'],undefined);
 const key=loadPendingRefreshKey('start',meetingId);assert.equal(loadPendingRefreshKey('start',meetingId),key);
 await mutateWorkspaceRefresh('start',{previewToken:preview.previewToken,idempotencyKey:key});assert.equal(calls.length,3);assert(calls[2].init.headers['x-mi-csrf-token']);
 clearPendingRefreshKey('start',meetingId);assert.notEqual(loadPendingRefreshKey('start',meetingId),key);
});

test('MI09B client validates status and refuses unsafe responses',async()=>{
 globalThis.fetch=async()=>Response.json({ok:true,status:'current',jobId,phase:'running',job:{revision:2,state:'running'},executionRevision:2,raw:'PRIVATE'});
 const value=await readWorkspaceRefresh(jobId);assert.equal(value.jobId,jobId);assert.equal('raw' in value,false);
 globalThis.fetch=async()=>Response.json({ok:true,status:'current',jobId:'../../private',phase:'running'});
 await assert.rejects(readWorkspaceRefresh(jobId),/WORKSPACE_REFRESH_UNAVAILABLE/);
});
