import test from 'node:test'
import assert from 'node:assert/strict'
import {appearancePalette,contrast,DEFAULT_APPEARANCE} from '../src/features/lynx-og/theme.ts'
import {logoPalette,oklch} from '../src/features/lynx-og/logo-palette.ts'
const distance=(a,b)=>Math.min(Math.abs(a-b),360-Math.abs(a-b))
test('adaptive logo preserves contrast across 11 darkness levels and custom accents',()=>{
 for(let darkness=0;darkness<=100;darkness+=10){
  for(const accent of ['#4055bb','#774b8a','#146c70','#a24d3d','#426b3d','#ff0000','#00ff00','#0000ff','#00ffff','#ffff00','#ff00ff','#000000','#ffffff','#808080']){
   for(const tint of [0,13,26]){
    const prefs={...DEFAULT_APPEARANCE,darkness,accent,tint},p=appearancePalette(prefs),l=logoPalette(prefs)
    for(const bg of [p.bg,p.paper,p.paper2,p.soft]){
     assert.ok(contrast(l.neutralFace,bg)>=4.5)
     for(const c of [l.neutralShade,l.chromaticFace,l.chromaticShade])assert.ok(contrast(c,bg)>=3,JSON.stringify({darkness,accent,tint,bg,c}))
    }
    assert.ok(distance(oklch(l.chromaticFace).h,l.hue)<8,JSON.stringify({darkness,accent,tint,l}))
    assert.notEqual(l.neutralFace,l.neutralShade)
   }
  }
 }
})
test('complement rotates perceptual hue by 180 degrees; neutral accents use signature cyan',()=>{
 for(const accent of ['#4055bb','#ff0000','#00ff00','#0000ff','#ff00ff','#ffff00','#146c70']){
  const l=logoPalette({...DEFAULT_APPEARANCE,accent})
  assert.ok(distance(l.hue,(oklch(accent).h+180)%360)<.001)
 }
 for(const accent of ['#000000','#ffffff','#808080'])assert.equal(logoPalette({...DEFAULT_APPEARANCE,accent}).hue,205)
})
test('logo remains luminous regardless of cursor or motion preference; 100% darkness uses pure white',()=>{
 const base={...DEFAULT_APPEARANCE,darkness:100}
 assert.equal(logoPalette(base).neutralFace,'#ffffff')
 for(const motion of ['quiet','balanced','expressive'])assert.deepEqual(logoPalette({...base,motion,glow:false,glowOpacity:0}),logoPalette(base))
})
