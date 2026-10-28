import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
const read=p=>readFile(new URL(p,import.meta.url),'utf8');
test('MI09C1 reviewer UI is manual only, mounted in evidence review, and does not subscribe or fetch on mount',async()=>{
 const ui=await read('../components/workspace-batch-panel.tsx'),hub=await read('../components/intelligence-hub.tsx');
 assert.match(hub,/import \{WorkspaceBatchPanel\}/);assert.match(hub,/<WorkspaceBatchPanel\s*\/>/);
 assert.match(ui,/previewWorkspaceBatch/);assert.match(ui,/startWorkspaceBatch/);assert.match(ui,/preparePendingBatchCommand/);
 assert.match(ui,/executePendingBatchCommand/);assert.match(ui,/readWorkspaceBatchStatus/);
 assert.match(ui,/Reconcile observed outcome/);
 assert.match(ui,/Recover previous command receipt/);assert.match(ui,/readPendingBatchCommand/);
 assert.match(ui,/phase==='running'/);assert.match(ui,/phase==='executing'/);
 assert.match(ui,/Admitted Step 9B job/);assert.match(ui,/manual refresh controls/);
 assert.doesNotMatch(ui,/\buseEffect\b|\bsetInterval\b|\bsetTimeout\b|\bfetch\s*\(/);
 assert.match(ui,/onClick/);assert.match(ui,/role="status"/);
});
test('MI09C1 server route remains separate from existing Step 9B refresh route',async()=>{
 const worker=await read('../../../../worker.ts');
 assert.match(worker,/handleWorkspaceBatch/);assert.match(worker,/\/api\/mi-batch\//);
 assert.match(worker,/handleWorkspaceRefresh/);assert.match(worker,/\/api\/mi-refresh\//);
});
