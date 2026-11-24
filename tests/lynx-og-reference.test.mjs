import test from 'node:test'
import assert from 'node:assert/strict'
import {scatterHomes,magneticPlacements,prefixMatches} from '../src/features/lynx-og/magnetic-layout.ts'
import {referenceAccent,referenceVariables} from '../src/features/lynx-og/reference-palette.ts'
import {DEFAULT_APPEARANCE,ACCENTS,contrast} from '../src/features/lynx-og/theme.ts'
import {readFileSync} from 'node:fs'
const people=Array.from({length:42},(_,i)=>({id:'p'+i,name:i<4?['Alix A','Abba B','Abhi C','Abhi D'][i]:'Person '+i,width:100,height:38}))
const rect={left:742,right:1177,top:220,bottom:680,width:435,height:460}
test('original stable scatter, clear card zone and 15% initial opacity',()=>{
 const homes=scatterHomes(people,1920,1080,rect);assert.deepEqual(homes,scatterHomes(people,1920,1080,rect))
 const initial=magneticPlacements(people,homes,1920,1080,rect,'',false)
 assert.equal(initial.placements.size,people.length)
 for(const [i,p] of people.entries()){
  const pos=initial.placements.get(p.id);assert.equal(pos.opacity,.15)
  assert.ok(homes[i].x+100<rect.left-20||homes[i].x>rect.right+20||homes[i].y+38<rect.top-18||homes[i].y>rect.bottom+18)
 }
})
test('same identities move closer with prefix depth; unrelated names fade',()=>{
 const homes=scatterHomes(people,1920,1080,rect)
 const a=magneticPlacements(people,homes,1920,1080,rect,'A',false)
 const ab=magneticPlacements(people,homes,1920,1080,rect,'AB',false)
 const abh=magneticPlacements(people,homes,1920,1080,rect,'ABH',false)
 assert.deepEqual(prefixMatches(people,'ABH').map(x=>x.id),['p2','p3'])
 assert.equal(a.placements.get('p2').opacity,.52);assert.equal(ab.placements.get('p2').opacity,.77);assert.equal(abh.placements.get('p2').opacity,.92)
 assert.equal(abh.placements.get('p4').opacity,0)
 assert.equal(magneticPlacements(people,homes,1920,1080,rect,'ABH',true).placements.get('p2').opacity,0)
})
test('reference palette uses original light/dark presets and preserves tested text contrast',()=>{
 for(let darkness=0;darkness<=100;darkness+=10)for(const [,accent] of ACCENTS){
  const p={...DEFAULT_APPEARANCE,darkness,accent},v=referenceVariables(p)
  assert.ok(contrast(v['--accent-read'],v['--bg'])>=4.5)
  assert.ok(contrast(v['--accent-ink'],referenceAccent(p))>=4.5)
 }
})
test('real identity selection and verified success; no demo credentials',()=>{
 const ui=readFileSync(new URL('../src/features/lynx-og/magnetic-login.tsx',import.meta.url),'utf8')
 const gate=readFileSync(new URL('../src/features/lynx-otp/login.tsx',import.meta.url),'utf8')
 const gateway=readFileSync(new URL('../src/integrations/og-preview/gateway.ts',import.meta.url),'utf8')
 assert.doesNotMatch(ui,/12345678|DECORATIVE|fictional names/)
 assert.match(ui,/p\.people\.map/);assert.match(ui,/previewAllowed!==false/)
 assert.match(gate,/const who=await check\(\)[\s\S]*setWelcome\(true\);setSelf\(who\)/)
 assert.match(gateway,/readLynxPreviewDirectory\(env,owner\.id\)/)
 assert.match(gateway,/previewOwnerPublicId:owner\.id/)
})
