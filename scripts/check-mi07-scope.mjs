import {allowedMi06Path} from './check-mi06-scope.mjs';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const added=new Set(['scripts/check-mi07-scope.mjs','scripts/check-mi07-scope.test.mjs','docs/MI_07_SHARED_EXTERNAL_INTELLIGENCE.md']);
export function allowedMi07Path(path){return allowedMi06Path(path)||added.has(path);}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 if(process.argv[2]!=='--stdin-null')throw Error('Use --stdin-null with git diff --name-only -z');
 const paths=readFileSync(0,'utf8').split('\0').filter(Boolean),denied=paths.filter(x=>!allowedMi07Path(x));
 if(denied.length){console.error('Outside MI07 source boundary: '+denied.join(', '));process.exitCode=1;}
 else console.log('MI07 source scope passed ('+paths.length+' paths)');
}
