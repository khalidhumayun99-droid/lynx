import test from 'node:test'
import assert from 'node:assert/strict'
import {canUseStoryCampaigns,isStoryPath,prototypePathForStory,toStoryHref,storySpaces,searchStory,storyChapter,isStoryRolePath,toRoleStoryHref,STORY_PRIMARY,STORY_CHAPTERS,storyPrimary,storyDockPrimary} from '../../features/prototype/story-paths.ts'
import {storyRoute} from '../../features/prototype/story-model.ts'
import {employeeDestinations} from '../../features/lynx-og/navigation.ts'
import {readFileSync} from 'node:fs'
test('Story has two primary destinations, preserves old detail aliases and prototype URLs',()=>{
 assert.deepEqual(STORY_PRIMARY.map(x=>x.href),['/story/','/story/workspace'])
 assert.equal(STORY_CHAPTERS.length,5) // internal compatibility routes, not navigation
 assert.equal(isStoryPath('/storyboard'),false)
 assert.equal(isStoryPath('/story/'),true)
 assert.equal(storyRoute('/story/').section,'Today')
 assert.equal(storyRoute('/story/clients/2001').clientId,2001)
 assert.equal(storyRoute('/story/roles').section,'Today')
 assert.equal(storyRoute('/story/roles/performance').section,'Performance')
 assert.equal(storyRoute('/story/roles/clients/2001').clientId,2001)
 assert.equal(isStoryRolePath('/story/rolesx'),false)
 assert.equal(toRoleStoryHref('/prototype/PM?person=7&days=30'),'/story/roles/workspace?person=7&days=30&role=PM')
 assert.equal(toRoleStoryHref('/prototype/Performance?role=PM&person=7'),'/story/roles/performance?role=PM&person=7')
 assert.equal(toRoleStoryHref('/story/'),'/story/')
 assert.equal(storyChapter('/story/targets'),'Clients')
 assert.equal(storyRoute('/story/work/meetings'),null)
 assert.equal(prototypePathForStory('/story/work/meetings'),'/prototype/PM/ClientManagement/Meetings')
 assert.equal(toStoryHref('/prototype/Client360/2001?from=2026-11-01&to=2026-12-01'),'/story/clients/2001/evidence?from=2026-11-01&to=2026-12-01')
 assert.equal(toStoryHref('/prototype/SDR/TL?person=12&days=7'),'/story/workspace?days=7')
 assert.equal(toStoryHref('/PM'),'/PM')
 assert.equal(storyChapter('/story/work/operations'),'Work')
})
test('Story search discovers existing authorized work tools, never inactive championship routes or unauthorized control',()=>{
 const sdr={id:'x',name:'SDR',role:'sdr',admin:false,readOnly:false},pm={...sdr,role:'pm'},tl={...sdr,role:'tl'}
 const ss=storySpaces(sdr,employeeDestinations(sdr,false,false))
 assert.ok(!ss.some(s=>s.href==='/PM'||s.href==='/SDRTL'||s.href==='/Campaigns'||s.href==='/Championship'))
 const ps=storySpaces(pm,employeeDestinations(pm,false,false))
 assert.ok(ps.some(s=>s.href==='/PM'));assert.ok(ps.some(s=>s.href==='/COEOps'));assert.ok(ps.some(s=>s.href==='/Campaigns'))
 const ts=storySpaces(tl,employeeDestinations(tl,true,true))
 assert.ok(searchStory(ts,'sdr tl management').some(s=>s.href==='/SDRTL'))
 assert.ok(!storySpaces(tl,employeeDestinations(tl,false,true)).some(s=>s.href==='/SDRTL'))
 const owner={...pm,admin:true,superAdmin:true};const os=storySpaces(owner,employeeDestinations(owner,true,true));for(const href of ['/AdminControl','/SDRTL','/PM','/COE/Dashboard','/DomainEngine','/Insights/sdr/CallInsights/SAGI'])assert.ok(os.some(s=>s.href===href),href)
})
test('Story gate is fail-closed; verified login defaults to personal workspace; direct destinations and preview remain guarded',()=>{
 const app=readFileSync(new URL('../../App.tsx',import.meta.url),'utf8'),gate=readFileSync(new URL('../../features/lynx-otp/login.tsx',import.meta.url),'utf8'),story=readFileSync(new URL('../../features/prototype/story.tsx',import.meta.url),'utf8')
 assert.match(app,/if\(route==='\/story'\|\|route\.startsWith\('\/story\/'\)\)[\s\S]*?if\(otpMode!=='enabled'\)[\s\S]*?<SlackOtpGate>/)
 assert.match(gate,/const workspaceHome=isOgPreview\?'\/MyWorkspace':'\/story\/workspace'/)
 assert.match(gate,/if\(self&&\['\/','\/login'\]\.includes\(location\.pathname[\s\S]*?return <Navigate to=\{workspaceHome\} replace\/>/)
 assert.match(gate,/const who=await check\(\)[\s\S]*?if\(!who\)\{setError\('The browser could not retain your secure session\.'\);return\}[\s\S]*?setSelf\(who\)/)
 assert.doesNotMatch(gate,/OgLoginSuccess|onStory|setWelcome/)
 const loginView=readFileSync(new URL('../../features/lynx-og/magnetic-login.tsx',import.meta.url),'utf8')
 assert.doesNotMatch(loginView,/story-entry-option|Choose how you want to work/)
 const shell=readFileSync(new URL('../../features/lynx-og/shell.tsx',import.meta.url),'utf8')
 assert.match(shell,/<Link to=\{workspaceHome\}>My Workspace/)
 assert.match(shell,/<Link to="\/MyWorkspace">Existing tools/)
 assert.match(shell,/workspaceHome=identity&&!isOgPreview\?'\/story\/workspace':'\/MyWorkspace'/)
 assert.doesNotMatch(shell,/story-g2|G2Dock|g2-story/)
 assert.match(app,/Retire the alternate G2 UI/)
 assert.match(app,/suffix\.replace[\s\S]*?'\/story\/workspace'/)
 assert.match(story,/if\(!story\)return perspective\(data,params.get\('role'\),params.get\('person'\)\)/)
 assert.match(story,/person.user_id===data.viewer_user_id&&person.role.toLowerCase\(\)===shell\?\.identity\?\.role/)
})

test('All verified employees can explore live role layouts without live impersonation',()=>{
 const user={id:'demo',name:'Demo',role:'sdr',admin:false,readOnly:false}
 assert.ok(storySpaces(user,employeeDestinations(user,false,false)).some(s=>s.href==='/story/roles'))
 assert.deepEqual(storySpaces(undefined,[]),[])
 const explorer=readFileSync(new URL('../../features/prototype/story-role-explorer.tsx',import.meta.url),'utf8')
 const sample=readFileSync(new URL('../../../public/story-role-preview.html',import.meta.url),'utf8')
 assert.match(explorer,/<StoryWorkspace\/>/)
 assert.doesNotMatch(explorer,/iframe|allow-same-origin|fetch\(/)
 assert.ok(storySpaces(user,employeeDestinations(user,false,false)).some(s=>s.href==='/story/targets'))
 assert.doesNotMatch(sample,/\bfetch\(|XMLHttpRequest|localStorage|sessionStorage|document\.cookie/)
 assert.match(sample,/Fictional records and session-only changes/)
 for(const role of ['SDR TL','SDR ATL','SDR','COE TL','COE ATL','COE','PM','APM','Super Admin'])assert.ok(sample.includes("'"+role+"':"))
})

test('new Story landing and SDR work use aggregate and verified actor data, not role URL parameters',()=>{const page=readFileSync(new URL('../../features/prototype/page.tsx',import.meta.url),'utf8'),ui=readFileSync(new URL('../../features/prototype/story-simple.tsx',import.meta.url),'utf8'),nav=readFileSync(new URL('../../features/prototype/story-navigation.tsx',import.meta.url),'utf8');assert.match(page,/<OrganizationStory\/>/);assert.match(page,/<SdrPersonalStory\/>/);assert.match(ui,/view:'organization'/);assert.match(ui,/\/api\/lynx-auth\/story\/sdr-register/);assert.doesNotMatch(ui,/view:'roles'|Story person|Story perspective/);assert.match(nav,/storyDockPrimary\(identity\)\.map/);assert.doesNotMatch(nav,/Where to next\?/);const table=readFileSync(new URL('../../features/prototype/story-dense-register.tsx',import.meta.url),'utf8');assert.match(table,/\[5,10,15\]/)})

test('Story retains Account Intelligence only for PM, SDR, ATL and TL',()=>{
 const identity={id:'fixture',name:'Fixture',role:'pm',admin:false,readOnly:false}
 assert.deepEqual(storyDockPrimary(identity).map(x=>x.href),['/story/','/story/workspace','/story/account-intelligence'])
 for(const role of ['sdr','atl','tl','pm','apm','coe','coe_atl','coe_tl','management']){
  assert.equal(storyDockPrimary({...identity,role}).length,['pm','sdr','atl','tl'].includes(role)?3:2)
  assert.equal(storyPrimary({...identity,role}).length,role==='pm'?3:2)
 }
 assert.equal(storyChapter('/story/account-intelligence'),'Clients')
 const page=readFileSync(new URL('../../features/prototype/page.tsx',import.meta.url),'utf8')
 assert.ok(page.includes("if(actual==='sdr')return <SdrPersonalStory"))
 assert.ok(page.includes("if(actual==='atl'||actual==='tl')return <SdrManagementStory"))
 assert.ok(page.includes("if(actual==='pm')return <PmStory"))
 assert.ok(page.includes("return <Navigate replace to=\"/story/workspace\"/>"))
})
 
test('PM Story reuses the original guarded native action and campaign creation implementations',()=>{
 const read=(path)=>readFileSync(new URL('../../features/'+path,import.meta.url),'utf8')
 const story=read('prototype/story-pm.tsx'),native=read('pm-workspace/page.tsx'),campaign=read('operations/campaign-launcher.tsx')
 assert.match(story,/NativeMeetingActions key=\{meetingAction\} embeddedMeeting=/)
 assert.match(story,/NativeCampaignCreator key=\{clientId\?\?'portfolio'\} search="" createOnly/)
 assert.match(story,/aria-label="Meeting status"/)
 assert.match(story,/aria-label="Meeting period"/)
 assert.doesNotMatch(story,/Meeting quick filters|to=\{'\/PM\?'/)
 assert.doesNotMatch(story,/method:'POST'/)
 assert.match(native,/if\(!embedded\)void load\(\)/)
 assert.match(native,/embeddedMeeting\.onChanged\(\);else await load\(\)/)
 assert.match(native,/expectedVersion:m\.activityVersion/)
 assert.match(native,/expectedUpdatedAt:m\.masterUpdatedAt/)
 assert.match(native,/canAssignPm&&\(!selected\.meeting\.assignedPmMemberId\|\|access\.canReassignPm\)/)
 assert.match(native,/!selected\|\|saving\|\|detailStale/)
 assert.match(campaign,/createOnly\?Promise\.resolve\(\[\]\):getCampaigns\(\)/)
 assert.match(campaign,/!canCreate\|\|!clients\.some/)
 assert.match(campaign,/if\(createOnly\)\{onCreated\?\.\(result\.campaign_id\)\}/)
})

test('native Story campaign register is actual-identity gated and shares all guarded authoring and task actions',()=>{
 const identity={id:'fixture',name:'Fixture',role:'pm',admin:false,readOnly:false}
 for(const role of ['pm','apm','atl','tl','coe','coe_atl','coe_tl']){
  assert.equal(canUseStoryCampaigns({...identity,role}),true)
  assert.ok(storySpaces({...identity,role},[]).some(s=>s.href==='/story/work/campaigns'))
  assert.equal(canUseStoryCampaigns({...identity,role,readOnly:true}),false)
 }
 for(const role of ['sdr','management','unknown']){
  assert.equal(canUseStoryCampaigns({...identity,role}),false)
  assert.ok(!storySpaces({...identity,role},[]).some(s=>s.href==='/story/work/campaigns'))
 }
 assert.equal(canUseStoryCampaigns(undefined),false)
 assert.equal(canUseStoryCampaigns({...identity,role:'sdr',superAdmin:true}),true)
 assert.equal(canUseStoryCampaigns({...identity,superAdmin:true,readOnly:true}),false)
 const read=path=>readFileSync(new URL('../../features/'+path,import.meta.url),'utf8')
 const pm=read('prototype/story-pm.tsx'),management=read('prototype/story-sdr-management.tsx'),register=read('prototype/story-campaign-register.tsx'),page=read('prototype/page.tsx'),role=read('prototype/role-workspace.tsx'),launcher=read('operations/campaign-launcher.tsx'),forms=read('operations/campaign-content-forms.tsx')
 assert.match(pm,/NativeCampaignWorkspace key=\{campaign\} campaignId=\{campaign\}/)
 assert.match(pm,/onCreated=\{id=>\{setCampaign\(id\);setRevision/)
 assert.doesNotMatch(pm,/to="\/Campaigns"|function CampaignDetails/)
 assert.doesNotMatch(pm,/setError\(''\);setCampaign\(null\)/)
 assert.match(management,/!previewRole&&canUseStoryCampaigns/)
 assert.match(management,/tab==='campaigns'&&canManageCampaigns&&<StoryCampaignRegister/)
 assert.match(register,/getCampaignRegister\(ctrl.signal\)/)
 assert.match(register,/NativeCampaignWorkspace key=\{campaign\}/)
 assert.match(register,/NativeCampaignCreator search="" createOnly/)
 assert.match(page,/canonical==='\/story\/work\/campaigns'/)
 assert.match(role,/personalOnly&&!explorer&&canUseStoryCampaigns/)
 assert.match(launcher,/<CampaignWorkspaceDrawer key=\{selectedId\}/)
 const drawer=launcher.slice(launcher.indexOf('export function CampaignWorkspaceDrawer'))
 assert.match(drawer,/getCampaignDetail\(campaignId,controller.signal\)/)
 assert.doesNotMatch(drawer,/getCampaigns\(|getCampaignClients\(/)
 assert.match(drawer,/<CampaignContentPanel/)
 assert.match(drawer,/updateCampaignTask\(campaignId,selectedTask/)
 assert.match(drawer,/addCampaignNote\(campaignId,selectedTask.record_id/)
 assert.match(drawer,/onDirtyChange=\{setContentDirty\}/)
 assert.match(drawer,/Discard unsaved campaign edits/)
 assert.match(forms,/onDirtyChange\?\.\(edit\)/)
 assert.match(forms,/onBusyChange\?\.\(busy\)/)
})
