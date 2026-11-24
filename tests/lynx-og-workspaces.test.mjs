import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {appearancePalette,contrast,DEFAULT_APPEARANCE} from '../src/features/lynx-og/theme.ts'
import {statusPalette,STATUS_SEEDS,workspaceVariables,sagiAppearanceMessage} from '../src/features/lynx-og/workspace-palette.ts'

test('semantic status text and solid actions preserve contrast independently of accent',()=>{
 for(let darkness=0;darkness<=100;darkness+=10){
  for(const accent of ['#4055bb','#000000','#ffffff','#ffff00','#ff0000','#00ff00','#00ffff']){
   for(const tint of [0,13,26]){
    const p=appearancePalette({...DEFAULT_APPEARANCE,darkness,accent,tint})
    for(const kind of Object.keys(STATUS_SEEDS)){
     const s=statusPalette(p,kind)
     for(const surface of [p.bg,p.paper,p.paper2,p.soft,s.wash])assert.ok(contrast(s.text,surface)>=4.5,JSON.stringify({darkness,accent,tint,kind,surface,text:s.text}))
     assert.ok(contrast(s.onSolid,s.solid)>=4.5)
    }
    assert.ok(workspaceVariables(p)['--og-chart-primary'])
   }
  }
 }
})
test('SAGI appearance contract contains only a fixed palette and display flags',()=>{
 const msg=sagiAppearanceMessage({...DEFAULT_APPEARANCE,darkness:100,motion:'quiet'})
 assert.equal(msg.kind,'SAGI_OG_THEME')
 assert.deepEqual(Object.keys(msg).sort(),['colors','dark','kind','quiet'])
 assert.deepEqual(Object.keys(msg.colors).sort(),['accent','accentRead','bg','line','muted','onAccent','paper','paper2','soft','text'])
 for(const value of Object.values(msg.colors))assert.match(value,/^#[0-9a-f]{6}$/i)
 assert.equal(msg.dark,true);assert.equal(msg.quiet,true)
})
test('the existing SAGI aggregate and sandbox boundaries remain present',()=>{
 const page=readFileSync(new URL('../src/features/sagi/page.tsx',import.meta.url),'utf8')
 const html=readFileSync(new URL('../public/sagi-hourly.html',import.meta.url),'utf8')
 assert.match(page,/sandbox="allow-scripts allow-downloads"/)
 assert.match(page,/credentials:'omit',cache:'no-store'/)
 assert.match(page,/SAGI_CALLING_AGGREGATES\/v1/)
 assert.match(html,/event\.source!==window\.parent\|\|event\.data\?\.kind!=='SAGI_FEED'/)
 assert.match(html,/event\.source!==window\.parent\|\|event\.data\?\.kind!=='SAGI_OG_THEME'/)
})
