import {mkdtempSync,cpSync,mkdirSync,rmSync,symlinkSync,existsSync,readFileSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {dirname,join,resolve} from 'node:path'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..')
const manifest=JSON.parse(readFileSync(join(root,'legacy-ui/manifest.json'),'utf8'))
const tmp=mkdtempSync(join(tmpdir(),'lynx-dual-'))
const old=join(tmp,'legacy'),newDist=join(tmp,'og'),oldDist=join(tmp,'root-dist')
const vite=join(root,'node_modules/vite/bin/vite.js')
function build(cwd,base,out){
 execFileSync(process.execPath,[vite,'build','--base',base,'--outDir',out,'--emptyOutDir'],{cwd,stdio:'inherit',env:process.env})
 if(!existsSync(join(out,'index.html')))throw Error('Missing SPA build at '+out)
}
try{
 mkdirSync(old,{recursive:true})
 for(const path of ['src','public','index.html','vite.config.ts','tsconfig.json','package.json']){
  cpSync(join(root,path),join(old,path),{recursive:true})
 }
 // Keep the exact legacy UI source where Stage 1–4 modified the original.
 for(const path of manifest.paths){
  if(!/^(src|public)\/[a-zA-Z0-9/_\.-]+$/.test(path)||path.includes('..'))throw Error('Invalid legacy snapshot path')
  cpSync(join(root,'legacy-ui',path+'.snapshot'),join(old,path))
 }
 rmSync(join(old,'src/features/lynx-og'),{recursive:true,force:true})
 symlinkSync(join(root,'node_modules'),join(old,'node_modules'),'dir')
 build(old,'/',oldDist)
 build(root,'/preview/',newDist)
 const previewHtml=join(newDist,'index.html')
 const marked=readFileSync(previewHtml,'utf8').replace(/<html\b/,'<html data-lynx-og-preview="true"')
 if(!marked.includes('data-lynx-og-preview="true"')||!marked.includes('/preview/assets/'))throw Error('OG HTML is not properly scoped')
 writeFileSync(previewHtml,marked)
 const dist=join(root,'dist')
 rmSync(dist,{recursive:true,force:true})
 cpSync(oldDist,dist,{recursive:true})
 cpSync(newDist,join(dist,'preview'),{recursive:true})
 const html=readFileSync(join(dist,'preview/index.html'),'utf8')
 if(!html.includes('/preview/assets/'))throw Error('OG build does not use preview asset prefix')
 console.log('LYNX dual build: legacy / and OG /preview/')
}finally{rmSync(tmp,{recursive:true,force:true})}
