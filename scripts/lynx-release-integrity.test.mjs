import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,mkdirSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {assertReleaseContract,fingerprint} from './lynx-release-integrity.mjs'

test('the restored /PM permissions, OG design and newer COE Ops features remain source-controlled',()=>{
 assert.equal(assertReleaseContract(),true)
})
test('release fingerprint detects a changed source even when old assets still exist',()=>{
 const root=mkdtempSync(join(tmpdir(),'lynx-integrity-'))
 try{
  mkdirSync(join(root,'src'))
  mkdirSync(join(root,'dist'))
  writeFileSync(join(root,'src','PM.tsx'),'const role = "atl";')
  writeFileSync(join(root,'dist','index.html'),'<html>old UI</html>')
  const old=fingerprint(root,['src'])
  assert.equal(old.files,1)
  assert.equal(fingerprint(root,['src']).sha256,old.sha256)
  writeFileSync(join(root,'src','PM.tsx'),'const role = "sdr";')
  const changed=fingerprint(root,['src'])
  assert.notEqual(changed.sha256,old.sha256,
   'any source change must invalidate an earlier build manifest')
 }finally{rmSync(root,{recursive:true,force:true})}
})
test('release fingerprint detects stale or replaced compiled assets',()=>{
 const root=mkdtempSync(join(tmpdir(),'lynx-assets-'))
 try{
  mkdirSync(join(root,'dist'))
  writeFileSync(join(root,'dist','index.html'),'<html>og restored</html>')
  const before=fingerprint(join(root,'dist'),['.'],['.lynx-build-integrity.json'])
  writeFileSync(join(root,'dist','.lynx-build-integrity.json'),'{ "schema":1 }')
  assert.equal(fingerprint(join(root,'dist'),['.'],['.lynx-build-integrity.json']).sha256,before.sha256,
   'provenance manifest must not hash itself')
  writeFileSync(join(root,'dist','index.html'),'<html>stale UI</html>')
  const after=fingerprint(join(root,'dist'),['.'],['.lynx-build-integrity.json'])
  assert.notEqual(after.sha256,before.sha256)
 }finally{rmSync(root,{recursive:true,force:true})}
})
