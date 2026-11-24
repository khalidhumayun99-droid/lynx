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

test('OG Stage 2 uses the approved frame and keeps legacy builds independent',()=>{
 const root=new URL('../',import.meta.url)
 const file=p=>readFileSync(new URL(p,root),'utf8')
 const shell=file('src/features/lynx-og/shell.tsx')
 const css=file('src/features/lynx-og/workspace-theme.css')
 const manifest=JSON.parse(file('legacy-ui/manifest.json'))
 assert.match(shell,/data-og-workspace=\{kind\}/)
 assert.match(shell,/className="og-stage2-body"/)
 assert.match(css,/max-width:1360px;margin:auto;padding:48px 36px 160px/)
 assert.match(css,/padding:40px 27px 135px/)
 assert.match(css,/padding:32px 18px 135px/)
 assert.match(css,/padding:27px 14px 128px/)
 assert.match(css,/\.og-insights-root>aside\{display:none\}/)
 assert.match(css,/\.og-chat-root>aside\{display:none\}/)
 const chat=file('src/components/sdr-chat.tsx')
 assert.match(chat,/onClick=\{startNewChat\} className="og-chat-new/)
 const home=file('src/features/lynx-otp/employee-home.tsx')
 assert.match(home,/Make space for<br\/><em>what matters\.<\/em>/)
 assert.match(home,/visibleSavedPaths\(saved.recent,work\)/)
 assert.doesNotMatch(home,/seasonTotal|fictional competitors|sample QBOs/)
 for(const p of ['src/components/sdr-chat.tsx','src/features/sdr-insights/shell.tsx']){
  assert.ok(manifest.paths.includes(p))
  assert.ok(file('legacy-ui/'+p+'.snapshot').length>100)
 }
 const app=file('src/App.tsx')
 for(const route of ['DomainEngine','COEOps','MarketIntelligence','SDRChat','AdminControl','SDRTL','Championship','Performance','Client360','TeamPrincipal','COOControl','RaceControl','Insights/sdr/CallInsights/SAGI'])assert.ok(app.includes('path="'+route+'"'),route)
})

test('core-work rebuild has native workflow sections and preserves the original data paths',()=>{
 const file=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
 const manifest=JSON.parse(file('legacy-ui/manifest.json'))
 const paths=[
  'src/features/karan/domain-engine/page.tsx',
  'src/features/operations/page.tsx',
  'src/features/karan/market-analytics/components/intelligence-hub.tsx',
  'src/features/karan/market-analytics/components/intelligence-panels.tsx',
  'src/features/championship/client360-page.tsx',
  'src/features/sdr-insights/comparison-pages.tsx'
 ]
 for(const p of paths){assert.ok(manifest.paths.includes(p),p);assert.ok(file('legacy-ui/'+p+'.snapshot').length>100)}
 const domain=file(paths[0])
 for(const id of ['lists','input','results','export'])assert.ok(domain.includes('id="og-domain-'+id+'"'))
 for(const call of ['runLiveLookup','openSavedList','saveNamedList','exportSelected','handleDomainMappingUpload','handleSeamlessUpload'])assert.ok(domain.includes(call),call)
 assert.match(domain,/MAX_LIVE_DOMAINS = 100/)
 assert.match(domain,/exportMode === 'default' && \(!seamlessUpload \|\| !domainMappingUpload\)/)
 const ops=file(paths[1])
 assert.match(ops,/fetchOperations\(\)/)
 assert.match(ops,/window\.setInterval\(\(\) => \{ void reload\(true\) \}, 30000\)/)
 assert.match(ops,/aria-pressed=\{tab===id\}/)
 assert.match(ops,/setSearch\(''\);setSir\(''\);setAtl\(''\);setShare\(''\);setVerification\(''\)/)
 const mi=file(paths[2])
 assert.match(mi,/INTELLIGENCE_VIEWS\.map/)
 assert.match(mi,/invalidateSharedPrivate\(\)/)
 assert.match(mi,/invalidateAssessments\(\)/)
 assert.match(mi,/hidden=\{view!=='external'\}/)
 assert.match(mi,/<MarketAnalyticsWorkspace\/>/)
 const client=file(paths[4])
 assert.match(client,/CHUCK_CLIENT360\/v1/)
 assert.match(client,/state==='ready'&&data/)
 assert.match(client,/Authorized client account/)
 assert.match(client,/<AccountTable data=\{data\} onSelect=\{setAccount\}/)
 assert.match(client,/<OpportunityPanel v=\{data\}/)
 const comparison=file(paths[5])
 assert.match(comparison,/<RecordDrawer record=\{opened\}/)
 assert.match(comparison,/clientContributors\(snapshot.records,w.current,w.prior\)/)
 const component=file('src/features/lynx-og/core-work.tsx')
 assert.doesNotMatch(component,/fetch\(|localStorage|sessionStorage|\/api\//)
 assert.match(component,/target\.focus\(\{preventScroll:true\}\)/)
 const css=file('src/features/lynx-og/core-work.css')
 assert.match(css,/font-size:clamp\(29px,3\.2vw,49px\)/)
 assert.match(css,/border-radius:16px/)
 assert.match(css,/prefers-reduced-motion:reduce/)
 assert.doesNotMatch(css,/data:image|og-login|name-token/)
})
