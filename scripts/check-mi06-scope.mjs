import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

const exact=new Set([
 '.gitattributes','.gitignore','src/worker.ts','scripts/check-mi06-scope.mjs','scripts/check-mi06-scope.test.mjs',
 'package.json','package-lock.json','pnpm-lock.yaml',
 'docs/MI_06_CASES_AND_FEEDBACK.md','docs/SDR_CHAT_HANDOFF.md',
 '.github/workflows/market-analytics-validate.yml','.github/workflows/sdr-chat-validate.yml',
 '.github/workflows/lynx-shared-shell-validate.yml',
]);
export function allowedMi06Path(path){
 if(typeof path!=='string'||path.includes('\\')||path.split('/').some(p=>p==='..'||p==='.'||p===''))return false;
 return exact.has(path)||path.startsWith('src/features/karan/market-analytics/')||path.startsWith('src/integrations/market-intelligence/');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 if(process.argv[2]!=='--stdin-null')throw Error('Use --stdin-null with git diff --name-only -z');
 const files=readFileSync(0,'utf8').split('\0').filter(Boolean);
 const denied=files.filter(path=>!allowedMi06Path(path));
 if(denied.length){console.error('Outside MI-06 source-only boundary: '+denied.join(', '));process.exitCode=1;}
 else console.log('MI-06 local scope passed ('+files.length+' paths)');
}
