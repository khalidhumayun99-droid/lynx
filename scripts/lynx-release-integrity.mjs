import {createHash} from 'node:crypto'
import {existsSync,readFileSync,readdirSync,statSync,writeFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {resolve,relative,join,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'

// The release is built from ALL runtime input files. Checking only the PM
// component misses stale global routing, OG CSS, Worker APIs, or COE Ops edits.
const ROOT=resolve(dirname(fileURLToPath(import.meta.url)),'..')
const SOURCE_INPUTS=[
 'src','operations/src','public','index.html','package.json','package-lock.json',
 'vite.config.ts','wrangler.jsonc','scripts/build-lynx-dual.mjs',
 'scripts/lynx-release-integrity.mjs'
]
const MANIFEST='.lynx-build-integrity.json'
const SCHEMA=1

function filesUnder(root,inputs,excluded=new Set()){
 const files=[]
 function visit(full){
  const local=relative(root,full).split('\\').join('/')
  if(excluded.has(local))return
  if(statSync(full).isDirectory()){
   for(const name of readdirSync(full).sort())visit(join(full,name))
  }else if(statSync(full).isFile())files.push(local)
 }
 for(const path of inputs){
  const full=resolve(root,path)
  if(!existsSync(full))throw Error('LYNX release input missing: '+path)
  visit(full)
 }
 return [...new Set(files)].sort()
}
export function fingerprint(root,inputs,excluded=[]){
 const hash=createHash('sha256'),files=filesUnder(root,inputs,new Set(excluded))
 for(const path of files){
  hash.update(path);hash.update('\0')
  hash.update(readFileSync(join(root,path)));hash.update('\0')
 }
 return {sha256:hash.digest('hex'),files:files.length}
}
function read(root,path){return readFileSync(join(root,path),'utf8')}
function contains(root,path,token){
 if(!read(root,path).includes(token))
  throw Error('LYNX release contract lost '+path+': '+token)
}
export function assertReleaseContract(root=ROOT){
 const app=read(root,'src/App.tsx')
 if(!app.includes("if(route==='/pm'){")||
  !app.includes("<SlackOtpGate allowedRoles={['pm','apm','atl','tl']}>")||
  app.includes("<SlackOtpGate allowedRoles={['pm','apm','sdr','atl','tl']}>"))
  throw Error('LYNX /PM standalone OTP role gate was removed or SDR was re-granted')
 const gateway=read(root,'src/integrations/lynx-otp/gateway.ts')
 const start=gateway.indexOf('const teamRoles:Record')
 const end=gateway.indexOf('const verifiedRole=',start)
 if(start<0||end<=start||/\bsdr\s*:\s*\{/.test(gateway.slice(start,end)))
  throw Error('LYNX /PM server role gate is absent or includes SDR')
 for(const token of [
  "atl:{role:'ATL',team:'SDR'}","tl:{role:'TL',team:'SDR'}",
  "pm:{role:'PM',team:'APM'}","apm:{role:'APM',team:'APM'}",
  "canPmWrite=['pm','apm'].includes(role)",
  "canInviteWrite=['atl','tl'].includes(role)",
  "path.endsWith('/invite-accepted')&&!canInviteWrite",
  "path.endsWith('/outcome')||path.endsWith('/reschedule')",
  "WHERE member_id=? AND active=1 AND role=? AND team=? LIMIT 1",
  "saving&&!secureOrigin(request)"
 ])contains(root,'src/integrations/lynx-otp/gateway.ts',token)
 const page='src/features/pm-workspace/page.tsx'
 for(const token of [
  "sticky left-0","sticky right-0",
  "const mandatory=new Set<ColumnKey>(['id','meeting','action'])",
  'aria-label="Filter ATL"','Update Invite Accepted',
  "followupResults","clientInvited:'Client invited',inviteAccepted:'Invite accepted'",
  'canUpdateInvite','canReschedule','canOutcome'
 ])contains(root,page,token)
 const backend='src/integrations/lynx-otp/pm-workspace.ts'
 for(const token of [
  'listPmMeetings','getPmMeeting','listPmAtlOptions','updatePmInviteAccepted',
  'sdr_reporting_mapping','qbo_records','qbo_activity',
  'qbo_admin_field_overrides','INVITE_ACCEPTANCE_UPDATED',
  'SELECT member_id,name FROM org_people'
 ])contains(root,backend,token)
 contains(root,'src/features/lynx-og/navigation.ts',
  "if(isPmTeam||['atl','tl'].includes(person.role))list.push(pmWorkspace)")
 contains(root,'src/features/lynx-og/magnetic-login.tsx','og-ref-login')
 contains(root,'src/features/lynx-og/appearance.tsx','OgAtmosphere')
 contains(root,'src/features/operations/page.tsx','Client verification')
 contains(root,'src/features/operations/page.tsx','Cleaned workbooks')
 const config=read(root,'wrangler.jsonc')
 for(const x of ['"LYNX_PM_WORKSPACE_ENABLED": "true"',
  '"LYNX_PM_WORKSPACE_WRITES_ENABLED": "true"',
  '"LYNX_SLACK_OTP_ENABLED": "true"',
  '"binding": "CHUCK_OTP_DELIVERY"',
  '"binding": "injcoedb"','"directory": "./dist"'])
  if(!config.includes(x))throw Error('LYNX production Worker binding or flag lost: '+x)
 return true
}
function assertBuiltHtml(dir){
 for(const [path,token] of [
  ['index.html','data-lynx-og-production="true"'],
  ['preview/index.html','data-lynx-og-preview="true"']
 ]){
  if(!existsSync(join(dir,path))||!read(dir,path).includes(token))
   throw Error('LYNX release asset missing OG production/preview marker: '+path)
 }
}
function version(){
 try{return execFileSync('git',['rev-parse','HEAD'],{cwd:ROOT,encoding:'utf8',
  stdio:['ignore','pipe','ignore']}).trim()}catch{return 'unavailable'}
}
export function stampRelease(root=ROOT){
 assertReleaseContract(root)
 const dist=join(root,'dist')
 assertBuiltHtml(dist)
 const {sha256:sourceSha256,files:sourceFiles}=fingerprint(root,SOURCE_INPUTS)
 const {sha256:assetSha256,files:assetFiles}=fingerprint(dist,['.'],[MANIFEST])
 const manifest={schema:SCHEMA,sourceSha256,sourceFiles,assetSha256,assetFiles,
  gitCommit:root===ROOT?version():'test-fixture'}
 writeFileSync(join(dist,MANIFEST),JSON.stringify(manifest,null,2)+'\n')
 return manifest
}
export function verifyRelease(root=ROOT){
 assertReleaseContract(root)
 const dist=join(root,'dist')
 assertBuiltHtml(dist)
 const path=join(dist,MANIFEST)
 if(!existsSync(path))throw Error(
  'Stale or absent LYNX assets: run npm run build before ANY Wrangler deploy/upload')
 let manifest
 try{manifest=JSON.parse(readFileSync(path,'utf8'))}
 catch{throw Error('Invalid LYNX build integrity manifest. Rebuild before deploy.')}
 if(manifest.schema!==SCHEMA)throw Error('LYNX build integrity manifest schema changed. Rebuild.')
 const src=fingerprint(root,SOURCE_INPUTS),assets=fingerprint(dist,['.'],[MANIFEST])
 if(src.sha256!==manifest.sourceSha256||src.files!==manifest.sourceFiles)
  throw Error('LYNX source changed after assets were built: run npm run build before deploy')
 if(assets.sha256!==manifest.assetSha256||assets.files!==manifest.assetFiles)
  throw Error('LYNX dist assets changed after verified build: run npm run build before deploy')
 return manifest
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{
  const flag=process.argv[2]||'--verify'
  if(flag==='--contract'){
   assertReleaseContract()
   console.log('PASS LYNX OG + PM + COE Operations GitHub source contract')
  }else if(flag==='--stamp'){
   const m=stampRelease()
   console.log('STAMP LYNX build '+m.gitCommit+' source='+m.sourceSha256.slice(0,16))
  }else if(flag==='--verify'){
   // Local wrangler dev and type generation must not require prebuilt assets.
   if(['dev','types'].includes(process.env.WRANGLER_COMMAND||''))
    console.log('SKIP production release guard for Wrangler '+process.env.WRANGLER_COMMAND)
   else{
    const m=verifyRelease()
    console.log('PASS LYNX deployment integrity '+m.gitCommit+
     ' source='+m.sourceSha256.slice(0,16)+' assets='+m.assetSha256.slice(0,16))
   }
  }else throw Error('Unsupported release guard mode: '+flag)
 }catch(e){console.error('BLOCKED LYNX deployment: '+String(e?.message||e));process.exitCode=1}
}
