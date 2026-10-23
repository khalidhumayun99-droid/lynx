import test from 'node:test';
import assert from 'node:assert/strict';
import {allowedMi06Path} from './check-mi06-scope.mjs';
test('MI-06 scope permits integration and validation while protecting deployment, bindings and other features',()=>{
 for(const path of ['src/worker.ts','src/integrations/market-intelligence/workspace-write.ts','src/features/karan/market-analytics/components/case-detail.tsx','docs/SDR_CHAT_HANDOFF.md','package.json','package-lock.json','pnpm-lock.yaml'])assert.equal(allowedMi06Path(path),true,path);
 for(const path of ['wrangler.jsonc','.github/workflows/deploy-lynx.yml','src/integrations/cqi/chat.ts','src/features/karan/domain-engine/page.tsx','src/features/karan/market-analytics/../../../../worker.ts','src\\worker.ts'])assert.equal(allowedMi06Path(path),false,path);
});
