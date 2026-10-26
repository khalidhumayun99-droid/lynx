import test from 'node:test';
import assert from 'node:assert/strict';
import {allowedMi07Path} from './check-mi07-scope.mjs';
test('MI07 permits exact source/doc validation but no deployment, configuration or unrelated feature edits',()=>{
 for(const path of ['src/worker.ts','src/integrations/market-intelligence/shared-gateway.ts','src/features/karan/market-analytics/components/external-shared-library.tsx','docs/MI_07_SHARED_EXTERNAL_INTELLIGENCE.md','scripts/check-mi07-scope.mjs'])assert.equal(allowedMi07Path(path),true,path);
 for(const path of ['wrangler.jsonc','.github/workflows/deploy-lynx.yml','src/integrations/cqi/access-verify.ts','src/features/karan/domain-engine/page.tsx','src/features/karan/market-analytics/../../worker.ts','docs/other.md'])assert.equal(allowedMi07Path(path),false,path);
});
