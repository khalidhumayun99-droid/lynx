import {mkdtempSync,cpSync,rmSync,existsSync,readFileSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {dirname,join,resolve} from 'node:path'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {stampRelease} from './lynx-release-integrity.mjs'

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..')
const tmp=mkdtempSync(join(tmpdir(),'lynx-release-'))
const production=join(tmp,'production'),preview=join(tmp,'preview')
const vite=join(root,'node_modules/vite/bin/vite.js')
function build(base,out){
 execFileSync(process.execPath,[vite,'build','--base',base,'--outDir',out,'--emptyOutDir'],{cwd:root,stdio:'inherit',env:process.env})
 if(!existsSync(join(out,'index.html')))throw Error('Missing SPA build at '+out)
}
function mark(dir,attribute,prefix){
 const path=join(dir,'index.html')
 const html=readFileSync(path,'utf8').replace(/<html\b/,'<html '+attribute)
 if(!html.includes(attribute)||!html.includes(prefix+'assets/'))throw Error('Incorrect SPA build: '+prefix)
 writeFileSync(path,html)
 return html
}
try{
 // OG at the primary URL; BASE_URL=/ preserves the existing API endpoints,
 // session cookie and route names. The preview still has its own transport.
 build('/',production)
 const live=mark(production,'data-lynx-og-production="true"','/')
 if(live.includes('data-lynx-og-preview')||live.includes('/preview/assets/'))throw Error('Production build incorrectly scoped')
 build('/preview/',preview)
 const privateHtml=mark(preview,'data-lynx-og-preview="true"','/preview/')
 if(privateHtml.includes('data-lynx-og-production'))throw Error('Preview cannot be the production entry')
 const dist=join(root,'dist')
 rmSync(dist,{recursive:true,force:true})
 cpSync(production,dist,{recursive:true})
 cpSync(preview,join(dist,'preview'),{recursive:true})
 for(const dir of [dist,join(dist,'preview')]){
  if(!existsSync(join(dir,'sagi-hourly.html')))throw Error('Missing SAGI static dashboard: '+dir)
 }
 // Legacy snapshots remain in Git. Rollback restores the exact deployed
 // version, not an approximate reconstruction or another database.
 const stamped=stampRelease(root)
 console.log('LYNX release integrity: source='+stamped.sourceSha256.slice(0,16)+' assets='+stamped.assetSha256.slice(0,16))
 console.log('LYNX OG release: production / and owner-only /preview/')
}finally{rmSync(tmp,{recursive:true,force:true})}
