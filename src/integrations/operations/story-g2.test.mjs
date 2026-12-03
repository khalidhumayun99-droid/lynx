import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {isG2Path,canonicalStoryPath,g2Href,g2Active} from '../../features/story-g2/route-model.ts'
import {storyPrimary} from '../../features/prototype/story-paths.ts'
test('G2 aliases preserve Story routing and do not rewrite legacy destinations',()=>{
 for(const path of ['/G2','/g2/','/G2/workspace','/G2/client/2001','/G2/roles/workspace'])assert.ok(isG2Path(path))
 for(const path of ['/G20','/story','/preview/G2','/PM','/AdminControl'])assert.equal(isG2Path(path),false)
 assert.equal(canonicalStoryPath('/G2/client/2001'),'/story/client/2001')
 assert.equal(g2Href('/story/client/2001?days=30#details'),'/G2/client/2001?days=30#details')
 assert.equal(g2Href('/PM'),'/PM')
 assert.equal(g2Href('https://example.com/story/'), 'https://example.com/story/')
 assert.equal(g2Active('/G2/'),'/story/')
 assert.equal(g2Active('/G2/workspace'),'/story/workspace')
 assert.equal(g2Active('/G2/client/2001'),'/story/account-intelligence')
 for(const role of ['sdr','atl','tl','coe','coe_atl','coe_tl','apm','pm','management']){
  const identity={id:'fixture',name:'Fixture',role,admin:false,readOnly:false}
  assert.equal(storyPrimary(identity).length,role==='pm'?3:2)
 }
})
test('G2 routing remains under the existing fail-closed Story gate',()=>{
 const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8')
 const app=read('App.tsx'),shell=read('features/lynx-og/shell.tsx'),css=read('features/story-g2/g2.css')
 assert.match(app,/const route=canonicalStoryPath\(pathname\)\.toLowerCase\(\)/)
 assert.match(app,/if\(route==='\/story'\|\|route\.startsWith\('\/story\/'\)\)[\s\S]*?if\(otpMode!=='enabled'\)[\s\S]*?<SlackOtpGate>/)
 assert.match(shell,/g2\?"og-shell g2-story":"og-shell"/)
 assert.match(css,/\.g2-story \.g2-dock/)
 assert.match(css,/prefers-reduced-motion:reduce/)
})
