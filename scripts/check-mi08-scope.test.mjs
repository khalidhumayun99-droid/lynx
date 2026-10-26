import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {allowedMi08Path} from './check-mi08-scope.mjs';
test('MI08 permits scoped assessment source and validation while excluding production configuration',()=>{
 for(const p of ['src/worker.ts','src/integrations/market-intelligence/assessment-gateway.ts','src/features/karan/market-analytics/components/case-assessment-panel.tsx','scripts/check-mi08-scope.mjs','docs/MI_08_CASE_ASSESSMENTS.md'])assert.equal(allowedMi08Path(p),true,p);
 for(const p of ['wrangler.jsonc','.github/workflows/deploy-lynx.yml','src/integrations/cqi/access-verify.ts','src/features/karan/domain-engine/page.tsx','src/features/karan/market-analytics/../../worker.ts','docs/other.md'])assert.equal(allowedMi08Path(p),false,p);
});
test('MI08 branch has explicit source guards in all three validation definitions',()=>{
 for(const name of ['market-analytics-validate','sdr-chat-validate','lynx-shared-shell-validate']){
  const text=readFileSync(new URL('../.github/workflows/'+name+'.yml',import.meta.url),'utf8');
  assert(text.includes("github.head_ref == 'codex/mi-08-case-assessments-20261026'"),name);
  assert(text.includes('node scripts/check-mi08-scope.mjs --stdin-null'),name);
  assert(text.includes("github.head_ref != 'codex/mi-08-case-assessments-20261026'"),name);
 }
});
