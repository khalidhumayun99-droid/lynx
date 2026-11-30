import test from 'node:test'
import assert from 'node:assert/strict'
import {appearancePalette,contrast,DEFAULT_APPEARANCE} from '../src/features/lynx-og/theme.ts'
import {logoPalette} from '../src/features/lynx-og/logo-palette.ts'
import {LOGO_VELVET,LOGO_VELVET_OPACITY} from '../src/features/lynx-og/logo-velvet.ts'
import {readFileSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
test('adaptive logo preserves contrast across 11 darkness levels and custom accents',()=>{
 for(let darkness=0;darkness<=100;darkness+=10){
  for(const accent of ['#4055bb','#774b8a','#146c70','#a24d3d','#426b3d','#ff0000','#00ff00','#0000ff','#00ffff','#ffff00','#ff00ff','#000000','#ffffff','#808080']){
   for(const tint of [0,13,26]){
    const prefs={...DEFAULT_APPEARANCE,darkness,accent,tint},p=appearancePalette(prefs),l=logoPalette(prefs)
    for(const bg of [p.bg,p.paper,p.paper2,p.soft]){
     assert.ok(contrast(l.neutralFace,bg)>=4.5)
     for(const c of [l.neutralShade,l.chromaticFace,l.chromaticShade])assert.ok(contrast(c,bg)>=3,JSON.stringify({darkness,accent,tint,bg,c}))
    }
    assert.equal(l.chromaticFace,p.accentRead,JSON.stringify({darkness,accent,tint,l}))
    assert.notEqual(l.neutralFace,l.neutralShade)
   }
  }
 }
})
test('logo chevron tracks the exact readable OG accent, including neutral custom colors',()=>{
 for(const accent of ['#4055bb','#ff0000','#00ff00','#0000ff','#ff00ff','#ffff00','#146c70','#000000','#ffffff','#808080']){
  for(const darkness of [0,40,50,100]){
   const prefs={...DEFAULT_APPEARANCE,accent,darkness}
   assert.equal(logoPalette(prefs).chromaticFace,appearancePalette(prefs).accentRead)
  }
 }
})
test('fixed original velvet is independent of grain preference; clean full logo omits the slash',()=>{
 const file=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
 const svg=file('src/components/lynx-logo.tsx')
 const atmosphere=file('src/features/lynx-og/atmosphere.css')
 const header=file('src/features/lynx-og/workspace-atmosphere.css')
 assert.equal(LOGO_VELVET,atmosphere.match(/data:image\/png;base64,[A-Za-z0-9+/=]+/)[0])
 assert.equal(LOGO_VELVET_OPACITY,.18)
 assert.match(svg,/patternUnits="userSpaceOnUse" width="160" height="160"/)
 assert.match(svg,/opacity=\{LOGO_VELVET_OPACITY\}/)
 assert.doesNotMatch(svg,/d=\{SLASH\}|prefs\.grain/)
 assert.match(svg,/d=\{TAGLINE\} transform="translate\(-27 0\)"/)
 assert.match(header,/\.topbar::before,/)
 assert.match(header,/\.og-shell-header::before\{/)
 assert.match(header,/background-image:var\(--og-velvet-tile\)/)
 assert.match(header,/background-repeat:repeat;opacity:\.08;mix-blend-mode:normal/)
 const prefs={...DEFAULT_APPEARANCE}
 assert.deepEqual(logoPalette({...prefs,grain:0}),logoPalette({...prefs,grain:24}))
})
test('logo remains luminous regardless of cursor or motion preference; 100% darkness uses pure white',()=>{
 const base={...DEFAULT_APPEARANCE,darkness:100}
 assert.equal(logoPalette(base).neutralFace,'#ffffff')
 for(const motion of ['quiet','balanced','expressive'])assert.deepEqual(logoPalette({...base,motion,glow:false,glowOpacity:0}),logoPalette(base))
})

test('official browser and mobile branding use the existing LYNX mark',()=>{
 const file=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
 const html=file('index.html'),icon=file('public/lynx-icon.svg')
 assert.match(html,/<title>LYNX<\/title>/)
 assert.doesNotMatch(html,/Domain Engine — Prospecting Intelligence|icon-light-32x32\.png|icon-dark-32x32\.png/)
 assert.match(html,/href="\/lynx-icon\.svg"/)
 assert.match(html,/href="\/lynx-apple-touch-icon\.png"/)
 assert.match(html,/href="\/lynx\.webmanifest"/)
 assert.equal(file('public/icon.svg'),icon)
 const art=file('src/features/lynx-og/logo-art.ts')
 const chevron=art.match(/export const CHEVRON='([^']+)'/)[1]
 const word=art.match(/export const WORDMARK='([^']+)'/)[1]
 assert.ok(icon.includes(chevron))
 assert.ok(icon.includes(word.slice(0,word.indexOf('M325'))))
 for(const name of ['lynx-wordmark.svg','lynx-wordmark-dark.svg']){
  const svg=file('public/'+name)
  assert.ok(svg.includes(word)&&svg.includes(chevron))
  assert.match(svg,/powered by InsideJobSales India/)
 }
 const manifest=JSON.parse(file('public/lynx.webmanifest'))
 assert.equal(manifest.name,'LYNX')
 assert.equal(manifest.short_name,'LYNX')
 assert.equal(manifest.display,'browser')
 for(const [name,size] of [['lynx-icon-32.png',32],['lynx-apple-touch-icon.png',180],['lynx-icon-192.png',192],['lynx-icon-512.png',512]]){
  const png=readFileSync(new URL('../public/'+name,import.meta.url))
  assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a')
  assert.equal(png.readUInt32BE(16),size)
  assert.equal(png.readUInt32BE(20),size)
  // Validate and inflate the actual PNG, not just its header.
  const chunks=[];let pos=8
  while(pos<png.length){const len=png.readUInt32BE(pos),type=png.toString('ascii',pos+4,pos+8);if(type==='IDAT')chunks.push(png.subarray(pos+8,pos+8+len));pos+=12+len}
  assert.equal(inflateSync(Buffer.concat(chunks)).length,size*(size+1))
 }
})
