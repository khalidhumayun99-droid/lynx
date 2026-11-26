import test from 'node:test'
import assert from 'node:assert/strict'
import {appearancePalette,normalizeAppearance,contrast,DEFAULT_APPEARANCE} from '../src/features/lynx-og/theme.ts'
test('appearance input is clamped and strictly validated',()=>{
 const p=normalizeAppearance({darkness:87,accent:'bad',tint:90,grain:-1,glowSize:900,motion:'bad'})
 assert.equal(p.darkness,90);assert.equal(p.accent,DEFAULT_APPEARANCE.accent)
 assert.equal(p.tint,26);assert.equal(p.grain,0);assert.equal(p.glowSize,700)
 assert.equal(p.motion,DEFAULT_APPEARANCE.motion)
})
test('all 11 levels and representative accents have readable text and buttons',()=>{
 for(let darkness=0;darkness<=100;darkness+=10){
  for(const accent of ['#4055bb','#774b8a','#146c70','#a24d3d','#426b3d','#ffffff','#000000','#ff0000','#00ff00','#ffff00']){
   for(const tint of [0,13,26]){
    const p=appearancePalette({...DEFAULT_APPEARANCE,darkness,accent,tint})
    for(const surface of [p.bg,p.paper,p.paper2,p.soft]){
     for(const c of [p.text,p.muted,p.faint,p.accentRead])assert.ok(contrast(c,surface)>=4.5,JSON.stringify({darkness,accent,tint,c,surface,ratio:contrast(c,surface)}))
    }
    assert.ok(contrast(p.accent,p.onAccent)>=4.5)
   }
  }
 }
})

test('crossover and custom accent gamut preserve 4.5:1 contrast',()=>{
 const values=[0,51,102,153,204,255]
 for(let darkness=0;darkness<=100;darkness+=10){
  for(const r of values)for(const g of values)for(const b of values)for(const tint of [0,13,26]){
   const accent='#'+[r,g,b].map(v=>v.toString(16).padStart(2,'0')).join('')
   const p=appearancePalette({...DEFAULT_APPEARANCE,darkness,accent,tint})
   for(const surface of [p.bg,p.paper,p.paper2,p.soft]){
    for(const fg of [p.text,p.muted,p.faint,p.accentRead])assert.ok(contrast(fg,surface)>=4.5)
   }
   assert.ok(contrast(p.accent,p.onAccent)>=4.5)
  }
 }
})
